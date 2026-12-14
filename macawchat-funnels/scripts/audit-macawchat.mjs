#!/usr/bin/env node
// Auditor de export macawchat. Lê o JSON, percorre os caminhos e devolve um
// relatório de problemas. NUNCA altera o arquivo auditado.
//
// Uso:
//   node audit-macawchat.mjs <export.json> [--transcricoes <arquivo.json>]
//        [--genero feminino|masculino] [--precos 9.90,19.90,...]
//        [--out <relatorio.md>] [--json]
//   node audit-macawchat.mjs --upsell <flow-spec.json do upsell> [--producao <producao.json>] [--json]
//        (pague primeiro, valor só no Pix, preço fora dos áudios, um sorteio de preço por oferta)
//
// --transcricoes  mapa {"<ref>__<NN>": "texto falado"} (NN = índice do item no nó),
//                 o formato que transcribe-audios.mjs grava. Sem ele a auditoria
//                 de conteúdo fica limitada aos balões e o relatório avisa isso.
// Saída: markdown no stdout (ou em --out); --json imprime os achados em JSON.
// Exit code: 0 sem problemas graves, 1 com pelo menos um ALTO, 2 erro de uso.

import { readFileSync, writeFileSync } from 'node:fs';
import {
  loadFlow, kind, label, nodesOfKind, targets, reachable, pathTo, items, itemKey,
  moneyValues, spokenValues, digitsOnly, isLoneKeyBalloon, keyType, questions, celularSem55,
} from './lib/macaw.mjs';
import { expand } from './build-macawchat.mjs';
import { documentoAntesDoPagamento } from './build-flowspec.mjs';
import { resolveIdioma } from './lib/idioma.mjs';

const SEVERITY = { ALTO: 3, MEDIO: 2, BAIXO: 1 };
const brl = (v) => Number(v).toFixed(2).replace(".", ",");
const brls = (vs) => [...new Set(vs)].map(brl).join(", ");

function parseArgs(argv) {
  const a = { file: null, transcricoes: null, genero: null, precos: null, out: null, json: false, upsell: null, producao: null };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--upsell') a.upsell = argv[++i];
    else if (v === '--producao') a.producao = argv[++i];
    else if (v === '--transcricoes') a.transcricoes = argv[++i];
    else if (v === '--genero') a.genero = argv[++i];
    else if (v === '--precos') a.precos = argv[++i].split(',').map(Number);
    else if (v === '--out') a.out = argv[++i];
    else if (v === '--idioma') a.idioma = argv[++i];
    else if (v === '--json') a.json = true;
    else if (!a.file) a.file = v;
  }
  return a;
}

export function audit(flow, opts = {}) {
  const tr = opts.transcricoes || {};
  const hasTr = Object.keys(tr).length > 0;
  const findings = [];
  const ok = [];
  const add = (f) => findings.push({ ...f, caminho: f.node ? pathTo(flow, f.node.id) : null });
  // Idioma (regra 48): o valor falado por extenso ("dezenove e noventa") só é reconhecido em
  // português. Fora dele, quem confere a cobrança sem valor falado é o gate WZ-QG-37, à mão.
  const idioma = resolveIdioma(opts.idioma);
  if (!idioma.portugues && hasTr) add({ sev: 'BAIXO', checagem: 'Idioma · valor falado', oque: `Fluxo em ${idioma.codigo}: o valor dito por extenso nos áudios não é reconhecido automaticamente (só em português).`, correcao: 'Conferir à mão, pela transcrição, que cobrança e lembretes não falam valor (gate WZ-QG-37).' });

  const messages = nodesOfKind(flow, 'message');
  const audioText = (n, i) => tr[itemKey(n, i)] || '';
  const spoken = (n) => items(n).map((it, i) => (it.type === 'audio' ? audioText(n, i) : '')).join(' ');
  const written = (n) => items(n).filter((it) => it.type === 'text').map((it) => it.text || '').join(' ');

  // ── Pontos de referência do fluxo ─────────────────────────────────────────
  const randoms = nodesOfKind(flow, 'random');
  // A oferta de cada ramo do sorteio. Com o teste de 5 versões (copy + preço, 14/11/2026) o
  // sorteio vem antes do E1, então a oferta não é o primeiro nó do ramo: segue o ramo até o
  // primeiro nó de mensagem com "oferta" no ref (convenção do mapa padrão) ou, sem isso, com valor.
  const offerOf = (startId) => {
    const seen = new Set([startId]); const fila = [startId]; let comValor = null;
    while (fila.length) {
      const id = fila.shift(); const n = flow.byId.get(id);
      if (kind(n) === 'message') {
        if (/oferta/i.test(n.data.ref || '')) return n;
        if (!comValor && moneyValues(written(n)).length) comValor = n;
      }
      for (const e of flow.out.get(id) || []) if (!seen.has(e.target)) { seen.add(e.target); fila.push(e.target); }
    }
    return comValor;
  };
  const offerIds = new Set();
  for (const r of randoms) for (const t of targets(flow, r.id)) { const o = offerOf(t.id); if (o) offerIds.add(o.id); }
  // Fluxo sem teste de preço: a oferta é o nó com "oferta" no ref (convenção do mapa padrão).
  if (!randoms.length) for (const n of messages) if (/oferta/i.test(n.data.ref || '')) offerIds.add(n.id);
  const pixNodes = messages.filter((n) => items(n).some((it) => it.type === 'text' && isLoneKeyBalloon(it.text)));
  const pixIds = new Set(pixNodes.map((n) => n.id));
  const afterPix = new Set();
  for (const p of pixNodes) for (const id of reachable(flow, p.id)) if (!pixIds.has(id)) afterPix.add(id);
  const analyzers = nodesOfKind(flow, 'media_analyzer');
  const postPayment = new Set();
  for (const a of analyzers) for (const t of targets(flow, a.id, 'sim')) for (const id of reachable(flow, t.id)) postPayment.add(id);

  // Preço de cada ramo do sorteio, lido do texto da oferta.
  const branchPrices = [];
  for (const r of randoms) {
    for (const b of r.data.branches || []) {
      const e = flow.out.get(r.id).find((x) => x.sourceHandle === b.id);
      const t = e && offerOf(e.target);
      let vals = t ? [...moneyValues(written(t)), ...spokenValues(spoken(t))] : [];
      // Regra 50: com o bloco pagamento (XPAG) o preço do ramo é o valor da cobrança.
      if (!vals.length && e) {
        const pag = [...reachable(flow, e.target)].map((id) => flow.byId.get(id)).find((x) => kind(x) === 'pagamento' && Number(x.data.valor));
        if (pag) vals = [Number(pag.data.valor)];
      }
      branchPrices.push({ random: r, branch: b, node: t, price: vals.length ? Math.max(...vals) : null });
    }
  }
  let offerPrices = opts.precos || branchPrices.map((b) => b.price).filter((p) => p != null);
  if (!offerPrices.length && offerIds.size) {
    offerPrices = [...new Set([...offerIds].flatMap((id) => moneyValues(written(flow.byId.get(id)))))];
  }
  const minPrice = offerPrices.length ? Math.min(...offerPrices) : null;

  // ── E1 · estrutura do grafo ───────────────────────────────────────────────
  const triggers = nodesOfKind(flow, 'trigger');
  const fromTriggers = new Set();
  for (const t of triggers) for (const id of reachable(flow, t.id)) fromTriggers.add(id);
  for (const n of flow.nodes) {
    if (kind(n) !== 'trigger' && !fromTriggers.has(n.id)) {
      add({ sev: 'MEDIO', checagem: 'Nó solto', node: n, oque: `${label(n)} não é alcançado por nenhum gatilho.`, correcao: 'Ligar o nó ao fluxo ou remover.' });
    }
    const outs = flow.out.get(n.id);
    if (kind(n) === 'action' && outs.length === 0) {
      add({ sev: 'BAIXO', checagem: 'Fim sem nó de fim', node: n, oque: `${label(n)} é o último passo e não liga a um nó de fim. Funciona, mas o mapa fica ambíguo.`, correcao: 'Ligar a saída a um nó end.' });
    } else if (!['end', 'meta_pixel'].includes(kind(n)) && outs.length === 0) {
      add({ sev: 'ALTO', checagem: 'Nó sem saída', node: n, oque: `${label(n)} (${kind(n)}) não tem conexão de saída. O lead para aqui sem fim definido.`, correcao: 'Conectar a saída ao próximo passo ou a um nó de fim.' });
    }
    if (kind(n) === 'wait_reply') {
      const hs = new Set(outs.map((e) => e.sourceHandle));
      if (!hs.has('timeout')) add({ sev: 'ALTO', checagem: 'Espera sem timeout', node: n, oque: `${label(n)} não tem saída de "não respondeu". Quem fica em silêncio trava aqui.`, correcao: 'Ligar a saída timeout a um lembrete ou ao fim.' });
      if (!hs.has('replied')) add({ sev: 'ALTO', checagem: 'Espera sem resposta', node: n, oque: `${label(n)} não tem saída de "respondeu".`, correcao: 'Ligar a saída replied à próxima etapa.' });
      if (!n.data.timeout_amount) add({ sev: 'MEDIO', checagem: 'Espera sem tempo', node: n, oque: `${label(n)} não define timeout_amount.`, correcao: 'Definir o tempo de espera.' });
    }
  }

  // ── E2 · gatilhos ─────────────────────────────────────────────────────────
  for (const t of triggers) {
    for (const tg of t.data.triggers || []) {
      const next = flow.out.get(t.id).filter((e) => e.sourceHandle === tg.id).map((e) => flow.byId.get(e.target));
      if (tg.type === 'dm' && tg.keyword && !next.some((x) => kind(x) === 'once')) {
        add({ sev: 'MEDIO', checagem: 'Gatilho sem "uma vez"', node: t, oque: `O gatilho "${tg.keyword}" não passa por um nó once. Quem chamar de novo recebe o fluxo outra vez.`, correcao: 'Pôr um nó once logo depois do gatilho.' });
      }
      if (tg.type === 'media_message' && !tg.keyword && next.some((x) => kind(x) === 'media_analyzer')) {
        add({ sev: 'MEDIO', checagem: 'Gatilho de mídia sem filtro', node: t, oque: 'Qualquer imagem ou PDF de qualquer contato vai para o analisador, inclusive de quem nunca entrou no fluxo.', correcao: 'Restringir o gatilho de mídia a contatos que já passaram pelo fluxo (etiqueta ou coluna), se a plataforma permitir. Confirmar na plataforma.' });
      }
    }
  }

  // ── E3 · sorteio ──────────────────────────────────────────────────────────
  for (const r of randoms) {
    const bs = r.data.branches || [];
    const sum = bs.reduce((s, b) => s + Number(b.weight || 0), 0);
    if (Math.round(sum) !== 100) add({ sev: 'ALTO', checagem: 'Sorteio', node: r, oque: `Os pesos de ${label(r)} somam ${sum}, não 100.`, correcao: 'Ajustar os pesos para somar 100.' });
    if (r.data.medir_por !== 'venda') add({ sev: 'MEDIO', checagem: 'Sorteio', node: r, oque: `${label(r)} mede por "${r.data.medir_por}", não por venda.`, correcao: 'Usar medir_por: venda.' });
    if (r.data.random_every_time !== false) add({ sev: 'ALTO', checagem: 'Sorteio', node: r, oque: `${label(r)} sorteia de novo a cada passagem. O mesmo contato pode ver dois preços.`, correcao: 'Usar random_every_time: false.' });
    const mine = branchPrices.filter((b) => b.random === r);
    const priced = mine.filter((b) => b.price != null);
    const sorted = [...priced].sort((x, y) => x.price - y.price);
    const byLabel = [...priced].sort((x, y) => String(x.branch.label).localeCompare(String(y.branch.label)));
    if (byLabel.map((b) => b.price).join() !== sorted.map((b) => b.price).join()) {
      add({ sev: 'BAIXO', checagem: 'Sorteio', node: r, oque: `Rótulos fora da ordem dos preços: ${byLabel.map((b) => `${b.branch.label} → ${brl(b.price)}`).join(' · ')}.`, correcao: 'Renomear os ramos na ordem crescente de preço para não errar a leitura do teste.' });
    }
    const dup = priced.map((b) => b.price).filter((p, i, arr) => arr.indexOf(p) !== i);
    if (dup.length) add({ sev: 'ALTO', checagem: 'Sorteio', node: r, oque: `Dois ramos com o mesmo preço (${[...new Set(dup)].join(', ')}).`, correcao: 'Um preço por ramo.' });
    for (const b of mine.filter((x) => x.price == null)) {
      add({ sev: 'MEDIO', checagem: 'Sorteio', node: b.node || r, oque: `Não achei o preço do ramo ${b.branch.label} no texto${hasTr ? ' nem no áudio' : ''} da oferta.`, correcao: 'Conferir se a oferta do ramo cita o preço.' });
    }
    for (const b of priced) {
      const others = new Set(priced.filter((x) => x !== b).map((x) => x.price));
      // Valor menor dentro da própria oferta é opção de cardápio, não erro. Erro é um
      // valor de ramo mais caro aparecer na oferta de um ramo mais barato.
      const own = [...moneyValues(written(b.node)), ...spokenValues(spoken(b.node))].filter((v) => others.has(v) && v > b.price);
      if (own.length) add({ sev: 'ALTO', checagem: 'Valor errado para o ramo', node: b.node, oque: `A oferta do ramo ${b.branch.label} (${brl(b.price)}) também cita ${brls(own)}, que é preço de outro ramo.`, correcao: 'Cada oferta cita só o próprio preço.' });
    }
  }

  // ── E4 · valor fora do lugar e downsell ───────────────────────────────────
  for (const n of messages) {
    if (offerIds.has(n.id) || pixIds.has(n.id)) continue;
    items(n).forEach((it, i) => {
      const text = it.type === 'text' ? it.text : it.type === 'audio' ? audioText(n, i) : '';
      const vals = it.type === 'audio' ? [...moneyValues(text), ...spokenValues(text)] : moneyValues(text);
      if (!vals.length) return;
      const lower = minPrice != null ? vals.filter((v) => v < minPrice - 0.001) : [];
      const where = it.type === 'audio' ? 'Áudio' : 'Balão';
      if (lower.length && afterPix.has(n.id)) {
        add({ sev: 'ALTO', checagem: 'Downsell', node: n, item: i, citacao: text, oque: `${where} oferece ${brls(lower)} depois da oferta principal (menor preço em teste ${brl(minPrice)}).`, correcao: 'Tirar a oferta de valor menor. O preço da oferta é o preço até o fim.' });
      } else {
        add({ sev: afterPix.has(n.id) ? 'ALTO' : 'MEDIO', checagem: 'Valor fora do lugar', node: n, item: i, citacao: text, oque: `${where} cita valor (${brls(vals)}) fora da oferta e do Pix. Com teste de preço, quem caiu em outro ramo ouve o valor errado.`, correcao: 'Trocar por "não é pelo valor, é pela palavra". Valor só na oferta e no balão do Pix.' });
      }
    });
  }
  // Pix com valor fixo saindo para todos os ramos.
  if (branchPrices.length > 1) {
    for (const n of pixNodes) {
      const ramos = branchPrices.filter((b) => b.node && reachable(flow, b.node.id).has(n.id));
      if (ramos.length < 2) continue;
      items(n).forEach((it, i) => {
        const text = it.type === 'text' ? it.text : it.type === 'audio' ? audioText(n, i) : '';
        const vals = it.type === 'audio' ? [...moneyValues(text), ...spokenValues(text)] : moneyValues(text);
        if (vals.length) add({ sev: 'ALTO', checagem: 'Valor errado para o ramo', node: n, item: i, citacao: text, oque: `O nó do Pix é o mesmo para ${ramos.length} ramos e cita ${brls(vals)}. Quem recebeu outro preço lê ou ouve o valor errado.`, correcao: 'Um balão de Pix por variante de preço, ou tirar o valor do item comum.' });
      });
    }
  }

  // ── E5 · uma pergunta por bloco ───────────────────────────────────────────
  for (const n of messages) {
    const qs = items(n).filter((it) => it.type === 'text').flatMap((it) => questions(it.text));
    if (qs.length > 1) add({ sev: 'MEDIO', checagem: 'Mais de uma pergunta no bloco', node: n, citacao: qs.join(' | '), oque: `${qs.length} perguntas em balões do mesmo bloco.`, correcao: 'Uma pergunta por bloco, como último balão, sozinha.' });
  }

  // ── E6 · par áudio + texto ────────────────────────────────────────────────
  const isExceptionText = (t) => isLoneKeyBalloon(t) || /https?:\/\//.test(t || '');
  for (const n of messages) {
    const its = items(n);
    const audios = its.filter((it) => it.type === 'audio');
    const texts = its.filter((it) => it.type === 'text' && !isExceptionText(it.text));
    if (audios.length && !texts.length) {
      add({ sev: 'MEDIO', checagem: 'Par áudio+texto ausente', node: n, oque: `${label(n)} tem ${audios.length} áudio(s) e nenhuma versão escrita.`, correcao: 'Acrescentar a versão curta em texto, com outras palavras.' });
    }
    if (hasTr) {
      its.forEach((it, i) => {
        if (it.type !== 'audio') return;
        const a = audioText(n, i);
        for (const t of texts) {
          const shared = sharedRun(a, t.text);
          if (shared) add({ sev: 'BAIXO', checagem: 'Texto copia o áudio', node: n, item: i, citacao: shared, oque: 'O balão repete uma frase inteira do áudio.', correcao: 'Reescrever o balão com outras palavras, mais curto.' });
        }
      });
    }
  }

  // ── E7 · ordem dos itens dentro do nó ─────────────────────────────────────
  for (const n of messages) {
    const seq = items(n).map((it) => it.type);
    const firstText = seq.findIndex((t, i) => t === 'text' && i > seq.indexOf('audio'));
    const run = seq.slice(0, firstText === -1 ? seq.length : firstText).filter((t) => t === 'audio').length;
    if (run >= 3 && firstText !== -1) {
      add({ sev: 'BAIXO', checagem: 'Ordem dos itens no nó', node: n, oque: `${run} áudios saem em sequência antes dos balões a que se referem.`, correcao: 'Intercalar o par áudio+texto de cada assunto.' });
    }
  }

  // ── E8 · CRM marcado fora da hora ─────────────────────────────────────────
  const entry = triggers[0]?.data?.entry_column_id;
  if (offerIds.size) {
    for (const act of nodesOfKind(flow, 'action')) {
      const reach = reachable(flow, act.id);
      const beforeOffer = [...offerIds].some((o) => reach.has(o)) && ![...offerIds].some((o) => reachable(flow, o).has(act.id));
      if (!beforeOffer) continue;
      for (const a of act.data.actions || []) {
        if (a.type !== 'move_column' || a.column_id === entry) continue;
        // Colunas que por desenho vêm antes da oferta (funil por etapa, 14/11/2026).
        if (/novo|apresenta|em conversa|^oferta$/i.test(a.column_name || '')) continue;
        add({ sev: 'BAIXO', checagem: 'Etapa do CRM fora da hora', node: act, oque: `O lead vai para a coluna "${a.column_name}" antes de ver a oferta.`, correcao: 'Mover para essa coluna só depois da resposta à oferta.' });
      }
    }
  }

  // ── E9 · resposta em texto que cai num beco ───────────────────────────────
  for (const w of nodesOfKind(flow, 'wait_reply')) {
    if (!afterPix.has(w.id)) continue;
    const rep = targets(flow, w.id, 'replied');
    const tmo = targets(flow, w.id, 'timeout');
    const ruler = new Set();
    for (const t of tmo) for (const id of reachable(flow, t.id)) if (kind(flow.byId.get(id)) === 'message' && !postPayment.has(id)) ruler.add(id);
    if (!ruler.size) continue;
    for (const r of rep) {
      if (kind(r) !== 'media_analyzer') continue;
      const neg = new Set();
      for (const t of targets(flow, r.id, 'nao')) for (const id of reachable(flow, t.id)) neg.add(id);
      const lost = [...ruler].filter((id) => !neg.has(id));
      if (lost.length) {
        add({ sev: 'ALTO', checagem: 'Resposta em texto cai num beco', node: w, oque: `Se o lead escreve qualquer coisa em ${label(w)}, vai para ${label(r)}, que dá negativo, e os toques ${lost.map((id) => label(flow.byId.get(id))).join(', ')} não saem mais. A dúvida dele também não é respondida pelo fluxo.`, correcao: 'No negativo do analisador, voltar para a régua de onde parou, e deixar a dúvida com o agente paralelo.' });
      }
    }
  }

  // ── E10 · último é último ─────────────────────────────────────────────────
  const LAST = /(meu|o) [úu]ltimo (áudio|audio|recado|mensagem)|n[ãa]o vou mais te cobrar|[úu]ltima mensagem/i;
  for (const n of messages) {
    const said = `${spoken(n)} ${written(n)}`;
    if (!LAST.test(said)) continue;
    const after = [...reachable(flow, n.id)].filter((id) => id !== n.id && kind(flow.byId.get(id)) === 'message' && !postPayment.has(id));
    if (after.length) add({ sev: 'ALTO', checagem: 'Mensagem depois do "último"', node: n, citacao: said.match(LAST)[0], oque: `${label(n)} anuncia que é o último toque, mas ${after.map((id) => label(flow.byId.get(id))).join(', ')} ainda sai depois.`, correcao: 'Encerrar a cobrança no toque "último".' });
  }

  // ── E11 · promessa cumprida ───────────────────────────────────────────────
  const PROMISES = [
    { re: /aqui vai (o seu |seu )?(outro )?v[íi]deo|te mando o v[íi]deo agora|segue o v[íi]deo/i, ok: (it) => it.type === 'video' || (it.type === 'text' && /youtu|vimeo|https?:\/\//.test(it.text || '')), oque: 'vídeo' },
    { re: /link (t[áa]|est[áa]) aqui embaixo|o link (vai )?aqui embaixo/i, ok: (it) => it.type === 'text' && /https?:\/\//.test(it.text || ''), oque: 'link' },
    { re: /encaminhar a mensagem a[íi] de cima|encaminha a mensagem a[íi] de cima/i, ok: null, antes: true, oque: 'mensagem para encaminhar' },
    { re: /mensagem (pronta )?aqui embaixo|deixar uma mensagem pronta/i, ok: null, antes: false, oque: 'mensagem para encaminhar' },
  ];
  // A mensagem para encaminhar é um balão que traz o valor e a chave.
  const isForward = (x) => x.type === 'text' && !isLoneKeyBalloon(x.text) && moneyValues(x.text).length && (/\d{11,}/.test(digitsOnly(x.text)) || /@/.test(x.text || ''));
  for (const n of messages) {
    const its = items(n);
    its.forEach((it, i) => {
      const said = it.type === 'audio' ? audioText(n, i) : it.type === 'text' ? it.text : '';
      for (const p of PROMISES) {
        if (!p.re.test(said || '')) continue;
        let kept;
        if (p.ok) kept = its.slice(i + 1).some(p.ok);
        else kept = (p.antes ? its.slice(0, i) : its.slice(i + 1)).some(isForward);
        if (!kept) add({ sev: 'ALTO', checagem: 'Promessa não cumprida', node: n, item: i, citacao: said.match(p.re)[0], oque: `O ${it.type === 'audio' ? 'áudio' : 'balão'} anuncia ${p.oque} que não vem no lugar anunciado.`, correcao: `Incluir o ${p.oque} logo depois, ou tirar o anúncio.` });
      }
    });
  }

  // ── E12 · Pix · chaves divergentes ────────────────────────────────────────
  const balloonKeys = new Set();
  for (const n of pixNodes) for (const it of items(n)) if (it.type === 'text' && isLoneKeyBalloon(it.text)) balloonKeys.add(digitsOnly(it.text) || it.text.trim());
  const analyzerKeys = new Set();
  // Todos os números longos da instrução (celular com ou sem DDD formatado, CPF, CNPJ):
  // "(11) 98765-4321", "11987654321", "11.222.333/0001-81". A chave do balão precisa ser um deles.
  for (const a of analyzers) {
    const instr = String(a.data.instrucao || '');
    for (const m of instr.matchAll(/[(\d][\d()./\s-]{8,}\d/g)) {
      const d = digitsOnly(m[0]);
      if (d.length >= 10) analyzerKeys.add(d);
    }
    // Cada número escrito sozinho também conta: "(11) 98765-4321 (11987654321)" vira as duas formas.
    for (const m of instr.matchAll(/\+?\d{10,14}/g)) analyzerKeys.add(digitsOnly(m[0]));
    for (const m of instr.matchAll(/\(\d{2}\)\s?\d{4,5}-?\d{4}/g)) analyzerKeys.add(digitsOnly(m[0]));
  }
  const spokenTypes = new Set();
  for (const n of pixNodes) { const s = spoken(n).toLowerCase(); for (const t of ['cnpj', 'cpf', 'celular', 'e-mail', 'aleat']) if (s.includes(`chave é um ${t}`) || s.includes(`escolhe ${t}`)) spokenTypes.add(t); }
  // Regra 42: chave de celular sempre com +55 (E.164). Sem ele, banco pode não achar a chave
  // ou o app pode ler os 11 dígitos como CPF.
  for (const n of messages) {
    items(n).forEach((it, i) => {
      if (it.type === 'text' && isLoneKeyBalloon(it.text) && celularSem55(it.text)) {
        add({ sev: 'ALTO', checagem: 'Pix · celular sem +55', node: n, item: i, citacao: it.text, oque: 'A chave de celular está sem o +55. Alguns bancos não acham a chave assim, e 11 dígitos podem ser lidos como CPF.', correcao: 'Mandar a chave como +55DDDNÚMERO (ex.: +5521999999999), padrão E.164 do Banco Central.' });
      }
    });
  }
  if (balloonKeys.size > 1) add({ sev: 'ALTO', checagem: 'Pix · mais de uma chave', node: pixNodes[0], oque: `Os balões trazem chaves diferentes: ${[...balloonKeys].join(', ')}.`, correcao: 'Uma chave só em todo o fluxo.' });
  for (const k of balloonKeys) {
    // Celular pode vir com ou sem o 55 do país: vale se um termina com o outro.
    if (analyzerKeys.size && ![...analyzerKeys].some((a) => a === k || a.endsWith(k) || k.endsWith(a))) {
      add({ sev: 'ALTO', checagem: 'Pix · balão diverge do analisador', node: analyzers[0], oque: `A chave do balão (${k}) não aparece na instrução do analisador (${[...analyzerKeys].join(', ')}). Comprovante pago na chave do balão pode ser recusado.`, correcao: 'Usar a mesma chave no balão, no áudio e no analisador.' });
    }
    const bt = keyType(k);
    for (const st of spokenTypes) {
      if ((st === 'cnpj' && bt !== 'cnpj') || (st !== 'cnpj' && bt === 'cnpj')) {
        add({ sev: 'ALTO', checagem: 'Pix · áudio contradiz balão', node: pixNodes[0], oque: `O áudio diz que a chave é ${st.toUpperCase()}, mas o balão manda uma chave do tipo ${bt}.`, correcao: 'Alinhar o tipo de chave falado com a chave do balão.' });
      }
    }
  }

  // ── E13 · analisador e pixel ──────────────────────────────────────────────
  for (const a of analyzers) {
    const ins = String(a.data.instrucao || '');
    const m = ins.match(/(?:acima de|igual ou maior que|maior que|m[íi]nimo de)\s*(?:R|MX|US|COL|AR)?\$\s*(\d+)(?:,(\d{2}))?/i);
    const floor = m ? Number(`${m[1]}.${m[2] || '00'}`) : null;
    if (floor == null) add({ sev: 'MEDIO', checagem: 'Analisador sem valor mínimo', node: a, oque: `${label(a)} não define valor mínimo legível na instrução.`, correcao: 'Definir o valor mínimo abaixo do menor preço em teste.' });
    else if (minPrice != null && floor >= minPrice) add({ sev: 'ALTO', checagem: 'Piso do analisador', node: a, oque: `O analisador exige acima de R$ ${brl(floor)}, mas o menor preço em teste é ${brl(minPrice)}. Quem pagou o ramo mais barato é recusado.`, correcao: 'Baixar o piso para menos que o menor preço.' });
    const pix = targets(flow, a.id, 'sim').filter((t) => kind(t) === 'meta_pixel');
    if (!pix.length) add({ sev: 'MEDIO', checagem: 'Purchase ausente', node: a, oque: `O positivo de ${label(a)} não dispara o pixel.`, correcao: 'Ligar o positivo a um meta_pixel Purchase com o valor lido.' });
    for (const p of pix) {
      if (!String(p.data.valor || '').includes(`${a.data.ref}.dados.valor`)) add({ sev: 'ALTO', checagem: 'Purchase sem o valor lido', node: p, oque: `${label(p)} manda "${p.data.valor}" em vez do valor lido por ${label(a)}.`, correcao: `Usar {{${a.data.ref}.dados.valor}}.` });
    }
  }

  // ── E13b · bloco pagamento (XPAG, regra 50) ──────────────────────────────
  for (const p of nodesOfKind(flow, 'pagamento')) {
    const d = p.data;
    if (!d.conta || /PREENCHER|\{/.test(d.conta)) add({ sev: 'ALTO', checagem: 'Pagamento sem conta XPAG', node: p, oque: `${label(p)} não tem a conta XPAG. Sem ela a cobrança não é gerada.`, correcao: 'Conectar a conta em Integrações > Cobranças e escolher no bloco.' });
    if (!Number(d.valor)) add({ sev: 'ALTO', checagem: 'Pagamento sem valor', node: p, oque: `${label(p)} não tem valor fixo (veio "${d.valor}").`, correcao: 'Valor da versão no bloco.' });
    const pix = targets(flow, p.id, 'pago').filter((t) => kind(t) === 'meta_pixel');
    if (!pix.length) add({ sev: 'MEDIO', checagem: 'Purchase ausente', node: p, oque: `O "pago" de ${label(p)} não dispara o pixel.`, correcao: 'Ligar o pago a um meta_pixel Purchase com o valor pago.' });
    for (const x of pix) {
      if (!String(x.data.valor || '').includes(`${d.ref}.valor_pago`)) add({ sev: 'ALTO', checagem: 'Purchase sem o valor pago', node: x, oque: `${label(x)} manda "${x.data.valor}" em vez do valor que entrou.`, correcao: `Usar {{${d.ref}.valor_pago}}.` });
      if ((x.data.moeda || 'BRL') !== (d.moeda || 'MXN')) add({ sev: 'ALTO', checagem: 'Moeda do Pixel diverge', node: x, oque: `${label(x)} manda ${x.data.moeda || 'BRL'}, mas a cobrança é em ${d.moeda || 'MXN'}. O Meta soma a venda na moeda errada.`, correcao: `Pixel com moeda ${d.moeda || 'MXN'}.` });
    }
    for (const o of ['gerada', 'pago', 'nao_pago']) if (!targets(flow, p.id, o).length) add({ sev: 'ALTO', checagem: 'Pagamento com saída solta', node: p, oque: `A saída "${o}" de ${label(p)} não está ligada.`, correcao: 'Ligar a saída (nao_pago pode ir para a coluna Não pagou e o fim).' });
  }

  // ── E14 · só o front ──────────────────────────────────────────────────────
  for (const n of messages) {
    items(n).forEach((it, i) => {
      const t = it.type === 'audio' ? audioText(n, i) : it.type === 'text' ? it.text : '';
      if (/chat\.whatsapp\.com|\bgrupo\b/i.test(t || '')) add({ sev: 'MEDIO', checagem: 'Só o front', node: n, item: i, citacao: (t || '').slice(0, 120), oque: 'Convite para grupo dentro do workflow do front.', correcao: 'O grupo abre o workflow de upsell. Tirar daqui.' });
    });
  }

  // ── E15 · voz em balões e áudios ──────────────────────────────────────────
  for (const n of messages) {
    items(n).forEach((it, i) => {
      if (it.type !== 'text') return;
      const t = (it.text || '').replace(/https?:\/\/\S+/g, '').replace(/\b\d{1,2}:\d{2}\b/g, '');
      if (/[—–]/.test(t)) add({ sev: 'BAIXO', checagem: 'Voz · travessão', node: n, item: i, citacao: t.slice(0, 120), oque: 'Balão com travessão.', correcao: 'Reescrever sem travessão.' });
      if (/:/.test(t)) add({ sev: 'BAIXO', checagem: 'Voz · dois-pontos', node: n, item: i, citacao: t.slice(0, 120), oque: 'Balão com dois-pontos.', correcao: 'Reescrever sem dois-pontos.' });
    });
  }
  if (opts.genero && hasTr) {
    const wrong = opts.genero === 'feminino'
      ? /\b(pode ficar tranquilo|fica tranquilo|seja sincero|obrigado por|bem-vindo|preparado pra)\b/i
      : /\b(pode ficar tranquila|fica tranquila|seja sincera|obrigada por|bem-vinda|preparada pra)\b/i;
    for (const n of messages) items(n).forEach((it, i) => {
      if (it.type !== 'audio') return;
      const m = audioText(n, i).match(wrong);
      if (m) add({ sev: 'MEDIO', checagem: 'Gênero', node: n, item: i, citacao: m[0], oque: `Concordância de gênero contrária ao público ${opts.genero}.`, correcao: 'Regravar com a concordância certa.' });
    });
  }

  // ── O que está certo ──────────────────────────────────────────────────────
  const found = new Set(findings.map((f) => f.checagem));
  const checks = ['Nó sem saída', 'Espera sem timeout', 'Gatilho sem "uma vez"', 'Sorteio', 'Valor fora do lugar', 'Downsell', 'Mais de uma pergunta no bloco', 'Par áudio+texto ausente', 'Resposta em texto cai num beco', 'Mensagem depois do "último"', 'Promessa não cumprida', 'Pix · mais de uma chave', 'Piso do analisador', 'Purchase sem o valor lido', 'Só o front'];
  for (const c of checks) if (!found.has(c)) ok.push(c);
  if (pixNodes.length) ok.push('Chave do Pix enviada sozinha num balão');
  if (analyzers.length) ok.push(`Comprovante validado por IA (${analyzers.length} analisador(es))`);

  findings.sort((x, y) => SEVERITY[y.sev] - SEVERITY[x.sev]);
  return { findings, ok, meta: { transcricao: hasTr, precos: offerPrices, nodes: flow.nodes.length, edges: flow.edges.length, ramos: branchPrices.length } };
}

// ── Upsell (regras 45 a 47) ─────────────────────────────────────────────────────────────────────
// Lê o flow-spec do upsell já expandido (expand do build-macawchat) e, se vier, o producao.json com o
// texto dos áudios. Checa o que é estrutural e confiável; "toda menção ao produto leva nome +
// benefício" fica na revisão manual (gate WZ-QG-35), porque regex aqui erraria mais do que acertaria.
const VALOR_FALADO = /R\$\s*\d|\b\d{1,3},\d{2}\b|\breais\b|\be noventa\b|\bcentavos\b/i;
export function auditUpsell(spec, { producao = null } = {}) {
  const findings = [];
  const add = (f) => findings.push(f);
  for (const ref of documentoAntesDoPagamento(spec)) {
    add({ sev: 'ALTO', checagem: 'Upsell · entrega antes do pagamento', ref, oque: `${ref} manda documento num caminho que não passou pelo comprovante aprovado. No upsell a lead paga primeiro (regra 46).`, correcao: 'Mover o documento para depois do leitor positivo (u5_entrega).' });
  }
  for (const n of spec.nodes) {
    if (n.kind !== 'message') continue;
    const noPix = /^u4_pix_/.test(n.ref);
    for (const [i, it] of (n.items || []).entries()) {
      if (it.type === 'text' && !noPix && /R\$\s*\*?\d/.test(it.text || '')) {
        add({ sev: 'MEDIO', checagem: 'Upsell · valor fora do Pix', ref: n.ref, item: i, citacao: it.text, oque: `${n.ref} cita valor fora do balão do Pix. Com 5 preços em teste, quem caiu em outro preço lê o valor errado.`, correcao: 'Valor só no u4_pix (regra 46).' });
      }
    }
  }
  for (const a of producao?.audios || []) {
    if (a.final === false || !a.texto) continue;
    if (VALOR_FALADO.test(a.texto)) {
      add({ sev: 'MEDIO', checagem: 'Upsell · preço falado no áudio', ref: a.id, citacao: a.texto.match(VALOR_FALADO)[0], oque: `O áudio ${a.id} fala valor. No upsell o preço muda por sorteio e o áudio é um só por oferta.`, correcao: 'Tirar o valor do áudio; ele só aparece no texto do Pix (regra 46).' });
    }
  }
  const sorteios = spec.nodes.filter((n) => n.kind === 'random' && /^sorteio_preco_/.test(n.ref));
  const ofertas = (spec.nodes.find((n) => n.ref === 'sorteio_oferta')?.branches || []).length;
  if (ofertas && sorteios.length !== ofertas) add({ sev: 'ALTO', checagem: 'Upsell · sorteio do preço', ref: 'sorteio_preco', oque: `${ofertas} ofertas e ${sorteios.length} sorteios de preço. Toda oferta sorteia os 5 preços.`, correcao: 'Um sorteio_preco por oferta, com os ramos dos preços.' });
  findings.sort((x, y) => SEVERITY[y.sev] - SEVERITY[x.sev]);
  return { findings };
}

// Maior trecho de 8+ palavras seguidas que aparece igual no áudio e no balão.
function sharedRun(a, b, min = 8) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  const A = norm(a); const B = norm(b).join(' ');
  for (let len = Math.min(A.length, 30); len >= min; len--) {
    for (let i = 0; i + len <= A.length; i++) {
      const s = A.slice(i, i + len).join(' ');
      if (B.includes(s)) return s;
    }
  }
  return null;
}

export function toMarkdown(result, file) {
  const { findings, ok, meta } = result;
  const vendas = findings.filter((f) => /Pix|Valor|Downsell|beco|Piso|Purchase|Sorteio/.test(f.checagem) && f.sev === 'ALTO').length;
  const L = [];
  L.push(`# Relatório de auditoria · ${file}`, '');
  L.push('## Resumo', '');
  L.push(`- Problemas encontrados · **${findings.length}** (ALTO ${findings.filter((f) => f.sev === 'ALTO').length} · MÉDIO ${findings.filter((f) => f.sev === 'MEDIO').length} · BAIXO ${findings.filter((f) => f.sev === 'BAIXO').length})`);
  L.push(`- Afetam venda direto (Pix, cobrança parada, valor errado, piso, pixel) · **${vendas}**`);
  L.push(`- Transcrição dos áudios · **${meta.transcricao ? 'feita' : 'NÃO feita. A auditoria de conteúdo ficou só nos balões'}**`);
  L.push(`- Nós ${meta.nodes} · conexões ${meta.edges} · ramos de preço ${meta.ramos} (${meta.precos.map(brl).join(' · ') || 'sem preço lido'})`);
  L.push('', 'O JSON auditado não foi alterado.', '', '## Problemas, do mais grave para o menos grave', '');
  findings.forEach((f, i) => {
    L.push(`### ${i + 1}. [${f.sev}] ${f.checagem} · \`${f.node ? label(f.node) : '-'}\``, '');
    if (f.caminho) L.push(`- **Caminho** · ${f.caminho}`);
    if (f.item !== undefined) L.push(`- **Item** · ${f.item}`);
    if (f.citacao) L.push(`- **Citado** · "${String(f.citacao).replace(/\s+/g, ' ').slice(0, 300)}"`);
    L.push(`- **O que o lead vive** · ${f.oque}`);
    L.push(`- **Correção sugerida** · ${f.correcao}`, '');
  });
  L.push('## O que está certo e deve ser mantido', '');
  for (const o of ok) L.push(`- ${o}`);
  L.push('');
  return L.join('\n');
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (args.upsell) {
    // node audit-macawchat.mjs --upsell <flow-spec.json do upsell> [--producao <producao.json>] [--json]
    try {
      const spec = expand(JSON.parse(readFileSync(args.upsell, 'utf8')));
      const producao = args.producao ? JSON.parse(readFileSync(args.producao, 'utf8')) : null;
      const { findings } = auditUpsell(spec, { producao });
      const out = args.json ? JSON.stringify(findings, null, 2)
        : [`# Auditoria do upsell · ${args.upsell.split(/[\\/]/).pop()}`, '', `Problemas · ${findings.length}${producao ? '' : ' (sem --producao: o texto dos áudios não foi conferido)'}`, '',
          ...findings.map((f, i) => `${i + 1}. [${f.sev}] ${f.checagem} · \`${f.ref}\` · ${f.oque} Correção · ${f.correcao}`), ''].join('\n');
      if (args.out) writeFileSync(args.out, out, 'utf8'); else console.log(out);
      process.exit(findings.some((f) => f.sev === 'ALTO') ? 1 : 0);
    } catch (error) {
      console.error(`Erro na auditoria do upsell: ${error.message}`);
      process.exit(2);
    }
  }
  if (!args.file) {
    console.error('Uso: node audit-macawchat.mjs <export.json> [--transcricoes arq.json] [--genero feminino|masculino] [--precos 9.90,...] [--idioma es-MX] [--out relatorio.md] [--json]');
    process.exit(2);
  }
  try {
    const flow = loadFlow(args.file);
    const transcricoes = args.transcricoes ? JSON.parse(readFileSync(args.transcricoes, 'utf8')) : {};
    const result = audit(flow, { transcricoes, genero: args.genero, precos: args.precos, idioma: args.idioma });
    const out = args.json ? JSON.stringify(result.findings.map(({ node, ...f }) => ({ ...f, ref: node ? label(node) : null })), null, 2) : toMarkdown(result, args.file.split(/[\\/]/).pop());
    if (args.out) writeFileSync(args.out, out, 'utf8'); else console.log(out);
    process.exit(result.findings.some((f) => f.sev === 'ALTO') ? 1 : 0);
  } catch (error) {
    console.error(`Erro na auditoria: ${error.message}`);
    process.exit(2);
  }
}

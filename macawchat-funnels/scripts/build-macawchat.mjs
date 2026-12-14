#!/usr/bin/env node
// Monta o export macawchat (macawchat_flow: 1) a partir do flow-spec aprovado.
// Caminho alternativo ao rascunho pelo MCP (build-flowspec.mjs): arquivo para importar no app.
// Recusa rodar sem aprovação registrada no spec e recusa URL de mídia escrita no spec.
// URL de mídia só entra pelo --manifest (midias-manifest.json do upload-supabase.mjs).
// Sem --manifest, áudio, imagem, vídeo e documento saem vazios.
//
// Uso:
//   node build-macawchat.mjs <flow-spec.json> --out <export.json> [--midias <midias.md>] [--manifest <midias-manifest.json>]
//
// Formato do spec: templates/flow-spec-tmpl.json.
// Exit code: 0 ok, 1 spec recusado, 2 erro de uso.

import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const KINDS = new Set(['trigger', 'once', 'message', 'wait_reply', 'random', 'action', 'media_analyzer', 'meta_pixel', 'business_hours', 'delay', 'condition', 'pagamento', 'end']);
const MEDIA = new Set(['audio', 'image', 'video', 'document']);
const HANDLES = {
  once: ['first', 'repeat'], message: ['default'], wait_reply: ['replied', 'timeout'],
  action: ['default'], media_analyzer: ['sim', 'nao'], business_hours: ['open', 'closed'], delay: ['default'],
  condition: ['true', 'false'], meta_pixel: ['default'],
  // Bloco pagamento (XPAG) do MacawChat, regra 50: gerada segue na hora; pago e nao_pago chegam depois.
  pagamento: ['gerada', 'pago', 'nao_pago', 'erro'],
};

// Moeda do workflow (regra 50): spec.moeda.codigo, padrão BRL. O Pixel e o bloco pagamento usam a mesma.
export const moedaDe = (spec) => String(spec?.moeda?.codigo || spec?.moeda || 'BRL').toUpperCase();
export const PENDENTE = 'PREENCHER_NA_PLATAFORMA';

// Expande as raias do teste de preço. Um nó com "por_variante": true vira um nó
// por variante (ref_<id>), com {PRECO} trocado no texto e {V} no midia_id.
// Qualquer outro campo da variante (ex. "cardapio") vira {CAMPO} no texto.
// Uma conexão com "{v}" vira uma conexão por variante. Um random com
// "ramos_das_variantes": true recebe um ramo por variante.
// Upsell (regra 46): além das variantes (as 5 ofertas), o spec traz "precos" (os 5 preços do nível).
// Um nó com "por_preco": true vira um nó por preço (ref_<p>), com {VALOR} trocado pelo valor e {p}
// pelo id; com por_variante junto, sai um por preço e por oferta (ref_<p>_<v>). Um random com
// "ramos_dos_precos": true recebe um ramo por preço. Conexão com "{p}" sai uma por preço.
export function expandPrecos(spec) {
  // {N} = nível do upsell (1 ou 2), em qualquer texto, tag, coluna ou regra.
  if (spec.tipo === 'upsell' && spec.nivel) spec = JSON.parse(JSON.stringify(spec).replaceAll('{N}', String(spec.nivel)));
  const ps = spec.precos || [];
  if (!ps.length) return spec;
  const sub = (s, p) => String(s).replaceAll('{VALOR}', p.valor).replaceAll('{p}', p.id);
  // Rótulo do sorteio com o símbolo da moeda do workflow (regra 50).
  const SIMB = { BRL: 'R$', MXN: 'MX$', COP: 'COL$', USD: 'US$', ARS: 'AR$', CLP: 'CLP$' };
  const simbolo = SIMB[moedaDe(spec)] || moedaDe(spec);
  const nodes = [];
  for (const n of spec.nodes) {
    if (n.kind === 'random' && n.ramos_dos_precos) {
      const c = { ...n, branches: ps.map((p) => ({ id: p.id, label: `${simbolo} ${p.valor}`, weight: p.peso })) };
      delete c.ramos_dos_precos;
      nodes.push(c);
    } else if (n.por_preco) {
      for (const p of ps) {
        const c = JSON.parse(JSON.stringify(n));
        delete c.por_preco;
        c.ref = `${n.ref}_${p.id}`;
        c.items = (c.items || []).map((it) => ({ ...it, ...(it.text ? { text: sub(it.text, p) } : {}) }));
        if (c.actions) c.actions = c.actions.map((ac) => ({ ...ac, ...(ac.tag_name ? { tag_name: sub(ac.tag_name, p) } : {}) }));
        if (c.valor) c.valor = sub(c.valor, p); // bloco pagamento e Pixel do preço (regra 50)
        nodes.push(c);
      }
    } else nodes.push(n);
  }
  const edges = [];
  for (const e of spec.edges) {
    if (e.some((x) => String(x).includes('{p}'))) for (const p of ps) edges.push(e.map((x) => sub(x, p)));
    else edges.push(e);
  }
  return { ...spec, nodes, edges };
}

export function expand(spec) {
  spec = expandPrecos(spec);
  const vs = spec.variantes || [];
  if (!vs.length) return spec;
  const extra = (s, v) => Object.entries(v)
    .filter(([k]) => !['id', 'label', 'peso', 'preco', 'sobrepor'].includes(k))
    .reduce((acc, [k, val]) => acc.replaceAll(`{${k.toUpperCase()}}`, String(val)), s);
  const sub = (s, v) => extra(String(s), v).replaceAll('{PRECO}', v.preco ?? '{PRECO}').replaceAll('{V}', v.label).replaceAll('{v}', v.id);
  const nodes = [];
  for (const n of spec.nodes) {
    if (n.kind === 'random' && n.ramos_das_variantes) {
      nodes.push({ ...n, branches: vs.map((v) => ({ id: v.id, label: v.label, weight: v.peso })) });
    } else if (n.por_variante) {
      for (const v of vs) {
        const c = JSON.parse(JSON.stringify(n));
        delete c.por_variante;
        // "sobrepor" da variante troca campos deste bloco só nesta raia (ex. o ramo de valor aberto:
        // bloco pagamento com valor_aberto e outros balões). null apaga o campo. Decisão do dono, 02/12/2026.
        for (const [k, val] of Object.entries(v.sobrepor?.[n.ref] || {})) {
          if (val === null) delete c[k]; else c[k] = JSON.parse(JSON.stringify(val));
        }
        c.ref = `${n.ref}_${v.id}`;
        // filename também: no upsell o PDF de cada oferta tem o nome do produto ({PDF_NOME} da variante).
        c.items = (c.items || []).map((it) => ({ ...it, ...(it.text ? { text: sub(it.text, v) } : {}), ...(it.midia_id ? { midia_id: sub(it.midia_id, v) } : {}), ...(it.filename ? { filename: sub(it.filename, v) } : {}) }));
        // Ações da raia: a tag de versão do teste A/B ("AB {Produto} {V}") leva a letra do ramo.
        if (c.actions) c.actions = c.actions.map((ac) => ({ ...ac, ...(ac.tag_name ? { tag_name: sub(ac.tag_name, v) } : {}), ...(ac.column_name ? { column_name: sub(ac.column_name, v) } : {}) }));
        // Upsell: a condição da entrega olha a tag da oferta (rules[].tag) e o Pixel da raia lê o
        // valor do leitor da própria raia ({{analise_r0_{v}.dados.valor}}).
        if (c.rules) c.rules = c.rules.map((r) => ({ ...r, ...(r.tag ? { tag: sub(r.tag, v) } : {}) }));
        if (c.valor) c.valor = sub(c.valor, v);
        nodes.push(c);
      }
    } else nodes.push(n);
  }
  const edges = [];
  for (const e of spec.edges) {
    if (e.some((x) => String(x).includes('{v}'))) for (const v of vs) edges.push(e.map((x) => sub(x, v)));
    else edges.push(e);
  }
  return { ...spec, nodes, edges };
}

export function validateSpec(spec) {
  const errs = [];
  const ap = spec.aprovacao || {};
  if (ap.aprovado !== true || !ap.por || !ap.em) errs.push('JSON: workflow sem aprovação registrada (aprovacao.aprovado/por/em). A fase 2 só roda com aprovação explícita.');
  if (!spec.nome) errs.push('Spec sem "nome".');
  if (spec.tipo === 'upsell') {
    if (!spec.gatilho?.tag) errs.push('Upsell sem gatilho.tag (a tag de compra do nível anterior: "Front {Produto}" no U1, "Upsell 1 {Produto}" no U2).');
  } else if (!spec.gatilho?.keyword) errs.push('Spec sem gatilho.keyword (palavra-chave do produto).');
  const refs = new Set(['gatilho']);
  for (const n of spec.nodes || []) {
    if (!KINDS.has(n.kind) || n.kind === 'trigger') errs.push(`Nó ${n.ref}: kind inválido "${n.kind}".`);
    if (!n.ref) errs.push(`Nó sem ref (kind ${n.kind}).`);
    if (refs.has(n.ref)) errs.push(`ref duplicado: ${n.ref}.`);
    refs.add(n.ref);
    for (const [i, it] of (n.items || []).entries()) {
      if (MEDIA.has(it.type)) {
        if (it.url || it.url_alternativa) errs.push(`JSON: ${n.ref} item ${i} (${it.type}) com URL preenchida. Mídia sai vazia.`);
        if (!it.midia_id) errs.push(`${n.ref} item ${i} (${it.type}) sem midia_id (id do roteiro, para saber qual arquivo vai onde).`);
      }
    }
    if (n.kind === 'random') {
      const sum = (n.branches || []).reduce((s, b) => s + Number(b.weight || 0), 0);
      if (Math.round(sum) !== 100) errs.push(`Sorteio ${n.ref}: pesos somam ${sum}.`);
    }
    // Regra 50: a moeda do Pixel e do bloco pagamento é a do workflow (spec.moeda).
    if (n.kind === 'meta_pixel' && (n.moeda || 'BRL') !== moedaDe(spec)) errs.push(`${n.ref}: Pixel em ${n.moeda || 'BRL'}, mas o workflow é em ${moedaDe(spec)} (regra 50).`);
    if (n.kind === 'pagamento') {
      if ((n.moeda || 'MXN') !== moedaDe(spec)) errs.push(`${n.ref}: pagamento em ${n.moeda || 'MXN'}, mas o workflow é em ${moedaDe(spec)} (regra 50).`);
      if (!n.metodos?.length) errs.push(`${n.ref}: pagamento sem métodos (ex. SPEI e OXXO no México).`);
      if (!n.valor_aberto && (!n.valor || /\{/.test(String(n.valor)))) errs.push(`${n.ref}: pagamento sem valor (veio "${n.valor}").`);
    }
  }
  for (const [src, handle, tgt] of spec.edges || []) {
    if (!refs.has(src)) errs.push(`Conexão de origem desconhecida: ${src}.`);
    if (!refs.has(tgt)) errs.push(`Conexão para destino desconhecido: ${tgt}.`);
    const node = (spec.nodes || []).find((n) => n.ref === src);
    const allowed = src === 'gatilho' ? ['palavra', 'tag', 'midia'] : node?.kind === 'random' ? (node.branches || []).map((b) => b.id) : HANDLES[node?.kind];
    if (allowed && !allowed.includes(handle)) errs.push(`Saída "${handle}" inválida para ${src} (${src === 'gatilho' ? 'gatilho' : node?.kind}). Use ${allowed.join(', ')}.`);
  }
  return errs;
}

// URL de mídia só vem do midias-manifest.json (regra 24). Sem manifest, sai vazia.
function buildItem(it, manifest) {
  const id = randomUUID();
  const m = manifest?.midias?.[it.midia_id];
  const url = m?.url || '';
  if (it.type === 'text') return { id, text: it.text, type: 'text', buttons: [], digitando_segundos: it.digitando_segundos ?? 3 };
  // Como o app faz: .ogg (voz gravada) em url e .m4a de reserva em url_alternativa.
  if (it.type === 'audio') return { id, url: m?.url_gravado || url, type: 'audio', gravado: true, url_alternativa: url, midia_id: it.midia_id };
  if (it.type === 'image') return { id, url, type: 'image', midia_id: it.midia_id };
  if (it.type === 'video') return { id, url, type: 'video', midia_id: it.midia_id };
  if (it.type === 'document') return { id, url, type: 'document', filename: m?.arquivo || it.filename || it.midia_id, midia_id: it.midia_id };
  throw new Error(`Tipo de item desconhecido: ${it.type}`);
}

function buildData(n, manifest) {
  const d = { ref: n.ref, kind: n.kind };
  switch (n.kind) {
    case 'once': d.period = n.period ?? ''; break;
    case 'message': d.items = (n.items || []).map((it) => buildItem(it, manifest)); d.quickReplies = []; d.previa_recolhida = false; break;
    case 'wait_reply': d.timeout_unit = n.timeout_unit; d.timeout_amount = n.timeout_amount; break;
    case 'random':
      d.branches = n.branches.map((b) => ({ id: b.id, label: b.label, weight: b.weight }));
      d.medir_por = n.medir_por ?? 'venda'; d.random_every_time = n.random_every_time ?? false; break;
    case 'action':
      d.actions = n.actions.map((a) => {
        if (a.type === 'move_column') return { id: randomUUID(), type: 'move_column', column_id: a.column_id || PENDENTE, column_name: a.column_name };
        if (a.type === 'add_tag') return { id: randomUUID(), type: 'add_tag', tag_id: a.tag_id || PENDENTE, tag_name: a.tag_name };
        return { id: randomUUID(), ...a }; // notify_human, remove_tag, set_field... seguem como vieram
      });
      break;
    case 'media_analyzer':
      Object.assign(d, { tipos: n.tipos ?? ['imagem', 'pdf'], modelo: '', preset: 'pagamento', confianca: n.confianca ?? 0.8,
        instrucao: n.instrucao, webhook_url: '', webhook_quando: 'sim', rastreio_integration_id: n.rastreio_integration_id || PENDENTE });
      break;
    case 'meta_pixel':
      Object.assign(d, { moeda: n.moeda || 'BRL', valor: n.valor, evento: n.evento ?? 'Purchase', pixel_id: n.pixel_id || PENDENTE, pixel_nome: n.pixel_nome || '' });
      break;
    case 'business_hours':
      Object.assign(d, { days: n.days, start: n.start, end: n.end, timezone: n.timezone || 'America/Sao_Paulo' });
      break;
    case 'delay': Object.assign(d, { amount: n.amount, unit: n.unit }); break;
    case 'pagamento':
      Object.assign(d, { conta: n.conta || PENDENTE, moeda: n.moeda, metodos: n.metodos || [], valor: n.valor, descricao: n.descricao || '',
        escuta_dias: n.escuta_dias ?? 2, mensagem: n.mensagem ?? true, ...(n.ao_falhar ? { ao_falhar: n.ao_falhar } : {}) });
      break;
    case 'condition': Object.assign(d, { match: n.match || 'all', rules: n.rules || [] }); break;
    case 'end': delete d.ref; break;
    default: break;
  }
  return d;
}

export function build(spec, manifest = null) {
  const ids = new Map([['gatilho', 'trigger']]);
  for (const n of spec.nodes) ids.set(n.ref, randomUUID());
  const trigPalavra = 't1';
  const trigMidia = randomUUID();
  const trigger = {
    id: 'trigger', type: 'custom', position: { x: 0, y: 0 },
    data: {
      ref: 'gatilho', kind: 'trigger',
      triggers: [
        spec.gatilho.tag
          ? { id: trigPalavra, type: 'tag', canais: [], tag: spec.gatilho.tag, evento: 'adicionada' }
          : { id: trigPalavra, type: 'dm', canais: spec.gatilho.canais || ['whatsapp'], keyword: spec.gatilho.keyword, operator: 'contains', match_mode: 'keywords' },
        ...(spec.gatilho.midia === false ? [] : [{ id: trigMidia, type: 'media_message', canais: spec.gatilho.canais || ['whatsapp'], keyword: '', operator: 'contains', match_mode: 'keywords' }]),
      ],
      apelidos_usados: spec.nodes.filter((n) => n.kind !== 'end').map((n) => n.ref).concat('gatilho').sort(),
      entry_column_id: spec.gatilho.entry_column_id || PENDENTE,
    },
  };

  // Layout simples: coluna = profundidade no grafo, linha = ordem de chegada.
  const depth = new Map([['gatilho', 0]]);
  const adj = new Map();
  for (const [s, , t] of spec.edges) { if (!adj.has(s)) adj.set(s, []); adj.get(s).push(t); }
  const queue = ['gatilho'];
  while (queue.length) {
    const s = queue.shift();
    for (const t of adj.get(s) || []) if (!depth.has(t)) { depth.set(t, depth.get(s) + 1); queue.push(t); }
  }
  const rows = new Map();
  const nodes = [trigger];
  for (const n of spec.nodes) {
    const col = depth.get(n.ref) ?? 0;
    const row = rows.get(col) || 0; rows.set(col, row + 1);
    nodes.push({ id: ids.get(n.ref), type: 'custom', position: { x: col * 440, y: row * 300 }, data: buildData(n, manifest) });
  }

  const edges = spec.edges.map(([s, h, t]) => ({
    id: randomUUID(), source: ids.get(s), target: ids.get(t),
    sourceHandle: s === 'gatilho' ? (h === 'midia' ? trigMidia : trigPalavra) : h, targetHandle: null,
  }));

  return { macawchat_flow: 1, nome: spec.nome, fluxo: { nodes, edges }, dependencias: spec.dependencias || [] };
}

export function mediaManifest(spec) {
  const L = ['# Mídias para subir na plataforma', '', `Fluxo · ${spec.nome}`, '',
    'Todo item abaixo saiu no JSON com URL vazia. Suba o arquivo no nó e na posição indicados.', '',
    '| midia_id | nó (ref) | posição no nó | tipo | arquivo ou descrição |', '|---|---|---|---|---|'];
  for (const n of spec.nodes) (n.items || []).forEach((it, i) => {
    if (MEDIA.has(it.type)) L.push(`| ${it.midia_id} | ${n.ref} | ${i + 1} | ${it.type} | ${it.filename || it.descricao || ''} |`);
  });
  L.push('', `Campos marcados ${PENDENTE} no JSON dependem da conta (colunas, etiqueta, pixel, integração do analisador).`, '');
  return L.join('\n');
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const argv = process.argv.slice(2);
  const file = argv[0];
  const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : null;
  const midias = argv.includes('--midias') ? argv[argv.indexOf('--midias') + 1] : null;
  const manFile = argv.includes('--manifest') ? argv[argv.indexOf('--manifest') + 1] : null;
  if (!file || !out) {
    console.error('Uso: node build-macawchat.mjs <flow-spec.json> --out <export.json> [--midias <midias.md>] [--manifest <midias-manifest.json>]');
    process.exit(2);
  }
  try {
    const spec = expand(JSON.parse(readFileSync(file, 'utf8')));
    const errs = validateSpec(spec);
    if (errs.length) {
      console.error('Spec recusado. Nada foi gerado.');
      for (const e of errs) console.error(`- ${e}`);
      process.exit(1);
    }
    const flow = build(spec, manFile ? JSON.parse(readFileSync(manFile, 'utf8')) : null);
    writeFileSync(out, JSON.stringify(flow, null, 1), 'utf8');
    if (midias) writeFileSync(midias, mediaManifest(spec), 'utf8');
    const pend = (JSON.stringify(flow).match(new RegExp(PENDENTE, 'g')) || []).length;
    console.log(`OK · ${flow.fluxo.nodes.length} nós · ${flow.fluxo.edges.length} conexões · ${pend} campo(s) ${PENDENTE} · ${out}`);
  } catch (error) {
    console.error(`Erro ao montar o JSON: ${error.message}`);
    process.exit(2);
  }
}

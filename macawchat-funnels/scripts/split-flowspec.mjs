#!/usr/bin/env node
// Divide o FlowSpec do workflow (saída do build-flowspec) em fluxos encadeados que cabem no MCP.
// O MCP do MacawChat usa só os primeiros 60 blocos de um fluxo (descoberto no validar_fluxo em
// 14/11/2026; o manual não cita). O workflow com teste A/B de 5 versões passa de 190 blocos.
//
// Os fluxos se ligam pelos gatilhos que o manual documenta para isso ("tag" e "etapa"):
//   {Produto} - Front                 palavra-chave → once → Novos → sorteio do ÂNGULO → boas-vindas {V}
//                                     (1º balão do E1, regra 54) → tag AB {Produto} {V}
//   {Produto} - Front · Ângulo {V}    tag AB {V} adicionada → E1 do ângulo → Oferta → sorteio do PREÇO → tag Preço
//   {Produto} - Front · Preço R$ {P}  tag "Preço {Produto} {P}" → E3 → entrega → Pix → etapa Entrega
//   {Produto} - Front · Cobrança {N}  etapa Entrega (N=1) ou tag "Cobrança {N} {Produto}" → toques F
//   {Produto} - Front · Comprovante   mídia de quem está em Entrega/Não pagou → leitor → Pixel → Front
//                                     (não existe com o bloco pagamento XPAG, regra 50: a XPAG confirma sozinha)
//   {Produto} - Front · Pós-venda     tag "Front {Produto}" adicionada → E8 (presentes)
// Teste fatorial (pedido do dono, 15/11/2026): 5 ângulos × 5 preços = 25 combinações. Cada ângulo
// sorteia o preço por conta própria, então todo ângulo testa os 5 preços na mesma proporção. Funciona
// porque no workflow o E1 só depende do ângulo e a oferta (E3, A04, E4, E5) só depende do preço: o
// preço da versão {V} vira o fluxo de preço {V}, e o ângulo {V} vira o fluxo de ângulo {V}.
// Texto, tempo e ordem não mudam. Só a entrega muda de lugar: a etapa Entrega passa a ser aplicada
// depois do Pix, para a cobrança começar quando a versão termina.
//
// Nomes: cada fluxo começa pelo nível (00 Front, 01 Ângulos, 02 Preços, 03.. uma Cobrança por nível,
// depois Comprovante e Pós-venda), pedido do dono em 14/11/2026.
//
// Uso:
//   node split-flowspec.mjs <flowspec.json> --out <pasta> [--max 55] [--com-upsell] [--modo upsell]
// --com-upsell  front que tem upsell: o pós-venda perde o retorno de 20 h (o Upsell 1 toma a conversa).
// --modo upsell um nível de upsell ("{Produto} - Upsell {N}", detectado pelo nome): entrada,
//               Oferta A a E, Comprovante, Entrega (veja dividirUpsell). A numeração continua a do
//               funil anterior: --depois <partes.json do front ou do Upsell anterior> (front 00–06 →
//               Upsell 1 07–10 → Upsell 2 11–14), ou --inicio N.
// Saída: <pasta>/NN-<nome>.json (um FlowSpec por arquivo) e <pasta>/partes.json (ordem de criação
// e as tags técnicas que precisam existir antes).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, isMain, slugify } from './lib/env.mjs';

export const MAX_BLOCOS = 55; // folga sob o teto de 60 do MCP

// Nível de cada grupo (pedido do dono, 14/11/2026): o mesmo grupo fica no mesmo nível, e o número vai
// na frente do nome para o app ordenar. 00 Front · 01 Ângulos · 02 Preços · 03.. Cobranças (uma por
// nível) · depois Comprovante e Pós-venda.
export function nivelDe(nome) {
  if (/ · Ângulo [A-Z]$/.test(nome)) return 1;
  if (/ · Preço \S+ /.test(nome)) return 2;
  const c = nome.match(/ · Cobrança (\d+)$/);
  if (c) return 2 + Number(c[1]);
  return null; // Front (0) e os do fim são calculados em numerar()
}
export function numerar(partes) {
  const cobrancas = partes.filter((p) => / · Cobrança \d+$/.test(p.name)).length;
  const temComprovante = partes.some((p) => / · Comprovante$/.test(p.name));
  const fim = { Comprovante: 3 + cobrancas, 'Pós-venda': (temComprovante ? 4 : 3) + cobrancas };
  for (const p of partes) {
    const extra = p.name.match(/ · (Comprovante|Pós-venda)$/);
    const n = extra ? fim[extra[1]] : (nivelDe(p.name) ?? 0);
    p.nivel = n;
    p.name = `${String(n).padStart(2, '0')} · ${p.name}`;
  }
  return partes;
}
// acoes_nao_pagou: com o bloco pagamento (XPAG) a saída nao_pago sai do fluxo de preço.
const REPLICAVEIS = new Set(['uma_vez_compra', 'acoes_cliente', 'acoes_nao_pagou']);
// Símbolo da moeda no nome do fluxo de preço e no rótulo do sorteio (regra 50).
export const SIMBOLO = { BRL: 'R$', MXN: 'MX$', COP: 'COL$', CLP: 'CLP$', ARS: 'AR$', USD: 'US$', BOB: 'Bs', VES: 'Bs' };

// Fábrica do montador: monta um fluxo a partir de um gatilho e de uma lista de refs, e o guarda em
// `partes`. Usada pelo front e pelo upsell.
export function criarMontar(spec, partes, base, replicaveis) {
  const N = new Map(spec.nodes.map((n) => [n.ref, n]));
  // Monta um fluxo a partir de um gatilho e de uma lista de refs. Ligação para fora vira "cortes[to]"
  // (um bloco que fecha o fluxo) ou some, se o destino for de outro fluxo que começa sozinho.
  return function montar(nome, trigger, inicio, refs, { cortes = {}, ligacoes = spec.edges, novos = {} } = {}) {
    const pega = (r) => novos[r] || N.get(r);
    const dentro = new Set(refs);
    const nodes = [{ ...trigger, ref: 'gatilho' }];
    const edges = [];
    const fim = { ref: 'fim', kind: 'end' };
    let usaFim = false;
    const extra = new Map();
    const fila = [...refs];
    for (let i = 0; i < fila.length; i++) {
      const ref = fila[i];
      const n = pega(ref);
      nodes.push(n);
      for (const e of ligacoes.filter((x) => x.from === ref)) {
        let to = e.to;
        if (!dentro.has(to)) {
          if (cortes[to] !== undefined) {
            if (cortes[to] === null) { usaFim = true; to = 'fim'; } else {
              if (!extra.has(to)) extra.set(to, cortes[to]);
              to = extra.get(to).ref;
            }
          } else if (replicaveis.has(to) || pega(to)?.kind === 'end') {
            dentro.add(to); fila.push(to);
          } else { usaFim = true; to = 'fim'; }
        }
        edges.push({ from: ref, ...(e.out !== undefined ? { out: e.out } : {}), to });
      }
      if (n.kind === 'goto_node' && !dentro.has(n.target)) throw new Error(`${nome}: ${ref} volta para ${n.target}, que ficou em outro fluxo`);
    }
    for (const x of extra.values()) {
      nodes.push(x);
      if (x.kind !== 'end') { usaFim = true; edges.push({ from: x.ref, to: 'fim' }); }
    }
    if (usaFim) nodes.push(fim);
    const vistos = new Set();
    const unicas = edges.filter((e) => { const k = `${e.from}|${e.out ?? ''}|${e.to}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
    edges.length = 0; edges.push(...trigger.triggers.map((t) => ({ from: 'gatilho', out: t.key, to: inicio })), ...unicas);
    const fs = { version: 1, name: nome, summary: `${spec.summary} Parte "${nome.replace(`${base}`, '').replace(/^ · /, '') || 'entrada'}".`, nodes, edges, notes: [] };
    if (nodes.length > 60) throw new Error(`${nome}: ${nodes.length} blocos, o MCP aceita 60`);
    partes.push(fs);
    return fs;
  };
}

// Regra 54 (08/12/2026): a lead que escreve recebe a 1ª mensagem na hora, no próprio fluxo do gatilho.
// O 1º balão de texto do E1 de cada versão sai do fluxo do ângulo e vira "boas_vindas_{V}" no Front,
// logo depois do sorteio (instantâneo) e antes da tag que chama o fluxo da versão, com 1 s de digitando.
// Um balão por versão, para os braços do teste não terem bloco comum.
export function boasVindasNaEntrada(spec) {
  const s = structuredClone(spec);
  const N = new Map(s.nodes.map((n) => [n.ref, n]));
  const versoes = (N.get('sorteio_versao')?.branches || []).map((b) => b.key);
  for (const v of versoes) {
    const e1 = N.get(`e1_conexao_${v}`);
    const acoes = `acoes_versao_${v}`;
    const chegada = s.edges.find((e) => e.from === 'sorteio_versao' && e.to === acoes);
    if (!e1 || !chegada || e1.items?.[0]?.type !== 'text' || e1.items.length < 2) continue;
    const ref = `boas_vindas_${v}`;
    s.nodes.push({ ref, kind: 'message', items: [{ ...e1.items.shift(), digitando_segundos: 1 }], quick_replies: [] });
    chegada.to = ref;
    s.edges.push({ from: ref, to: acoes });
  }
  return s;
}

export function dividir(spec, opts = {}) {
  if (/ - Upsell \d+$/.test(String(spec.name)) || opts.modo === 'upsell') return dividirUpsell(spec, opts);
  spec = boasVindasNaEntrada(spec);
  const { max = MAX_BLOCOS, comUpsell = false } = opts;
  const N = new Map(spec.nodes.map((n) => [n.ref, n]));
  const saidas = (ref) => spec.edges.filter((e) => e.from === ref);
  const gat = N.get('gatilho');
  const produto = String(spec.name).replace(/\s*-\s*Front\s*$/, '');
  const base = `${produto} - Front`;
  const coluna = (nome) => `${produto}: ${nome}`;
  const versoes = (N.get('sorteio_versao')?.branches || []).map((b) => b.key);
  const partes = []; const tagsTecnicas = [];

  const montar = criarMontar(spec, partes, base, REPLICAVEIS);

  const trig = (t) => ({ kind: 'trigger', triggers: [].concat(t) });
  // A palavra principal e as extras (gatilho.keywords_extra) entram juntas no fluxo de entrada.
  const palavra = gat.triggers.filter((t) => t.type !== 'media_message');
  const midia = gat.triggers.find((t) => t.type === 'media_message');

  // 1. Entrada: o sorteio manda a boas-vindas da versão (regra 54) e aplica a tag; o fluxo da versão começa pela tag.
  const cortesEntrada = Object.fromEntries(versoes.map((v) => [`e1_conexao_${v}`, null]));
  const boasVindas = versoes.map((v) => `boas_vindas_${v}`).filter((r) => N.has(r));
  montar(base, { ...trig(palavra), etapa_de_entrada: gat.etapa_de_entrada }, 'uma_vez_1',
    ['uma_vez_1', 'acoes_novos', 'sorteio_versao', ...boasVindas, ...versoes.map((v) => `acoes_versao_${v}`)], { cortes: cortesEntrada });

  // 2. Ângulo × preço. O E1 é do ângulo; a oferta (E3, entrega e Pix) é do preço.
  const doE1 = /^(e1_|resposta_e1_|lembrete_e1_|resposta_lembrete_e1_|toque_e1_|resposta_toque_e1_|acoes_oferta_)/;
  const refsDe = (v) => spec.nodes.map((n) => n.ref).filter((r) => new RegExp(`_${v}$`).test(r) && !/^acoes_versao_/.test(r));
  // Com o bloco pagamento (XPAG, regra 50) o preço e a moeda vêm dele; sem ele, do texto da oferta (R$).
  const pagDe = (v) => N.get(`pag_${v}`);
  const simbolo = SIMBOLO[String(pagDe(versoes[0])?.moeda || 'BRL').toUpperCase()] || '$';
  const precoDe = (v) => {
    if (pagDe(v)?.valor_aberto) return 'Aberto'; // ramo de valor aberto: "Preço {Produto} Aberto"
    if (pagDe(v)?.valor) return String(pagDe(v).valor);
    const txt = (N.get(`e3_oferta_${v}`)?.items || []).map((x) => x.text || '').join(' ');
    const m = txt.match(/R\$\s*\*?(\d+,\d{2})/);
    if (!m) throw new Error(`e3_oferta_${v}: não achei o preço (R$ 0,00) no texto`);
    return m[1];
  };
  const precos = versoes.map((v) => ({ v, preco: precoDe(v) }));
  const tagPreco = (p) => {
    const tag = `Preço ${produto} ${p}`;
    if (tag.length > 40) throw new Error(`tag "${tag}" passa de 40 caracteres`);
    return tag;
  };
  precos.forEach(({ preco }) => tagsTecnicas.push(tagPreco(preco)));
  const sorteioBase = N.get('sorteio_versao');

  for (const v of versoes) {
    const refs = refsDe(v).filter((r) => doE1.test(r));
    const novos = {
      sorteio_preco: { ref: 'sorteio_preco', kind: 'random', medir_por: sorteioBase.medir_por, random_every_time: sorteioBase.random_every_time,
        branches: precos.map(({ preco }, k) => ({ key: `p${k + 1}`, label: `${simbolo} ${preco}`, weight: Math.round(100 / precos.length) })) },
    };
    precos.forEach(({ preco }, k) => { novos[`acoes_preco_${k + 1}`] = { ref: `acoes_preco_${k + 1}`, kind: 'action', actions: [{ type: 'add_tag', tag: tagPreco(preco) }] }; });
    const ligacoes = spec.edges.filter((e) => refs.includes(e.from) && e.from !== `acoes_oferta_${v}`);
    ligacoes.push({ from: `acoes_oferta_${v}`, to: 'sorteio_preco' });
    precos.forEach((_, k) => ligacoes.push({ from: 'sorteio_preco', out: `p${k + 1}`, to: `acoes_preco_${k + 1}` }, { from: `acoes_preco_${k + 1}`, to: '(fim)' }));
    const ordem = [`e1_conexao_${v}`, ...refs.filter((r) => r !== `e1_conexao_${v}`), 'sorteio_preco', ...precos.map((_, k) => `acoes_preco_${k + 1}`)];
    montar(`${base} · Ângulo ${v.toUpperCase()}`, trig({ key: 'tag', type: 'tag', tag: N.get(`acoes_versao_${v}`).actions.find((a) => a.type === 'add_tag').tag, evento: 'adicionada' }),
      `e1_conexao_${v}`, ordem, { ligacoes, novos });
  }

  // Preço: a etapa Entrega vai para depois do Pix (é ela que liga a cobrança). O último bloco da raia é o
  // que segue para a primeira espera da cobrança: e5_pix_{v} (Pix) ou e5_dados_{v} (dados da XPAG).
  for (const { v, preco } of precos) {
    const refs = refsDe(v).filter((r) => !doE1.test(r));
    const ultimo = refs.find((r) => spec.edges.some((e) => e.from === r && /^(resposta|espera)_f0$/.test(e.to))) || `e5_pix_${v}`;
    const ligacoes = [];
    for (const e of spec.edges) {
      // Blocos replicados (compra, Front, Não pagou) levam as próprias ligações: no XPAG o pago e o
      // nao_pago saem daqui.
      if ((!refs.includes(e.from) && !REPLICAVEIS.has(e.from)) || e.from === `acoes_entrega_${v}` || e.from === ultimo) continue;
      ligacoes.push(e.to === `acoes_entrega_${v}` ? { ...e, to: `e4_entrega_${v}` } : e);
    }
    ligacoes.push({ from: ultimo, to: `acoes_entrega_${v}` }, { from: `acoes_entrega_${v}`, to: '(fim)' });
    const ordem = [`e3_oferta_${v}`, ...refs.filter((r) => r !== `e3_oferta_${v}`)];
    montar(`${base} · Preço ${simbolo} ${preco}`, trig({ key: 'tag', type: 'tag', tag: tagPreco(preco), evento: 'adicionada' }),
      `e3_oferta_${v}`, ordem, { ligacoes });
  }

  // 3. Cobrança em partes de até `max` blocos. Cada toque F é um passo: (horário) + toque + espera +
  //    leitor + Pixel + volta. A parte seguinte começa pela tag técnica "Cobrança {N} {Produto}".
  const passos = [];
  // Com o bloco pagamento (XPAG) a espera é um delay (espera_fN) e não há leitor nem Pixel por toque.
  const esperaDe = (k) => (N.has(`resposta_f${k}`) ? `resposta_f${k}` : `espera_f${k}`);
  for (let k = 0; N.has(esperaDe(k)); k++) {
    const p = [N.has(`horario_f${k}`) && `horario_f${k}`, k > 0 && (N.has(`cobranca_f${k}`) ? `cobranca_f${k}` : `cobranca_f${k}_ultimo`),
      esperaDe(k), `analise_f${k}`, `pixel_f${k}`, `volta_${k + 1}_analise_f${k}`].filter(Boolean);
    passos.push(p.filter((r) => N.has(r)));
  }
  const grupos = []; let atual = [];
  const custo = (g) => g.flat().length + 7; // gatilho, fim, compra replicada, não pagou, corte
  for (const p of passos) {
    if (atual.length && custo([...atual, p]) > max) { grupos.push(atual); atual = []; }
    atual.push(p);
  }
  if (atual.length) grupos.push(atual);
  grupos.forEach((g, i) => {
    const ultimo = i === grupos.length - 1;
    const ligaNaoPagou = g.flat().some((r) => spec.edges.some((e) => e.from === r && e.to === 'acoes_nao_pagou'));
    const refs = g.flat().concat(ultimo && ligaNaoPagou ? ['acoes_nao_pagou', 'fim_nao_pagou'].filter((r) => N.has(r)) : []);
    const cortes = {};
    if (!ultimo) {
      const tag = `Cobrança ${i + 2} ${produto}`;
      tagsTecnicas.push(tag);
      cortes[grupos[i + 1][0][0]] = { ref: 'proxima_cobranca', kind: 'action', actions: [{ type: 'add_tag', tag }] };
    }
    cortes.e8_obrigado = null;
    const trigger = i === 0
      ? trig({ key: 'etapa', type: 'etapa', etapa: coluna('Entrega') })
      : trig({ key: 'tag', type: 'tag', tag: `Cobrança ${i + 1} ${produto}`, evento: 'adicionada' });
    montar(`${base} · Cobrança ${i + 1}`, trigger, g[0][0], refs, { cortes });
  });

  // 4. Comprovante mandado fora da espera da cobrança (gatilho de mídia filtrado pelas etapas).
  if (midia && N.has('analise_midia')) {
    const refs = ['analise_midia', 'pixel_midia', 'fim_midia_negativa'].filter((r) => N.has(r));
    montar(`${base} · Comprovante`, trig(midia), 'analise_midia', refs, { cortes: { e8_obrigado: null } });
  }

  // 5. Pós-venda: começa quando a tag Front entra (aplicada pelo leitor, em qualquer fluxo).
  //    Com upsell (--com-upsell, regra 45): o Upsell 1 começa 15 min depois da entrega e toma a conversa,
  //    então o retorno de 20 h do pós-venda sai (e8_como_usar vai para o fim), para dois fluxos não
  //    falarem ao mesmo tempo.
  const tagFront = N.get('acoes_cliente').actions.find((a) => a.type === 'add_tag').tag;
  const SEM_RETORNO = new Set(comUpsell ? ['resposta_retorno', 'e8_retorno'] : []);
  const ligPos = comUpsell
    ? spec.edges.filter((e) => e.from !== 'e8_como_usar' && !SEM_RETORNO.has(e.from)).concat({ from: 'e8_como_usar', to: '(fim)' })
    : spec.edges;
  const pos = [];
  for (let r = 'e8_obrigado'; r && N.has(r) && !pos.includes(r) && !SEM_RETORNO.has(r);) {
    pos.push(r);
    const s = ligPos.filter((e) => e.from === r);
    s.forEach((e) => { if (!pos.includes(e.to) && N.has(e.to) && !SEM_RETORNO.has(e.to) && e.to !== s[0].to) pos.push(e.to); });
    r = s[0]?.to;
  }
  montar(`${base} · Pós-venda`, trig({ key: 'tag', type: 'tag', tag: tagFront, evento: 'adicionada' }), 'e8_obrigado', [...new Set(pos)], { ligacoes: ligPos });

  numerar(partes);

  // Conferência: todo bloco do original está em algum fluxo (menos o gatilho, que foi repartido).
  const usados = new Set(partes.flatMap((p) => p.nodes.map((n) => n.ref)));
  const faltam = spec.nodes.map((n) => n.ref).filter((r) => r !== 'gatilho' && !usados.has(r) && !SEM_RETORNO.has(r));
  if (faltam.length) throw new Error(`blocos sem fluxo: ${faltam.join(', ')}`);
  return { partes, tagsTecnicas, produto };
}

// ── Upsell (regras 45 a 47, 15/11/2026) ─────────────────────────────────────────────────────────
// Um nível de upsell (saída do build-flowspec com --tipo upsell) vira 4 grupos, numerados:
//   00 {Produto} - Upsell {N}                tag de compra do nível anterior → once → 15 min →
//                                            Oferta Upsell {N} → sorteio da oferta → tag AB U{N} {Produto} {V}
//   01 {Produto} - Upsell {N} · Oferta {V}   tag AB U{N} da oferta → ponte, dor, oferta, sorteio do preço,
//                                            Pix e cobrança R0 a R4; comprovante → tag Upsell {N} {Produto}
//   02 {Produto} - Upsell {N} · Comprovante  mídia de quem está em Oferta Upsell {N} → leitor → Pixel → tag
//   03 {Produto} - Upsell {N} · Entrega      tag Upsell {N} {Produto} → condição pela tag da oferta →
//                                            ebook da oferta comprada → agradecimento e ponte
// A entrega vem só depois do comprovante (pague primeiro, regra 46).
const REPLICAVEIS_UPSELL = new Set(['uma_vez_compra', 'acoes_compra']);
// O upsell só entra depois que o funil anterior termina, então a numeração continua de onde ele
// parou (decisão do dono, 15/11/2026): front 00–06 → Upsell 1 07–10 → Upsell 2 11–14.
// `inicio` = último nível do funil anterior + 1 (proximoNivel lê o partes.json dele).
export function proximoNivel(partesJson) {
  const niveis = (partesJson?.ordem || []).map((o) => Number(o.nivel)).filter(Number.isFinite);
  if (!niveis.length) throw new Error('partes.json do funil anterior sem níveis (rode o split dele antes)');
  return Math.max(...niveis) + 1;
}
export function numerarUpsell(partes, inicio = 0) {
  // Sem o fluxo Comprovante (bloco XPAG, regra 50) a Entrega sobe um nível, para a numeração não pular.
  const temComprovante = partes.some((p) => / · Comprovante$/.test(p.name));
  for (const p of partes) {
    const n = inicio + (/ · Oferta [A-Z]$/.test(p.name) ? 1 : / · Comprovante$/.test(p.name) ? 2 : / · Entrega$/.test(p.name) ? (temComprovante ? 3 : 2) : 0);
    p.nivel = n;
    p.name = `${String(n).padStart(2, '0')} · ${p.name}`;
  }
  return partes;
}

export function dividirUpsell(spec, { inicio } = {}) {
  if (!Number.isInteger(inicio) || inicio < 1) {
    throw new Error('upsell precisa continuar a numeração do funil anterior: --depois <partes.json do front ou do Upsell anterior> (ou --inicio N)');
  }
  const N = new Map(spec.nodes.map((n) => [n.ref, n]));
  const m = String(spec.name).match(/^(.*) - Upsell (\d+)$/);
  if (!m) throw new Error(`o fluxo do upsell precisa se chamar "{Produto} - Upsell {N}" (veio "${spec.name}")`);
  const [, produto, nivel] = m;
  const base = `${produto} - Upsell ${nivel}`;
  const gat = N.get('gatilho');
  const versoes = (N.get('sorteio_oferta')?.branches || []).map((b) => b.key);
  if (!versoes.length) throw new Error('upsell sem sorteio_oferta');
  const partes = [];
  const montar = criarMontar(spec, partes, base, REPLICAVEIS_UPSELL);
  const trig = (t) => ({ kind: 'trigger', triggers: [t] });
  const tagDe = (ref) => N.get(ref)?.actions?.find((a) => a.type === 'add_tag')?.tag;
  const primeiraCond = `cond_${versoes[0]}`;

  // 00. Entrada: só sorteia a oferta e aplica a tag dela; o fluxo da oferta começa pela tag.
  const tagT = gat.triggers.find((t) => t.type !== 'media_message');
  montar(base, trig(tagT), 'uma_vez_1',
    ['uma_vez_1', 'espera_inicio', 'acoes_oferta_col', 'sorteio_oferta', ...versoes.map((v) => `acoes_versao_${v}`)].filter((r) => N.has(r)),
    { cortes: Object.fromEntries(versoes.map((v) => [`u1_ponte_${v}`, null])) });

  // 01. Ofertas: tudo da raia até a tag de compra; a entrega fica no fluxo 03.
  const daEntrega = /^(cond_|u5_entrega_|u6_ponte_|acoes_versao_)/;
  for (const v of versoes) {
    const refs = spec.nodes.map((n) => n.ref).filter((r) => r.endsWith(`_${v}`) && !daEntrega.test(r));
    const ordem = [`u1_ponte_${v}`, ...refs.filter((r) => r !== `u1_ponte_${v}`)];
    montar(`${base} · Oferta ${v.toUpperCase()}`, trig({ key: 'tag', type: 'tag', tag: tagDe(`acoes_versao_${v}`), evento: 'adicionada' }),
      `u1_ponte_${v}`, ordem, { cortes: { [primeiraCond]: null } });
  }

  // 02. Comprovante mandado fora da espera da cobrança.
  const midia = gat.triggers.find((t) => t.type === 'media_message');
  if (midia && N.has('analise_midia')) {
    montar(`${base} · Comprovante`, trig(midia), 'analise_midia', ['analise_midia', 'pixel_midia', 'fim_midia_negativa'].filter((r) => N.has(r)),
      { cortes: { [primeiraCond]: null } });
  }

  // 03. Entrega: começa pela tag de compra do nível; a condição pela tag da oferta escolhe o ebook.
  const refsEntrega = spec.nodes.map((n) => n.ref).filter((r) => /^(cond_|u5_entrega_|u6_ponte_)/.test(r));
  const ordem = [primeiraCond, ...refsEntrega.filter((r) => r !== primeiraCond)];
  montar(`${base} · Entrega`, trig({ key: 'tag', type: 'tag', tag: tagDe('acoes_compra'), evento: 'adicionada' }), primeiraCond, ordem);

  numerarUpsell(partes, inicio);
  const usados = new Set(partes.flatMap((p) => p.nodes.map((n) => n.ref)));
  const faltam = spec.nodes.map((n) => n.ref).filter((r) => r !== 'gatilho' && !usados.has(r));
  if (faltam.length) throw new Error(`blocos sem fluxo: ${faltam.join(', ')}`);
  const tagsTecnicas = [...new Set(spec.nodes.flatMap((n) => (n.actions || []).filter((a) => a.type === 'add_tag').map((a) => a.tag)))];
  return { partes, tagsTecnicas, produto };
}

function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['com-upsell']);
  if (!pos[0] || !flags.out) { console.error('Uso: node split-flowspec.mjs <flowspec.json> --out <pasta> [--max 55] [--com-upsell] [--modo upsell --depois <partes.json anterior> | --inicio N]'); process.exit(2); }
  const spec = JSON.parse(readFileSync(pos[0], 'utf8'));
  const inicio = flags.depois ? proximoNivel(JSON.parse(readFileSync(flags.depois, 'utf8'))) : (flags.inicio ? Number(flags.inicio) : undefined);
  const { partes, tagsTecnicas, produto } = dividir(spec, { max: Number(flags.max || MAX_BLOCOS), comUpsell: Boolean(flags['com-upsell']), modo: flags.modo, inicio });
  mkdirSync(flags.out, { recursive: true });
  const ordem = partes.map((p, i) => {
    const { nivel } = p; delete p.nivel; // o nível vai no nome e no partes.json, não no FlowSpec
    const arquivo = `${String(i + 1).padStart(2, '0')}-${slugify(p.name)}.json`;
    writeFileSync(join(flags.out, arquivo), JSON.stringify(p, null, 1), 'utf8');
    console.error(`[ok] ${arquivo} · ${p.nodes.length} blocos`);
    return { arquivo, nome: p.name, nivel, blocos: p.nodes.length };
  });
  writeFileSync(join(flags.out, 'partes.json'), JSON.stringify({ produto, tags_tecnicas: tagsTecnicas, ordem }, null, 1), 'utf8');
  console.log(`DIVISÃO · ${partes.length} fluxos · tags técnicas: ${tagsTecnicas.join(', ') || 'nenhuma'} · ${flags.out}`);
}

if (isMain(import.meta.url)) main();

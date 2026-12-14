#!/usr/bin/env node
// Resultado do teste A/B de 5 versões e do funil de um workflow publicado (*ler-resultado).
// Não chama o MCP: lê a coleta.json que o macaw-publisher monta com as respostas do MCP
// (buscar_contatos por tag e por etapa, estatisticas_do_fluxo, numeros_dos_anuncios).
//
// Uso:
//   node resultado-ab.mjs <coleta.json> --out <RESULTADO-aaaa-mm-dd.md> [--registrar <docs/aprendizados.md>]
//
// coleta.json:
// { "produto": "...", "publico": "...", "periodo_dias": 7,
//   "angulos": { "A": { "angulo": "...", "combo": "...", "contatos": ["id", ...] }, ... },   // tag AB {Produto} {V}
//   "precos": { "9,90": { "contatos": ["id", ...] }, ... },                             // tag Preço {Produto} {P}
//   (formato antigo, 5 ramos com ângulo e preço juntos: "ramos": { "A": { "preco", "angulo", "combo", "contatos" } })
//   "compradores": ["id", ...],                       // contatos com a tag Front {Produto}
//   "colunas": { "Novos": 0, "Oferta": 0, "Entrega": 0, "Não pagou": 0, "Front": 0 },
//   "fluxo": { ...resposta do estatisticas_do_fluxo },  // opcional
//   "anuncios": { "gasto": 0, "vendas": 0 },           // opcional
//   "compras_minutos_apos_pix": [12, 95, ...] }        // opcional, para achar o toque que converte
// --registrar acrescenta uma linha de aprendizado em docs/aprendizados.md.

import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs, isMain } from './lib/env.mjs';

const preco = (s) => Number(String(s || '0').replace(/\./g, '').replace(',', '.')) || 0;
// Símbolo da moeda do produto na tabela (regra 50): "moeda": "MXN" na coleta. Padrão R$.
const SIMBOLOS = { BRL: 'R$', MXN: 'MX$', COP: 'COL$', USD: 'US$', ARS: 'AR$', CLP: 'CLP$' };
let SIM = 'R$';
export const simboloDe = (moeda) => SIMBOLOS[String(moeda || 'BRL').toUpperCase()] || String(moeda);
const pct = (x) => `${(x * 100).toFixed(1).replace('.', ',')}%`;
const brl = (x) => `${SIM} ${x.toFixed(2).replace('.', ',')}`;
export const AMOSTRA_MINIMA = 30;

// Minutos depois do Pix em que sai cada toque (data/cadencias.yaml): F1 a F7 de 30 em 30,
// F8 a F16 de 2 em 2 horas a partir do F7.
export const TOQUES = [
  ...[1, 2, 3, 4, 5, 6, 7].map((k) => ({ id: `F${k}`, min: 30 * k })),
  ...[8, 9, 10, 11, 12, 13, 14, 15, 16].map((k) => ({ id: `F${k}`, min: 210 + 120 * (k - 7) })),
];

// A compra feita entre um toque e o seguinte conta para o toque que saiu antes dela.
export function toqueDaCompra(min) {
  let atual = 'E5 (antes da cobrança)';
  for (const t of TOQUES) if (min >= t.min) atual = t.id;
  return atual;
}

// Teste fatorial (padrão desde 15/11/2026): 5 ângulos × 5 preços. A coleta traz os contatos de cada
// tag de ângulo (AB {Produto} {V}) e de cada tag de preço (Preço {Produto} {P}); a célula é a
// interseção. Ângulo e preço também saem somados (efeito principal), que é o que decide primeiro:
// cada célula sozinha leva muito mais tempo para juntar amostra.
export function analisarFatorial(c) {
  const comprou = new Set(c.compradores || []);
  const conj = (o) => Object.entries(o || {}).map(([k, x]) => ({ k, ...x, ids: new Set(x.contatos || []) }));
  const angulos = conj(c.angulos); const precos = conj(c.precos);
  const medir = (ids, valor) => {
    const entraram = ids.size; const quem = [...ids].filter((id) => comprou.has(id));
    const receita = typeof valor === 'function' ? quem.reduce((s, id) => s + valor(id), 0) : quem.length * valor;
    return { entraram, compraram: quem.length, conv: entraram ? quem.length / entraram : 0, receita,
      receita_por_lead: entraram ? receita / entraram : 0, amostra_pequena: entraram < AMOSTRA_MINIMA };
  };
  const precoDoContato = new Map(); for (const p of precos) for (const id of p.ids) precoDoContato.set(id, preco(p.k));
  const valorDe = (id) => precoDoContato.get(id) || 0;
  const celulas = [];
  for (const a of angulos) for (const p of precos) {
    const ids = new Set([...a.ids].filter((id) => p.ids.has(id)));
    celulas.push({ angulo: a.k, desc: a.angulo || '', combo: a.combo || '', preco: p.k, ...medir(ids, preco(p.k)) });
  }
  const porAngulo = angulos.map((a) => ({ angulo: a.k, desc: a.angulo || '', combo: a.combo || '', ...medir(a.ids, valorDe) }));
  const porPreco = precos.map((p) => ({ preco: p.k, ...medir(p.ids, preco(p.k)) }));
  const melhor = (xs) => { const v = xs.filter((x) => !x.amostra_pequena); return (v.length ? v : xs).slice().sort((x, y) => y.receita_por_lead - x.receita_por_lead)[0] || null; };
  return { moeda: c.moeda, celulas, porAngulo, porPreco, melhorAngulo: melhor(porAngulo), melhorPreco: melhor(porPreco), melhorCelula: melhor(celulas) };
}

export function relatorioFatorial(f) {
  SIM = simboloDe(f.moeda);
  const L = ['## Teste fatorial · ângulo × preço', '', '### Por ângulo (todos os preços somados)', '',
    '| Ângulo | Descrição | Entraram | Compraram | Conversão | Receita por lead |', '|---|---|---|---|---|---|'];
  for (const x of f.porAngulo) L.push(`| ${x.angulo}${x === f.melhorAngulo ? ' 🏆' : ''} | ${x.desc} | ${x.entraram}${x.amostra_pequena ? ' ⚠️' : ''} | ${x.compraram} | ${pct(x.conv)} | ${brl(x.receita_por_lead)} |`);
  L.push('', '### Por preço (todos os ângulos somados)', '', '| Preço | Entraram | Compraram | Conversão | Receita por lead |', '|---|---|---|---|---|');
  for (const x of f.porPreco) L.push(`| ${SIM} ${x.preco}${x === f.melhorPreco ? ' 🏆' : ''} | ${x.entraram}${x.amostra_pequena ? ' ⚠️' : ''} | ${x.compraram} | ${pct(x.conv)} | ${brl(x.receita_por_lead)} |`);
  const ps = [...new Set(f.celulas.map((x) => x.preco))]; const as = [...new Set(f.celulas.map((x) => x.angulo))];
  L.push('', '### As 25 combinações (receita por lead · leads)', '', `| Ângulo | ${ps.map((p) => `${SIM} ${p}`).join(' | ')} |`, `|---|${ps.map(() => '---').join('|')}|`);
  for (const a of as) L.push(`| ${a} | ${ps.map((p) => { const x = f.celulas.find((y) => y.angulo === a && y.preco === p); return `${brl(x.receita_por_lead)} · ${x.entraram}${x === f.melhorCelula ? ' 🏆' : ''}${x.amostra_pequena ? ' ⚠️' : ''}`; }).join(' | ')} |`);
  L.push('', `**Melhor ângulo:** ${f.melhorAngulo?.angulo || '-'} · **melhor preço:** ${SIM} ${f.melhorPreco?.preco || '-'} · **melhor combinação:** ${f.melhorCelula ? `${f.melhorCelula.angulo} com ${SIM} ${f.melhorCelula.preco}` : '-'}.`);
  if (f.celulas.some((x) => x.amostra_pequena)) L.push(`⚠️ Combinação com menos de ${AMOSTRA_MINIMA} leads ainda não decide. Decidir primeiro pelo ângulo e pelo preço somados.`);
  L.push('');
  return L.join('\n');
}

export function analisar(c) {
  const comprou = new Set(c.compradores || []);
  const ramos = Object.entries(c.ramos || {}).map(([v, r]) => {
    const entraram = new Set(r.contatos || []).size;
    const compraram = [...new Set(r.contatos || [])].filter((id) => comprou.has(id)).length;
    const conv = entraram ? compraram / entraram : 0;
    return { v, preco: r.preco, angulo: r.angulo || '', combo: r.combo || '', entraram, compraram, conv,
      receita: compraram * preco(r.preco), receita_por_lead: entraram ? (compraram * preco(r.preco)) / entraram : 0,
      amostra_pequena: entraram < AMOSTRA_MINIMA };
  }).sort((a, b) => a.v.localeCompare(b.v));
  // Vencedor pelo que paga as contas: receita por lead que entrou (conversão × preço).
  const validos = ramos.filter((r) => !r.amostra_pequena);
  const base = validos.length ? validos : ramos;
  const vencedor = base.slice().sort((a, b) => b.receita_por_lead - a.receita_por_lead)[0] || null;
  const maisConverte = base.slice().sort((a, b) => b.conv - a.conv)[0] || null;

  const ordem = ['Novos', 'Oferta', 'Entrega', 'Não pagou', 'Front'];
  const col = c.colunas || {};
  const totalEntrou = ramos.reduce((s, r) => s + r.entraram, 0) || ordem.reduce((s, k) => s + (col[k] || 0), 0);
  const funil = ordem.map((k) => ({ coluna: k, parados: col[k] || 0, fatia: totalEntrou ? (col[k] || 0) / totalEntrou : 0 }));

  const toques = {};
  for (const m of c.compras_minutos_apos_pix || []) { const t = toqueDaCompra(m); toques[t] = (toques[t] || 0) + 1; }
  const toqueTop = Object.entries(toques).sort((a, b) => b[1] - a[1])[0] || null;

  const vendas = comprou.size;
  const gasto = c.anuncios?.gasto || 0;
  return { ramos, vencedor, maisConverte, funil, toques, toqueTop, vendas, totalEntrou,
    custo_por_venda: gasto && vendas ? gasto / vendas : null,
    receita: ramos.reduce((s, r) => s + r.receita, 0) };
}

export function relatorio(c, r) {
  SIM = simboloDe(c.moeda);
  // "nivel" na coleta: "front" (padrão), 1 ou 2 (upsell). No upsell, ângulo = oferta e a base é quem
  // entrou no nível (os compradores do nível anterior), não quem chegou pela palavra-chave.
  const nivel = c.nivel && c.nivel !== 'front' ? ` · Upsell ${c.nivel}` : '';
  const L = [`# Resultado · ${c.produto}${nivel} · últimos ${c.periodo_dias || '?'} dias`, ''];
  L.push(`Entraram no teste ${r.totalEntrou} · compraram ${r.vendas} (${pct(r.totalEntrou ? r.vendas / r.totalEntrou : 0)}) · receita ${brl(r.receita)}` +
    (r.custo_por_venda != null ? ` · custo por venda ${brl(r.custo_por_venda)}` : ''), '');
  if (c.angulos && c.precos) {
    const txt = relatorioFatorial(analisarFatorial(c));
    L.push(nivel ? txt.replace('ângulo × preço', 'oferta × preço').replace(/Por ângulo/g, 'Por oferta').replace('**Melhor ângulo:**', '**Melhor oferta:**') : txt);
  }
  if (r.ramos.length) L.push('## Teste A/B · 5 versões', '', '| Versão | Preço | Ângulo | Power Combo | Entraram | Compraram | Conversão | Receita por lead |', '|---|---|---|---|---|---|---|---|');
  for (const x of r.ramos) {
    L.push(`| ${x.v}${x === r.vencedor ? ' 🏆' : ''} | ${SIM} ${x.preco} | ${x.angulo} | ${x.combo} | ${x.entraram}${x.amostra_pequena ? ' ⚠️' : ''} | ${x.compraram} | ${pct(x.conv)} | ${brl(x.receita_por_lead)} |`);
  }
  if (r.ramos.length) L.push('', `**Vencedora (receita por lead):** ${r.vencedor ? `versão ${r.vencedor.v}, ${SIM} ${r.vencedor.preco}, ${r.vencedor.angulo} · ${r.vencedor.combo}` : 'sem dados'}.`);
  if (r.maisConverte && r.maisConverte !== r.vencedor) L.push(`**Mais converte:** versão ${r.maisConverte.v} (${pct(r.maisConverte.conv)}), mas rende menos por lead.`);
  if (r.ramos.some((x) => x.amostra_pequena)) L.push(`⚠️ Ramos com menos de ${AMOSTRA_MINIMA} leads ainda não decidem nada. Deixar rodar mais.`);
  L.push('', '## Onde o lead para', '', '| Coluna | Parados | Fatia |', '|---|---|---|');
  for (const f of r.funil) L.push(`| ${f.coluna} | ${f.parados} | ${pct(f.fatia)} |`);
  if (Object.keys(r.toques).length) {
    L.push('', '## Em que momento a compra acontece', '', '| Momento | Compras |', '|---|---|');
    for (const [t, n] of Object.entries(r.toques)) L.push(`| ${t} | ${n} |`);
    L.push('', `**Toque que mais converte:** ${r.toqueTop[0]}.`);
  }
  L.push('');
  return L.join('\n');
}

export function linhaAprendizado(c, r, data) {
  SIM = simboloDe(c.moeda);
  const v = r.vencedor;
  return `| ${data} | ${c.produto} | ${c.publico || ''} | ${v ? `${v.v} · ${v.angulo}` : ''} | ${v ? v.combo : ''} | ${v ? `${SIM} ${v.preco}` : ''} | ${v ? pct(v.conv) : ''} | ${r.toqueTop ? r.toqueTop[0] : ''} | ${r.funil.slice().sort((a, b) => b.fatia - a.fatia)[0]?.coluna || ''} |`;
}

if (isMain(import.meta.url)) {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const [file] = pos;
  if (!file || !flags.out) {
    console.error('Uso: node resultado-ab.mjs <coleta.json> --out <RESULTADO.md> [--registrar <docs/aprendizados.md>]');
    process.exit(2);
  }
  const c = JSON.parse(readFileSync(file, 'utf8'));
  const r = analisar(c);
  writeFileSync(flags.out, relatorio(c, r), 'utf8');
  if (flags.registrar) {
    if (!existsSync(flags.registrar)) { console.error(`Base de aprendizados não existe: ${flags.registrar}`); process.exit(2); }
    appendFileSync(flags.registrar, `${linhaAprendizado(c, r, new Date().toISOString().slice(0, 10))}\n`, 'utf8');
  }
  console.log(`OK · vencedora ${r.vencedor ? r.vencedor.v : '-'} · ${r.vendas} vendas · ${flags.out}`);
}

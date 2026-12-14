#!/usr/bin/env node
// Confere a escada de upsell (regra 45, checkpoint 0 do *novo-upsell): 5 produtos no Upsell 1 e 5 no
// Upsell 2, todos diferentes entre si e diferentes do front, no nome e na promessa principal.
//
// Uso:
//   node check-escada.mjs <output/{slug}/upsell/ESCADA.json> [--limite 0.6] [--json]
//
// ESCADA.json:
// { "front": { "nome": "...", "promessa": "..." },
//   "u1": [ { "id": "a", "nome": "...", "beneficio": "...", "promessa": "...", "complementa": "..." } ×5 ],
//   "u2": [ ×5, mesmo formato ] }
// Recusa: nível sem exatamente 5 produtos, campo vazio, nome repetido (sem acento e sem caixa) entre os
// 11, e promessa principal parecida demais com outra (Jaccard das palavras de conteúdo ≥ --limite,
// padrão 0,6). "Mudar só o nome" não conta como produto novo.
// Exit: 0 escada ok, 1 recusada, 2 uso.

import { readFileSync } from 'node:fs';
import { parseArgs, isMain } from './lib/env.mjs';

export const LIMITE_PROMESSA = 0.6;
const VAZIAS = new Set(['para', 'pela', 'pelo', 'com', 'sem', 'que', 'uma', 'umas', 'uns', 'dos', 'das', 'nos', 'nas', 'por', 'mais',
  'menos', 'seu', 'sua', 'seus', 'suas', 'meu', 'minha', 'voce', 'voces', 'ela', 'ele', 'isso', 'esse', 'essa', 'este', 'esta', 'como',
  'quando', 'onde', 'tudo', 'todo', 'toda', 'todos', 'todas', 'cada', 'dia', 'dias', 'vai', 'ter', 'tem', 'ser', 'sao', 'nao', 'sim',
  'muito', 'bem', 'ate', 'entre', 'sobre', 'depois', 'antes', 'agora', 'ainda', 'mesmo', 'mesma', 'outro', 'outra']);

export const normalizar = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const palavras = (s) => new Set(normalizar(s).split(' ').filter((w) => w.length > 2 && !VAZIAS.has(w)));
export function jaccard(a, b) {
  const A = palavras(a); const B = palavras(b);
  if (!A.size || !B.size) return 0;
  let comum = 0;
  for (const w of A) if (B.has(w)) comum++;
  return comum / (A.size + B.size - comum);
}

export function checarEscada(escada, { limite = LIMITE_PROMESSA } = {}) {
  const erros = [];
  if (!escada || typeof escada !== 'object') return { ok: false, erros: ['ESCADA.json vazio ou inválido.'] };
  const front = escada.front || {};
  if (!String(front.nome || '').trim()) erros.push('front: falta o nome do produto principal.');
  if (!String(front.promessa || '').trim()) erros.push('front: falta a promessa do produto principal (é ela que o upsell supera).');
  const todos = [{ nivel: 'front', id: '-', ...front }];
  for (const nivel of ['u1', 'u2']) {
    const lista = Array.isArray(escada[nivel]) ? escada[nivel] : [];
    if (lista.length !== 5) erros.push(`${nivel}: precisa de 5 produtos (veio ${lista.length}).`);
    for (const [i, p] of lista.entries()) {
      for (const campo of ['nome', 'beneficio', 'promessa', 'complementa']) {
        if (!String(p?.[campo] || '').trim()) erros.push(`${nivel}.${p?.id || i + 1}: campo "${campo}" vazio.`);
      }
      todos.push({ nivel, id: p?.id || String(i + 1), ...p });
    }
  }
  const rotulo = (p) => (p.nivel === 'front' ? 'front' : `${p.nivel}.${p.id}`);
  for (let i = 0; i < todos.length; i++) {
    for (let j = i + 1; j < todos.length; j++) {
      const a = todos[i]; const b = todos[j];
      if (normalizar(a.nome) && normalizar(a.nome) === normalizar(b.nome)) erros.push(`Produto repetido: ${rotulo(a)} e ${rotulo(b)} se chamam "${b.nome}".`);
      const sim = jaccard(a.promessa, b.promessa);
      if (sim >= limite) erros.push(`Promessa repetida: ${rotulo(a)} e ${rotulo(b)} prometem quase a mesma coisa (semelhança ${sim.toFixed(2).replace('.', ',')}). Produto novo é promessa nova, não só nome novo.`);
    }
  }
  return { ok: erros.length === 0, erros, produtos: todos.length };
}

if (isMain(import.meta.url)) {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['json']);
  if (!pos[0]) { console.error('Uso: node check-escada.mjs <ESCADA.json> [--limite 0.6] [--json]'); process.exit(2); }
  let escada;
  try { escada = JSON.parse(readFileSync(pos[0], 'utf8')); } catch (error) { console.error(`Não li ${pos[0]}: ${error.message}`); process.exit(2); }
  const r = checarEscada(escada, { limite: Number(flags.limite || LIMITE_PROMESSA) });
  if (flags.json) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(r.ok ? `ESCADA OK · ${r.produtos} produtos (front + 5 + 5) sem repetir` : `ESCADA RECUSADA · ${r.erros.length} problema(s)`);
    for (const e of r.erros) console.log(`- ${e}`);
  }
  process.exit(r.ok ? 0 : 1);
}

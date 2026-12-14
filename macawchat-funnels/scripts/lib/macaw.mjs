// Leitura e navegação de um export macawchat (macawchat_flow: 1).
// Sem dependências externas. Usado por audit-macawchat.mjs e build-macawchat.mjs.

import { readFileSync } from 'node:fs';

export function loadFlow(path) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  if (raw.macawchat_flow !== 1 || !raw.fluxo || !Array.isArray(raw.fluxo.nodes)) {
    throw new Error(`Arquivo não parece um export macawchat (macawchat_flow: 1): ${path}`);
  }
  return indexFlow(raw);
}

export function indexFlow(raw) {
  const nodes = raw.fluxo.nodes;
  const edges = raw.fluxo.edges || [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Map(nodes.map((n) => [n.id, []]));
  const inc = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) {
    if (!byId.has(e.source) || !byId.has(e.target)) continue;
    out.get(e.source).push(e);
    inc.get(e.target).push(e);
  }
  return { raw, nodes, edges, byId, out, inc };
}

export const kind = (n) => n?.data?.kind;
export const label = (n) => n?.data?.ref || `${kind(n)}@${String(n?.id).slice(0, 6)}`;

export function nodesOfKind(flow, k) {
  return flow.nodes.filter((n) => kind(n) === k);
}

export function targets(flow, nodeId, handle) {
  return flow.out
    .get(nodeId)
    .filter((e) => handle === undefined || e.sourceHandle === handle)
    .map((e) => flow.byId.get(e.target));
}

// Conjunto de ids alcançáveis a partir de um nó (inclusive), opcionalmente
// sem atravessar nós que satisfazem `stop`.
export function reachable(flow, startId, stop = () => false) {
  const seen = new Set([startId]);
  const queue = [startId];
  while (queue.length) {
    const id = queue.shift();
    const n = flow.byId.get(id);
    if (id !== startId && stop(n)) continue;
    for (const e of flow.out.get(id)) {
      if (!seen.has(e.target)) {
        seen.add(e.target);
        queue.push(e.target);
      }
    }
  }
  return seen;
}

// Menor caminho (lista de "ref --handle-->") de qualquer gatilho até o nó.
export function pathTo(flow, targetId) {
  const starts = nodesOfKind(flow, 'trigger').map((n) => n.id);
  const prev = new Map();
  const queue = [...starts];
  const seen = new Set(starts);
  while (queue.length) {
    const id = queue.shift();
    if (id === targetId) break;
    for (const e of flow.out.get(id)) {
      if (!seen.has(e.target)) {
        seen.add(e.target);
        prev.set(e.target, e);
        queue.push(e.target);
      }
    }
  }
  if (!seen.has(targetId)) return null;
  const steps = [];
  let cur = targetId;
  while (prev.has(cur)) {
    const e = prev.get(cur);
    steps.unshift(`${label(flow.byId.get(e.source))} --${handleName(flow, e)}-->`);
    cur = e.source;
  }
  steps.push(label(flow.byId.get(targetId)));
  return steps.join(' ');
}

export function handleName(flow, e) {
  const src = flow.byId.get(e.source);
  if (kind(src) === 'random') {
    const b = (src.data.branches || []).find((x) => x.id === e.sourceHandle);
    return b ? `ramo ${b.label}` : e.sourceHandle;
  }
  if (kind(src) === 'trigger') {
    const t = (src.data.triggers || []).find((x) => x.id === e.sourceHandle);
    return t ? `gatilho ${t.type}${t.keyword ? ` "${t.keyword}"` : ''}` : e.sourceHandle;
  }
  return e.sourceHandle;
}

export function items(n) {
  return Array.isArray(n?.data?.items) ? n.data.items : [];
}

// Chave de transcrição no formato "<ref>__<índice do item com 2 dígitos>".
export function itemKey(n, index) {
  return `${n.data.ref}__${String(index).padStart(2, '0')}`;
}

// Valores monetários escritos (R$ 19,90 · 19,90 · $19.90 · dezenove e noventa não é coberto).
// Vírgula ou ponto decimal, para fluxos em outros idiomas (regra 48).
const MONEY = /(?:R\$\s*|[$€£]\s*)?\b(\d{1,4})[.,](\d{2})\b/g;
export function moneyValues(text) {
  const vals = [];
  for (const m of String(text || '').matchAll(MONEY)) {
    vals.push(Number(`${m[1]}.${m[2]}`));
  }
  return vals;
}

// Valores falados por extenso mais comuns em low ticket ("dezenove e noventa"). Só português:
// nos outros idiomas a conferência é manual (gate WZ-QG-37, regra 48).
const SPOKEN = {
  nove: 9, dezenove: 19, vinte: 20, 'vinte e nove': 29, trinta: 30, 'trinta e nove': 39,
  quarenta: 40, 'quarenta e nove': 49, cinquenta: 50,
};
// As formas mais longas vêm primeiro e o trecho achado sai do texto, senão
// "vinte e nove e noventa" também contaria como "nove e noventa".
export function spokenValues(text) {
  let t = String(text || '').toLowerCase();
  const vals = [];
  for (const [word, v] of Object.entries(SPOKEN).sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`(^|[^\\p{L}])${word} e noventa(?![\\p{L}])`, 'gu');
    if (re.test(t)) {
      vals.push(v + 0.9);
      t = t.replace(re, '$1 ');
    }
  }
  return vals;
}

export function digitsOnly(s) {
  return String(s || '').replace(/\D/g, '');
}

// Uma "chave sozinha" é um balão que, sem formatação de negrito, é só a chave.
export function isLoneKeyBalloon(text) {
  const t = String(text || '').replace(/[*_~\s]/g, '');
  return /^\+?[\d.\-/()]{11,18}$/.test(t) || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(t) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t);
}

// CPF válido pelos dois dígitos verificadores.
export function cpfValido(d) {
  d = digitsOnly(d);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

// Regra 42: chave de celular sempre no formato E.164 do Banco Central (+55 DDD número).
// 11 dígitos que não são CPF válido = celular sem o +55 (o app pode ler como CPF).
export function celularSem55(text) {
  const t = String(text || '').replace(/[*_~\s]/g, '');
  const d = digitsOnly(t);
  return d.length === 11 && !cpfValido(d) && !t.startsWith('+55');
}

export function keyType(digitsOrText) {
  const s = String(digitsOrText || '');
  if (/@/.test(s)) return 'email';
  if (/^[0-9a-f]{8}-/i.test(s)) return 'aleatoria';
  const d = digitsOnly(s);
  if (d.length === 14) return 'cnpj';
  if (d.length === 11) return cpfValido(d) ? 'cpf' : 'celular';
  if (d.length === 13 && d.startsWith('55')) return 'celular';
  return 'desconhecido';
}

export function questions(text) {
  return String(text || '')
    .split(/(?<=[?])/)
    .map((s) => s.trim())
    .filter((s) => s.endsWith('?'));
}

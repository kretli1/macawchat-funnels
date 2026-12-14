#!/usr/bin/env node
// Gate Agnóstico e Anti-cópia. Procura, num arquivo ou numa pasta, termos de
// OUTROS nichos já produzidos. Os termos ficam um arquivo por nicho em
// macawchat-funnels/lexicos/{slug}.json (a lista do que é proibido):
//   { "slug": "...", "termos": ["nome do narrador", "mecanismo", ...],
//     "frases": ["frase marcante que não pode ser reaproveitada", ...] }
//
// Uso:
//   node check-agnostico.mjs <arquivo-ou-pasta> [--atual <slug>] [--lexicos <pasta>]
//
// --atual    slug do workflow em produção (o léxico dele e os do mesmo produto, campo mesmo_produto, são ignorados)
// --lexicos  onde procurar os léxicos (padrão: lexicos/ do squad)
// Ficam fora da varredura de uma pasta: lexicos/, docs/, tests/, output/ e node_modules/.
// Exit code: 0 limpo, 1 achou termo de outro nicho, 2 erro de uso.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const target = argv.find((a, i) => !a.startsWith('--') && !['--atual', '--lexicos'].includes(argv[i - 1]));
const atual = argv.includes('--atual') ? argv[argv.indexOf('--atual') + 1] : null;
const lexDir = argv.includes('--lexicos') ? argv[argv.indexOf('--lexicos') + 1] : resolve(here, '..', 'lexicos');

if (!target || !existsSync(target)) {
  console.error('Uso: node check-agnostico.mjs <arquivo-ou-pasta> [--atual <slug>] [--lexicos <pasta>]');
  process.exit(2);
}

// "mesmo_produto": slugs do mesmo produto em outro país/idioma (regra 50, 16/11/2026). Com --atual, o
// léxico do mesmo produto não conta como outro nicho (a tradução _pt-BR: usa os termos dele), nos dois
// sentidos: basta um dos léxicos citar o outro.
const todos = [];
if (existsSync(lexDir)) {
  for (const d of readdirSync(lexDir)) {
    if (d.endsWith('.json')) todos.push(JSON.parse(readFileSync(join(lexDir, d), 'utf8')));
  }
}
const lexAtual = todos.find((l) => l.slug === atual);
const mesmoProduto = (lex) => (lexAtual?.mesmo_produto || []).includes(lex.slug) || (lex.mesmo_produto || []).includes(atual);
const lexicos = todos.filter((lex) => lex.slug !== atual && !(atual && mesmoProduto(lex)));
if (!lexicos.length) {
  console.log(`Nenhum léxico de outro nicho em ${lexDir}. Gate sem base de comparação, conferir à mão.`);
  process.exit(0);
}

const files = [];
(function walk(p) {
  const s = statSync(p);
  if (s.isDirectory()) { for (const c of readdirSync(p)) if (!['node_modules', '.git', 'tests', 'docs', 'lexicos', 'output'].includes(c)) walk(join(p, c)); }
  else if (/\.(md|ya?ml|json|txt|mjs)$/i.test(p)) files.push(p);
})(target);

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const hits = [];
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    const l = norm(line);
    for (const lex of lexicos) {
      for (const t of [...(lex.termos || []), ...(lex.frases || [])]) {
        // Fronteira por letra/número Unicode, para léxicos em qualquer idioma (regra 48).
        const re = new RegExp(`(^|[^\\p{L}\\p{N}])${norm(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u');
        if (re.test(l)) hits.push({ f, linha: i + 1, termo: t, nicho: lex.slug, trecho: line.trim().slice(0, 140) });
      }
    }
  });
}

if (!hits.length) {
  console.log(`LIMPO · ${files.length} arquivo(s) conferidos contra ${lexicos.length} nicho(s): ${lexicos.map((l) => l.slug).join(', ')}`);
  process.exit(0);
}
console.log(`REPROVADO · ${hits.length} ocorrência(s) de termo de outro nicho`);
for (const h of hits) console.log(`- ${h.f}:${h.linha} · "${h.termo}" (${h.nicho}) · ${h.trecho}`);
process.exit(1);

#!/usr/bin/env node
// Transcreve os áudios de um export macawchat via Gemini (GEMINI_API_KEY do .env).
// Grava o mapa {"<ref>__<NN>": "texto falado"} que o audit-macawchat.mjs lê.
//
// Uso:
//   node transcribe-audios.mjs <export.json> --out <transcricoes.json> [--limit N] [--idioma es-MX]
//
// Se --out já existir, os itens já transcritos são mantidos e pulados (retomável).
// Rotaciona modelos quando a cota de um acaba (HTTP 429/5xx).

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadFlow, nodesOfKind, items, itemKey } from './lib/macaw.mjs';
import { findEnvKey } from './lib/env.mjs';

const MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-2.5-pro'];
const ENDPOINT = (m, k) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${k}`;
// Idioma (regra 48): sem --idioma, transcreve no idioma em que o áudio foi falado. Com --idioma
// (ex. es-MX), fixa o idioma. Nunca traduz.
function promptTranscricao(idioma) {
  const onde = idioma ? `no idioma ${idioma}` : 'no idioma em que foi falado';
  return `Transcreva literalmente a fala deste áudio, ${onde}. ` +
    'Não resuma, não traduza, não comente. Devolva só o texto falado, com a pontuação natural.';
}
let PROMPT = promptTranscricao();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function transcribe(url, key) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download falhou (${res.status}) ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const mime = /\.m4a(\?|$)/i.test(url) ? 'audio/mp4' : /\.mp3(\?|$)/i.test(url) ? 'audio/mpeg' : 'audio/ogg';
  const body = JSON.stringify({
    contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: buf.toString('base64') } }] }],
    generationConfig: { temperature: 0 },
  });
  let last = '';
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch(ENDPOINT(model, key), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      if (r.ok) {
        const out = await r.json();
        const text = (out.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
        return { text, model };
      }
      last = `${model} HTTP ${r.status}`;
      if ([429, 500, 502, 503, 504].includes(r.status)) { await sleep(15000 * (attempt + 1)); continue; }
      break;
    }
  }
  throw new Error(`Gemini falhou em todos os modelos (${last})`);
}

async function main() {
  const argv = process.argv.slice(2);
  const file = argv.find((a) => !a.startsWith('--') && !['--out', '--limit', '--idioma'].includes(argv[argv.indexOf(a) - 1]));
  const out = argv[argv.indexOf('--out') + 1];
  const limit = argv.includes('--limit') ? Number(argv[argv.indexOf('--limit') + 1]) : Infinity;
  if (!file || !argv.includes('--out')) {
    console.error('Uso: node transcribe-audios.mjs <export.json> --out <transcricoes.json> [--limit N] [--idioma es-MX]');
    process.exit(2);
  }
  if (argv.includes('--idioma')) PROMPT = promptTranscricao(argv[argv.indexOf('--idioma') + 1]);
  const key = findEnvKey('GEMINI_API_KEY');
  if (!key) {
    console.error('GEMINI_API_KEY não encontrada no ambiente nem em nenhum .env acima desta pasta. A auditoria segue só estrutural.');
    process.exit(3);
  }
  const flow = loadFlow(file);
  const map = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
  let done = 0; let failed = 0;
  for (const n of nodesOfKind(flow, 'message')) {
    const its = items(n);
    for (let i = 0; i < its.length; i++) {
      const it = its[i];
      if (it.type !== 'audio') continue;
      const k = itemKey(n, i);
      if (map[k]) continue;
      if (done >= limit) break;
      const url = it.url || it.url_alternativa;
      if (!url) { console.error(`[vazio] ${k} sem URL de áudio`); continue; }
      try {
        const { text, model } = await transcribe(url, key);
        map[k] = text;
        done++;
        writeFileSync(out, JSON.stringify(map, null, 1), 'utf8');
        console.error(`[ok] ${k} via ${model}`);
      } catch (error) {
        failed++;
        console.error(`[erro] ${k}: ${error.message}`);
      }
    }
  }
  console.log(`TRANSCRITOS: ${done} · FALHAS: ${failed} · TOTAL NO ARQUIVO: ${Object.keys(map).length} · ${out}`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(`Erro na transcrição: ${error.message}`);
  process.exit(2);
});

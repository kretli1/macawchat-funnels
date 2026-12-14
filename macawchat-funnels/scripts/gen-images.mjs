#!/usr/bin/env node
// Gera as imagens do workflow e dos ebooks com o Nano Banana (Gemini Image), pela API direta
// do Gemini (GEMINI_API_KEY do .env), no mesmo padrão do aiox-design/nano-banana-generator.
//
// Uso:
//   node gen-images.mjs <producao.json> --out <pasta> [--so C-D01,I02] [--estimar]
//
// Gera só imagens com "gerar": true e "prompt" preenchido. Imagem de autoridade ou de prova
// social (uso "autoridade" ou "prova") nunca é gerada: é foto real do especialista ou de
// cliente autorizado (regras 13 e 21). O script recusa esses usos mesmo com gerar: true.
//
// Campos por imagem: id, uso (capa | ilustracao | explicativa), prompt, proporcao
// ("1:1", "4:5", "3:4", "9:16", "16:9"), modelo (opcional), referencias (caminhos de
// imagens locais para manter estilo, opcional).
// Retomável pelo hash do prompt em <pasta>/geracao-log.json.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { requireEnv, parseArgs, sleep, isMain } from './lib/env.mjs';

const MODELOS = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview', 'gemini-3-pro-image-preview'];
const SEM_COTA = /limit:\s*0\b/;
const ENDPOINT = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;
export const USOS_PROIBIDOS = new Set(['autoridade', 'prova', 'depoimento']);

export function imageJobs(prod, so) {
  const want = so ? new Set(so.split(',').map((s) => s.trim())) : null;
  const jobs = []; const recusadas = []; const sem_prompt = [];
  for (const im of prod.imagens || []) {
    if (want && !want.has(im.id)) continue;
    if (USOS_PROIBIDOS.has(im.uso)) { if (im.gerar) recusadas.push(im.id); continue; }
    if (!im.gerar) continue;
    if (!im.prompt) { sem_prompt.push(im.id); continue; }
    jobs.push(im);
  }
  return { jobs, recusadas, sem_prompt };
}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

async function generate(im, key, base) {
  const parts = [{ text: im.prompt }];
  for (const ref of im.referencias || []) {
    const p = existsSync(ref) ? ref : join(base, ref);
    parts.push({ inline_data: { mime_type: MIME[extname(p).toLowerCase()] || 'image/png', data: readFileSync(p).toString('base64') } });
  }
  const body = JSON.stringify({
    contents: [{ parts }],
    generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: im.proporcao || '1:1' } },
  });
  const modelos = im.modelo ? [im.modelo, ...MODELOS.filter((m) => m !== im.modelo)] : MODELOS;
  const erros = [];
  for (const m of modelos) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch(ENDPOINT(m), { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body });
      if (r.ok) {
        const out = await r.json();
        const img = (out.candidates?.[0]?.content?.parts || []).map((p) => p.inlineData || p.inline_data).find(Boolean);
        if (img) return { buf: Buffer.from(img.data, 'base64'), mime: img.mimeType || img.mime_type, modelo: m };
        erros.push(`${m} respondeu sem imagem (${out.candidates?.[0]?.finishReason || 'sem motivo'})`);
        break;
      }
      const txt = await r.text();
      if (r.status === 429 && SEM_COTA.test(txt)) { erros.push(`${m} sem cota (limite 0)`); break; }
      erros.push(`${m} HTTP ${r.status} ${txt.slice(0, 160).replace(/\s+/g, ' ')}`);
      if ([429, 500, 502, 503, 504].includes(r.status)) { await sleep(15000 * (attempt + 1)); continue; }
      break;
    }
  }
  if (erros.every((e) => e.includes('sem cota'))) {
    throw new Error('a GEMINI_API_KEY está no plano gratuito, que não gera imagem (limite 0). ' +
      'Ative o faturamento do projeto da chave em https://aistudio.google.com/ (Get API key → projeto → Set up billing).');
  }
  throw new Error(erros.join(' | '));
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['estimar']);
  const [file] = pos;
  if (!file || (!flags.out && !flags.estimar)) {
    console.error('Uso: node gen-images.mjs <producao.json> --out <pasta> [--so C-D01,I02] [--estimar]');
    process.exit(2);
  }
  const prod = JSON.parse(readFileSync(file, 'utf8'));
  const { jobs, recusadas, sem_prompt } = imageJobs(prod, flags.so);
  if (recusadas.length) console.error(`[recusado] ${recusadas.join(', ')} · autoridade e prova social não são geradas por IA (regras 13 e 21)`);
  if (sem_prompt.length) console.error(`[pendente] ${sem_prompt.join(', ')} sem prompt`);
  if (flags.estimar) { console.log(`ESTIMATIVA · ${jobs.length} imagens a gerar`); return; }
  const key = requireEnv('GEMINI_API_KEY', 'gerar imagens com o Nano Banana');
  mkdirSync(flags.out, { recursive: true });
  const logFile = join(flags.out, 'geracao-log.json');
  const log = existsSync(logFile) ? JSON.parse(readFileSync(logFile, 'utf8')) : {};
  const base = join(file, '..');
  let feitos = 0; let pulados = 0; let falhas = sem_prompt.length + recusadas.length;
  for (const im of jobs) {
    const h = createHash('sha1').update(JSON.stringify([im.prompt, im.proporcao, im.referencias])).digest('hex').slice(0, 12);
    if (log[im.id]?.hash === h && existsSync(join(flags.out, log[im.id].arquivo))) { pulados++; continue; }
    try {
      const { buf, mime, modelo } = await generate(im, key, base);
      const arquivo = `${im.id}${mime === 'image/jpeg' ? '.jpg' : '.png'}`;
      writeFileSync(join(flags.out, arquivo), buf);
      log[im.id] = { hash: h, arquivo, modelo, em: new Date().toISOString() };
      writeFileSync(logFile, JSON.stringify(log, null, 1), 'utf8');
      feitos++;
      console.error(`[ok] ${im.id} via ${modelo}`);
    } catch (error) {
      falhas++;
      console.error(`[erro] ${im.id}: ${error.message}`);
    }
  }
  console.log(`IMAGENS · geradas ${feitos} · já prontas ${pulados} · falhas/pendentes ${falhas} · ${flags.out}`);
  process.exit(falhas ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro nas imagens: ${e.message}`); process.exit(2); });

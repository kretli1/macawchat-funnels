#!/usr/bin/env node
// Sobe a mídia pronta do workflow no Supabase (bucket público meta-cdn) e grava o
// midias-manifest.json, que é a única fonte de URL de mídia do fluxo (regra 24).
//
// Uso:
//   node upload-supabase.mjs <pasta-do-workflow> --slug <slug> [--dry-run]
//
// O que sobe (ids pelo nome do arquivo):
//   audios/<ID>.m4a            → audio (url)  ·  audios/<ID>.ogg → mesmo áudio como voz gravada (url_gravado)
//   imagens/<ID>.png|jpg       → image  (capas C-*, ilustrações e explicativas)
//   ebooks/pdf/ebooks.json     → document (id → arquivo PDF com o nome que o lead vê)
//   midia-extra/<ID>.<ext>     → mídia que o dono mandou (foto de autoridade, vídeo mp4, PDF pronto)
// Caminho no bucket: workflow-zap/<slug>/<tipo>/<hash8>/<arquivo>. O hash do conteúdo na pasta
// faz arquivo refeito ganhar URL nova (sem cache velho no WhatsApp) e o nome continua limpo.
// Arquivo que já está no manifest com o mesmo hash e URL respondendo não sobe de novo.
//
// Credenciais (.env da raiz): VITE_SUPABASE_URL e, para gravar no bucket, uma destas:
//   SUPABASE_SERVICE_ROLE_KEY  chave de serviço só deste projeto (recomendada: não administra a conta), ou
//   SUPABASE_PROJECT_REF + SUPABASE_ACCESS_TOKEN  token da Management API, que busca a chave de serviço.

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { findEnvKey, requireEnv, parseArgs, isMain } from './lib/env.mjs';

export const BUCKET = 'meta-cdn';
const TIPOS = {
  '.m4a': ['audio', 'audio/mp4'], '.aac': ['audio', 'audio/aac'], '.ogg': ['audio', 'audio/ogg'],
  '.png': ['image', 'image/png'], '.jpg': ['image', 'image/jpeg'], '.jpeg': ['image', 'image/jpeg'],
  '.pdf': ['document', 'application/pdf'], '.mp4': ['video', 'video/mp4'],
};
const PASTA = { audio: 'audios', image: 'imagens', document: 'ebooks', video: 'videos' };

// Lista o que sobe: [{ id, campo, tipo, mime, local, arquivo }]. O .ogg de um áudio é a versão
// "gravado" (voz no WhatsApp) do mesmo id e vai no campo url_gravado do manifest.
export function collect(root) {
  const out = [];
  const add = (id, local) => {
    const ext = extname(local).toLowerCase();
    const t = TIPOS[ext];
    if (!t) return;
    out.push({ id, campo: ext === '.ogg' ? 'gravado' : 'principal', tipo: t[0], mime: t[1], local, arquivo: basename(local) });
  };
  for (const [dir, filtro] of [['audios', /\.(m4a|ogg)$/i], ['imagens', /\.(png|jpe?g)$/i], ['midia-extra', /./]]) {
    const d = join(root, dir);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d)) if (filtro.test(f) && !f.startsWith('.')) add(basename(f, extname(f)), join(d, f));
  }
  const idx = join(root, 'ebooks', 'pdf', 'ebooks.json');
  if (existsSync(idx)) {
    for (const [id, e] of Object.entries(JSON.parse(readFileSync(idx, 'utf8')))) add(id, join(root, 'ebooks', 'pdf', e.arquivo));
  }
  const ids = new Map();
  for (const m of out) {
    const k = `${m.id}/${m.campo}`;
    if (ids.has(k)) throw new Error(`id repetido na mídia: ${m.id} (${ids.get(k)} e ${m.local})`);
    ids.set(k, m.local);
  }
  return out;
}

// Grava no manifest: o arquivo principal em url/arquivo/sha1, o .ogg em url_gravado/arquivo_gravado/sha1_gravado.
export function setManifest(man, m, url, hash, bytes) {
  const e = man.midias[m.id] || { tipo: m.tipo };
  const suf = m.campo === 'gravado' ? '_gravado' : '';
  Object.assign(e, { [`url${suf}`]: url, [`arquivo${suf}`]: m.arquivo, [`bytes${suf}`]: bytes, [`sha1${suf}`]: hash, em: new Date().toISOString() });
  if (m.campo !== 'gravado') e.tipo = m.tipo;
  man.midias[m.id] = e;
}

export function storagePath(slug, m, hash) {
  return `workflow-zap/${slug}/${PASTA[m.tipo]}/${hash.slice(0, 8)}/${encodeURIComponent(m.arquivo)}`;
}

export const publicUrl = (base, path) => `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/${path}`;

async function serviceKey(ref, token) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Management API recusou (HTTP ${r.status}). Confira SUPABASE_ACCESS_TOKEN e SUPABASE_PROJECT_REF.`);
  const keys = await r.json();
  const k = keys.find((x) => x.name === 'service_role') || keys.find((x) => x.type === 'secret');
  if (!k?.api_key) throw new Error('Chave de serviço não encontrada no projeto.');
  return k.api_key;
}

async function probe(url, mime) {
  const r = await fetch(url, { headers: { Range: 'bytes=0-1023' } });
  if (![200, 206].includes(r.status)) return `HTTP ${r.status}`;
  const ct = r.headers.get('content-type') || '';
  if (!ct.startsWith(mime.split('/')[0])) return `content-type ${ct}`;
  return null;
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['dry-run']);
  const [dir] = pos;
  if (!dir || !flags.slug) {
    console.error('Uso: node upload-supabase.mjs <pasta-do-workflow> --slug <slug> [--dry-run]');
    process.exit(2);
  }
  const root = resolve(dir);
  const itens = collect(root);
  const manFile = join(root, 'midias-manifest.json');
  const man = existsSync(manFile) ? JSON.parse(readFileSync(manFile, 'utf8')) : { midias: {} };
  if (flags['dry-run']) {
    for (const m of itens) console.log(`${m.id}\t${m.tipo}\t${(statSync(m.local).size / 1024).toFixed(0)} KB\t${m.local}`);
    console.log(`DRY-RUN · ${itens.length} arquivos, nada foi enviado`);
    return;
  }
  const base = requireEnv('VITE_SUPABASE_URL', 'montar a URL pública do bucket');
  const key = findEnvKey('SUPABASE_SERVICE_ROLE_KEY')
    || await serviceKey(requireEnv('SUPABASE_PROJECT_REF', 'achar o projeto do bucket'),
      requireEnv('SUPABASE_ACCESS_TOKEN', 'buscar a chave de serviço do storage (ou defina SUPABASE_SERVICE_ROLE_KEY)'));
  let enviados = 0; let iguais = 0; let falhas = 0;
  for (const m of itens) {
    const buf = readFileSync(m.local);
    const hash = createHash('sha1').update(buf).digest('hex');
    const suf = m.campo === 'gravado' ? '_gravado' : '';
    const atual = man.midias[m.id];
    if (atual?.[`sha1${suf}`] === hash && !(await probe(atual[`url${suf}`], m.mime))) { iguais++; continue; }
    const path = storagePath(flags.slug, m, hash);
    try {
      const r = await fetch(`${base.replace(/\/$/, '')}/storage/v1/object/${BUCKET}/${path}`, {
        method: 'POST', body: buf,
        headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': m.mime, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' },
      });
      if (!r.ok) throw new Error(`upload HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
      const url = publicUrl(base, path);
      const ruim = await probe(url, m.mime);
      if (ruim) throw new Error(`subiu, mas a URL pública não responde direito (${ruim})`);
      setManifest(man, m, url, hash, buf.length);
      enviados++;
      console.error(`[ok] ${m.id} → ${url}`);
    } catch (error) {
      falhas++;
      console.error(`[erro] ${m.id}: ${error.message}`);
    }
  }
  man.slug = flags.slug; man.bucket = BUCKET; man.atualizado_em = new Date().toISOString();
  writeFileSync(manFile, JSON.stringify(man, null, 1), 'utf8');
  console.log(`UPLOAD · enviados ${enviados} · já no ar ${iguais} · falhas ${falhas} · manifest ${manFile}`);
  process.exit(falhas ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro no upload: ${e.message}`); process.exit(2); });

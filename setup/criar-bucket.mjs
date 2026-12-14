#!/usr/bin/env node
// Cria (ou acerta) o bucket público "meta-cdn" no SEU projeto Supabase e faz um teste de ida e volta:
// sobe uma imagem de 1 pixel, confere que a URL pública abre e apaga a imagem.
// O squad sobe ali os áudios (.ogg/.m4a), imagens e PDFs que o WhatsApp baixa.
//
// Uso: npm run bucket   (ou node setup/criar-bucket.mjs)
// Precisa no .env: VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.

import { findEnvKey } from '../macawchat-funnels/scripts/lib/env.mjs';
import { BUCKET, publicUrl } from '../macawchat-funnels/scripts/upload-supabase.mjs';

const MIMES = ['audio/ogg', 'audio/opus', 'audio/mp4', 'audio/aac', 'audio/mpeg',
  'image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'video/mp4'];
const LIMITE = 50 * 1024 * 1024; // 50 MB, o teto de arquivo do plano grátis

const base = (findEnvKey('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
const key = findEnvKey('SUPABASE_SERVICE_ROLE_KEY');
if (!base || !key) {
  console.error('Faltam VITE_SUPABASE_URL e/ou SUPABASE_SERVICE_ROLE_KEY no .env. Veja o passo 3 do README.');
  process.exit(3);
}
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)) {
  console.error(`VITE_SUPABASE_URL deveria ser algo como https://abcdefgh.supabase.co (está "${base}").`);
  process.exit(3);
}

const headers = { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' };
const config = { public: true, file_size_limit: LIMITE, allowed_mime_types: MIMES };

async function main() {
  let r = await fetch(`${base}/storage/v1/bucket`, {
    method: 'POST', headers, body: JSON.stringify({ id: BUCKET, name: BUCKET, ...config }),
  });
  let txt = await r.text();
  if (r.ok) {
    console.log(`✓ bucket "${BUCKET}" criado (público).`);
  } else if (/already exists|Duplicate/i.test(txt) || r.status === 409) {
    r = await fetch(`${base}/storage/v1/bucket/${BUCKET}`, { method: 'PUT', headers, body: JSON.stringify(config) });
    txt = await r.text();
    if (!r.ok) throw new Error(`o bucket existe, mas não deu para acertar (HTTP ${r.status}: ${txt.slice(0, 200)})`);
    console.log(`✓ bucket "${BUCKET}" já existia; deixado público e com os tipos de arquivo do squad.`);
  } else if (r.status === 401 || r.status === 403) {
    throw new Error('o Supabase recusou a chave. Use a service_role / secret key (não a anon / publishable).');
  } else {
    throw new Error(`HTTP ${r.status}: ${txt.slice(0, 200)}`);
  }

  // Teste de ida e volta com um PNG de 1 pixel.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const path = `_setup/teste-${Date.now()}.png`;
  r = await fetch(`${base}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST', body: png, headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'image/png', 'x-upsert': 'true' },
  });
  if (!r.ok) throw new Error(`upload de teste falhou (HTTP ${r.status}: ${(await r.text()).slice(0, 200)})`);
  const url = publicUrl(base, path);
  const pub = await fetch(url);
  if (!pub.ok) throw new Error(`subiu, mas a URL pública não abre (HTTP ${pub.status}). Confira se o bucket está "Public".`);
  await fetch(`${base}/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers, body: JSON.stringify({ prefixes: [path] }) });
  console.log('✓ teste de upload e URL pública ok (arquivo de teste apagado).');
}

main().catch((e) => { console.error(`✗ Supabase: ${e.message}`); process.exit(1); });

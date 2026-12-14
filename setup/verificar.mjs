#!/usr/bin/env node
// Confere se a máquina e as chaves estão prontas para o squad. Só leitura: não gasta crédito,
// não cria nada no MacawChat e não sobe nada no Supabase.
//
// Uso: npm run verificar   (ou node setup/verificar.mjs)

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findEnvKey } from '../macawchat-funnels/scripts/lib/env.mjs';
import { criarCliente } from '../macawchat-funnels/scripts/macaw-mcp.mjs';
import { BUCKET } from '../macawchat-funnels/scripts/upload-supabase.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
let falhas = 0;
const ok = (nome, msg) => console.log(`✓ ${nome.padEnd(12)} ${msg}`);
const ruim = (nome, msg) => { falhas++; console.log(`✗ ${nome.padEnd(12)} ${msg}`); };
const aviso = (nome, msg) => console.log(`! ${nome.padEnd(12)} ${msg}`);

async function checar(nome, fn) {
  try { await fn(); } catch (e) { ruim(nome, e.message.slice(0, 160)); }
}

// ── Máquina ──
const [maior] = process.versions.node.split('.').map(Number);
if (maior >= 18) ok('Node', process.versions.node); else ruim('Node', `${process.versions.node} (precisa 18 ou mais)`);

const ff = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
if (ff.error) ruim('ffmpeg', 'não encontrado no PATH. Windows: winget install Gyan.FFmpeg · Mac: brew install ffmpeg');
else if (!/libopus/.test(ff.stdout)) ruim('ffmpeg', 'instalado, mas sem libopus (precisa para o áudio .ogg de voz gravada)');
else ok('ffmpeg', 'com libopus');

if (!existsSync(join(raiz, 'macawchat-funnels', 'node_modules', 'playwright-core'))) {
  ruim('npm', 'dependências do squad não instaladas. Rode: npm run setup');
} else {
  await checar('Navegador', async () => {
    const { chromium } = await import('../macawchat-funnels/node_modules/playwright-core/index.mjs');
    const exe = findEnvKey('AD_LIBRARY_CHROME');
    for (const opt of exe ? [{ executablePath: exe }] : [{ channel: 'chrome' }, { channel: 'msedge' }]) {
      try {
        const b = await chromium.launch(opt);
        await b.close();
        return ok('Navegador', `${exe ? 'AD_LIBRARY_CHROME' : opt.channel} abre (ebooks em PDF)`);
      } catch { /* tenta o próximo */ }
    }
    throw new Error('nem Chrome nem Edge abriram. Instale o Google Chrome ou defina AD_LIBRARY_CHROME no .env');
  });
}

// ── Chaves ──
if (!existsSync(join(raiz, '.env'))) ruim('.env', 'não existe. Rode: npm run setup');

await checar('MacawChat', async () => {
  const chave = findEnvKey('MACAWCHAT_API_KEY');
  if (!chave) throw new Error('MACAWCHAT_API_KEY vazia no .env');
  const cli = criarCliente(chave);
  await cli.iniciar();
  const fs = await cli.ferramentas();
  ok('MacawChat', `MCP ok · ${fs.length} ferramentas`);
});

await checar('ElevenLabs', async () => {
  const chave = findEnvKey('ELEVENLABS_API_KEY');
  if (!chave) throw new Error('ELEVENLABS_API_KEY vazia no .env');
  const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': chave } });
  if (!r.ok) throw new Error(`chave recusada (HTTP ${r.status})`);
  const s = await r.json();
  const sobra = (s.character_limit ?? 0) - (s.character_count ?? 0);
  ok('ElevenLabs', `plano ${s.tier} · ${sobra.toLocaleString('pt-BR')} caracteres sobrando no mês`);
  if (s.tier === 'free') aviso('ElevenLabs', 'plano grátis: não dá para os áudios de um funil inteiro, e voz da biblioteca pede plano pago');
});

await checar('Gemini', async () => {
  const chave = findEnvKey('GEMINI_API_KEY');
  if (!chave) throw new Error('GEMINI_API_KEY vazia no .env');
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': chave } });
  if (!r.ok) throw new Error(`chave recusada (HTTP ${r.status})`);
  const { models = [] } = await r.json();
  const img = models.some((m) => /image/.test(m.name));
  ok('Gemini', `chave ok · ${models.length} modelos${img ? ' (com modelo de imagem)' : ''}`);
  aviso('Gemini', 'imagem (Nano Banana) só gera com faturamento ativado no projeto da chave');
});

await checar('Supabase', async () => {
  const base = (findEnvKey('VITE_SUPABASE_URL') || '').replace(/\/$/, '');
  const key = findEnvKey('SUPABASE_SERVICE_ROLE_KEY');
  if (!base || !key) throw new Error('VITE_SUPABASE_URL e/ou SUPABASE_SERVICE_ROLE_KEY vazias no .env');
  const r = await fetch(`${base}/storage/v1/bucket/${BUCKET}`, { headers: { Authorization: `Bearer ${key}`, apikey: key } });
  if (r.status === 401 || r.status === 403) throw new Error('chave recusada: use a service_role / secret key');
  if (!r.ok) throw new Error(`bucket "${BUCKET}" não encontrado. Rode: npm run bucket`);
  const b = await r.json();
  if (!b.public) throw new Error(`bucket "${BUCKET}" existe, mas não é público. Rode: npm run bucket`);
  ok('Supabase', `bucket "${BUCKET}" público`);
});

console.log(falhas ? `\n${falhas} item(ns) para arrumar antes de usar o squad.` : '\nTudo pronto. Abra o Claude Code nesta pasta e digite /funnels');
process.exit(falhas ? 1 : 0);

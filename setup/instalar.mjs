#!/usr/bin/env node
// Primeira instalação: cria o .env a partir do .env.example (sem sobrescrever) e a pasta de saída.
// Rodado por "npm run setup", depois do npm install do squad.

import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = join(raiz, '.env');

if (existsSync(env)) {
  console.log('✓ .env já existe (não foi mexido).');
} else {
  copyFileSync(join(raiz, '.env.example'), env);
  console.log('✓ .env criado a partir do .env.example.');
}
mkdirSync(join(raiz, 'macawchat-funnels', 'output'), { recursive: true });

console.log(`
Próximos passos:
  1. Abra o arquivo .env e preencha as chaves (o README explica onde pegar cada uma).
  2. npm run bucket      → cria o bucket público "meta-cdn" no seu Supabase
  3. npm run verificar   → confere ferramentas e chaves, sem gastar crédito
  4. Abra o Claude Code nesta pasta e digite /funnels
`);

// Utilidades comuns dos scripts de produção do squad.
// Sem dependências externas.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// ── Contas de outros usuários do MacawChat (19/11/2026) ──
// Sem conta ativa, tudo usa as chaves do dono (MACAWCHAT_API_KEY, ELEVENLABS_API_KEY...).
// Com conta ativa (--conta <slug> na linha de comando, ou MACAW_CONTA no ambiente), as chaves
// abaixo passam a ser lidas como NOME__SLUG (ex.: MACAWCHAT_API_KEY__JOAO) e NUNCA caem na chave
// do dono: faltou a da conta, o script para. Assim um fluxo ou um áudio nunca sai na conta errada.
export const CHAVES_POR_CONTA = ['MACAWCHAT_API_KEY', 'ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID'];

let contaFixada = null;

// Normaliza o slug da conta para o sufixo das variáveis (joao-silva → JOAO_SILVA).
export function sufixoConta(conta) {
  return String(conta).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase();
}

// Conta ativa: definida por usarConta(), --conta na linha de comando ou MACAW_CONTA. null = dono.
export function contaAtiva(argv = process.argv) {
  if (contaFixada) return contaFixada;
  const i = argv.indexOf('--conta');
  const v = (i >= 0 ? argv[i + 1] : null) || process.env.MACAW_CONTA || null;
  return v && !/^(dono|principal)$/i.test(v) ? sufixoConta(v) : null;
}

// Usada pelos scripts que leem a conta do próprio arquivo (producao.json → conta).
// Se a linha de comando já disse outra conta, recusa em vez de escolher uma.
export function usarConta(conta) {
  if (!conta) return contaAtiva();
  const pedida = sufixoConta(conta);
  const atual = contaAtiva();
  if (atual && atual !== pedida) {
    console.error(`Conta em conflito: o arquivo é da conta ${pedida} e a linha de comando pediu ${atual}. Nada foi feito.`);
    process.exit(2);
  }
  contaFixada = pedida;
  return pedida;
}

// Nome real da variável, considerando a conta ativa.
export function nomeNaConta(name, conta = contaAtiva()) {
  return conta && CHAVES_POR_CONTA.includes(name) ? `${name}__${conta}` : name;
}

// Lista as contas configuradas no ambiente e nos .env (só os nomes, nunca os valores).
export function listarContas() {
  const contas = {};
  const anotar = (nome) => {
    const m = nome.match(/^([A-Z_]+?)__([A-Z0-9_]+)$/);
    if (m && CHAVES_POR_CONTA.includes(m[1])) (contas[m[2]] ||= new Set()).add(m[1]);
  };
  Object.keys(process.env).forEach(anotar);
  for (const f of arquivosEnv()) {
    for (const linha of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?/);
      if (m && m[2].trim()) anotar(m[1]);
    }
  }
  return Object.fromEntries(Object.entries(contas).map(([k, v]) => [k, [...v].sort()]));
}

function arquivosEnv() {
  const achados = [];
  for (const start of [process.cwd(), here]) {
    let dir = resolve(start);
    for (let i = 0; i < 8; i++) {
      for (const arquivo of ['.env.local', '.env']) {
        const f = join(dir, arquivo);
        if (existsSync(f) && !achados.includes(f)) achados.push(f);
      }
      const up = dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return achados;
}

// Procura NAME no ambiente e depois nos .env.local e .env acima do cwd e acima da pasta dos scripts
// (.env.local é onde o onboarding da ElevenLabs grava a chave).
// Isso acha o .env da raiz do repositório (ver README.md da raiz).
// Com conta ativa, as CHAVES_POR_CONTA são procuradas como NAME__CONTA (sem cair na do dono).
export function findEnvKey(name) {
  name = nomeNaConta(name);
  if (process.env[name]) return process.env[name];
  for (const start of [process.cwd(), here]) {
    let dir = resolve(start);
    for (let i = 0; i < 8; i++) {
      for (const arquivo of ['.env.local', '.env']) {
        const f = join(dir, arquivo);
        if (!existsSync(f)) continue;
        const m = readFileSync(f, 'utf8').match(new RegExp(`^${name}[ \\t]*=[ \\t]*"?([^"\\r\\n]*)"?`, 'm'));
        if (m && m[1].trim()) return m[1].trim();
      }
      const up = dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return null;
}

export function requireEnv(name, para) {
  const v = findEnvKey(name);
  const real = nomeNaConta(name);
  if (!v) {
    const conta = contaAtiva();
    console.error(conta
      ? `${real} não encontrada. A conta ${conta} está ativa e o script não usa a chave do dono no lugar. ` +
        `Ela é usada para ${para}. Coloque no .env da raiz, na seção "MacawChat · contas de outros usuários".`
      : `${name} não encontrada no ambiente nem em nenhum .env acima desta pasta. Ela é usada para ${para}. ` +
        'Coloque no .env da raiz do repositório (modelo em .env.example).');
    process.exit(3);
  }
  if (CHAVES_POR_CONTA.includes(name)) console.error(`[conta] ${contaAtiva() || 'dono'} · ${real}`);
  return v;
}

// Lê os argumentos no formato <posicional...> --flag valor --booleano.
export function parseArgs(argv, booleans = []) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (booleans.includes(k)) flags[k] = true;
      else { flags[k] = argv[i + 1]; i++; }
    } else pos.push(a);
  }
  return { pos, flags };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const isMain = (metaUrl) => {
  const arg = process.argv[1];
  if (!arg) return false;
  return resolve(fileURLToPath(metaUrl)) === resolve(arg);
};

// kebab-case sem acento, para nomes de arquivo e caminhos no storage.
export function slugify(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

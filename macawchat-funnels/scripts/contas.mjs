#!/usr/bin/env node
// Contas de outros usuários do MacawChat (19/11/2026).
// As chaves ficam no .env da raiz com o sufixo da conta: MACAWCHAT_API_KEY__<SLUG>,
// ELEVENLABS_API_KEY__<SLUG> e, opcional, ELEVENLABS_VOICE_ID__<SLUG>. As do dono não mudam.
//
// Uso:
//   node contas.mjs                    # lista as contas configuradas (só nomes, nunca valores)
//   node contas.mjs testar [<slug>]    # confere as chaves (MCP do MacawChat e ElevenLabs), só leitura
//
// Nos outros scripts, a conta entra por --conta <slug> (ou MACAW_CONTA) e, nos áudios, também
// pelo campo "conta" do producao.json. Sem conta, vale a do dono.
// Exit: 0 ok, 1 alguma chave falhou, 2 uso.

import { CHAVES_POR_CONTA, listarContas, sufixoConta, usarConta, findEnvKey, isMain } from './lib/env.mjs';
import { criarCliente } from './macaw-mcp.mjs';

async function testarMacaw(chave) {
  if (!chave) return 'sem chave';
  try {
    const cli = criarCliente(chave);
    await cli.iniciar();
    const fs = await cli.ferramentas();
    return `ok · ${fs.length} ferramentas`;
  } catch (e) { return `FALHOU · ${e.message.slice(0, 120)}`; }
}

async function testarEleven(chave) {
  if (!chave) return 'sem chave';
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': chave } });
    if (!r.ok) return `FALHOU · HTTP ${r.status}`;
    const s = await r.json();
    const resta = (s.character_limit ?? 0) - (s.character_count ?? 0);
    return `ok · plano ${s.tier} · ${resta.toLocaleString('pt-BR')} caracteres restantes`;
  } catch (e) { return `FALHOU · ${e.message.slice(0, 120)}`; }
}

async function main() {
  const [cmd, slug] = process.argv.slice(2);
  const contas = listarContas();
  if (!cmd) {
    const nomes = Object.keys(contas);
    console.log('dono · chaves sem sufixo (padrão)');
    if (!nomes.length) console.log('Nenhuma conta de outro usuário no .env. Formato: MACAWCHAT_API_KEY__<SLUG>, ELEVENLABS_API_KEY__<SLUG>.');
    for (const n of nomes) {
      const falta = CHAVES_POR_CONTA.filter((k) => k !== 'ELEVENLABS_VOICE_ID' && !contas[n].includes(k));
      console.log(`${n.toLowerCase()} · ${contas[n].join(', ')}${falta.length ? ` · FALTA ${falta.join(', ')}` : ''}`);
    }
    return;
  }
  if (cmd !== 'testar') { console.error('Uso: node contas.mjs [testar [<slug>]]'); process.exit(2); }
  const alvo = slug ? [sufixoConta(slug)] : [null, ...Object.keys(contas)];
  let falhou = false;
  for (const c of alvo) {
    if (c) usarConta(c);
    const macaw = await testarMacaw(findEnvKey('MACAWCHAT_API_KEY'));
    const eleven = await testarEleven(findEnvKey('ELEVENLABS_API_KEY'));
    if (!macaw.startsWith('ok') || !eleven.startsWith('ok')) falhou = true;
    console.log(`${c ? c.toLowerCase() : 'dono'}\n  MacawChat  ${macaw}\n  ElevenLabs ${eleven}`);
    // usarConta fixa a conta para o processo; para testar a próxima, roda-se de novo.
    if (!slug && c === null && alvo.length > 1) {
      for (const outra of alvo.slice(1)) {
        const { spawnSync } = await import('node:child_process');
        const r = spawnSync(process.execPath, [process.argv[1], 'testar', outra], { stdio: 'inherit' });
        if (r.status) falhou = true;
      }
      break;
    }
  }
  process.exit(falhou ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro: ${e.message}`); process.exit(1); });

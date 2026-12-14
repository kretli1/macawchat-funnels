#!/usr/bin/env node
// Cliente mínimo do MCP do MacawChat por chave de API (Streamable HTTP, JSON-RPC).
// Serve para o que não cabe numa chamada do chat, como criar um fluxo grande (FlowSpec de ~100 KB).
//
// Uso:
//   node macaw-mcp.mjs ferramentas                              # lista as ferramentas da chave
//   node macaw-mcp.mjs chamar <ferramenta> [args.json]          # chama uma ferramenta com os argumentos do arquivo
//   node macaw-mcp.mjs criar-fluxo <flowspec.json> [--pasta <id>] [--validar]
//
// Credencial: MACAWCHAT_API_KEY (Integrações > MCP), procurada no ambiente e nos .env acima.
// Conta de outro usuário: --conta <slug> (ou MACAW_CONTA) usa MACAWCHAT_API_KEY__<SLUG>, sem cair na do dono.
// Regras do squad valem aqui também: este script nunca chama publicar_fluxo, publicar_agente nem
// confirmar_acao. Publicar é do dono, no app ou com o "sim" dele na hora.
// Exit: 0 ok, 1 a ferramenta devolveu erro, 2 uso, 3 credencial, 4 conexão.

import { readFileSync } from 'node:fs';
import { requireEnv, parseArgs, isMain } from './lib/env.mjs';

export const MCP_URL = 'https://mcp.macawchat.com/mcp';
export const BLOQUEADAS = new Set(['publicar_fluxo', 'publicar_agente', 'confirmar_acao', 'colocar_agente_na_etapa']);

// A resposta pode vir como JSON puro ou como SSE ("event: message\ndata: {...}").
export function lerResposta(texto, id) {
  const t = String(texto).trim();
  const candidatos = t.startsWith('{') ? [t]
    : t.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).filter(Boolean);
  for (const c of candidatos) {
    try {
      const msg = JSON.parse(c);
      if (id === undefined || msg.id === id) return msg;
    } catch { /* linha que não é JSON */ }
  }
  return null;
}

export function criarCliente(chave, url = MCP_URL) {
  let sessao = null; let proximoId = 1;
  async function enviar(corpo) {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${chave}` };
    if (sessao) headers['Mcp-Session-Id'] = sessao;
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(corpo) });
    sessao = r.headers.get('mcp-session-id') || sessao;
    const texto = await r.text();
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} ${texto.slice(0, 300)}`), { status: r.status });
    return texto;
  }
  async function rpc(method, params) {
    const id = proximoId++;
    const msg = lerResposta(await enviar({ jsonrpc: '2.0', id, method, params }), id);
    if (!msg) throw new Error(`resposta sem JSON-RPC para ${method}`);
    if (msg.error) throw new Error(`${method}: ${msg.error.message || JSON.stringify(msg.error)}`);
    return msg.result;
  }
  return {
    async iniciar() {
      await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'macawchat-funnels', version: '1.0.0' } });
      await enviar({ jsonrpc: '2.0', method: 'notifications/initialized' });
    },
    ferramentas: async () => (await rpc('tools/list', {})).tools || [],
    async chamar(nome, args = {}) {
      if (BLOQUEADAS.has(nome)) throw new Error(`${nome} é do dono (publicar/confirmar). O script não chama.`);
      const r = await rpc('tools/call', { name: nome, arguments: args });
      const texto = (r.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
      let dados = texto; try { dados = JSON.parse(texto); } catch { /* texto puro */ }
      return { erro: Boolean(r.isError), dados };
    },
  };
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['validar']);
  const [cmd, a1, a2] = pos;
  if (!['ferramentas', 'chamar', 'criar-fluxo'].includes(cmd) || (cmd !== 'ferramentas' && !a1)) {
    console.error('Uso: node macaw-mcp.mjs ferramentas | chamar <ferramenta> [args.json] | criar-fluxo <flowspec.json> [--pasta <id>] [--validar] [--conta <slug>]');
    process.exit(2);
  }
  const chave = requireEnv('MACAWCHAT_API_KEY', 'falar com o MCP do MacawChat (Integrações > MCP)');
  const cli = criarCliente(chave);
  try { await cli.iniciar(); } catch (e) {
    console.error(`Não conectou no MCP do MacawChat: ${e.message}`);
    process.exit(e.status === 401 || e.status === 403 ? 3 : 4);
  }
  let r;
  if (cmd === 'ferramentas') {
    const fs = await cli.ferramentas();
    console.log(`${fs.length} ferramentas`);
    console.log(fs.map((f) => f.name).join('\n'));
    return;
  }
  if (cmd === 'chamar') {
    r = await cli.chamar(a1, a2 ? JSON.parse(readFileSync(a2, 'utf8')) : {});
  } else {
    const spec = JSON.parse(readFileSync(a1, 'utf8'));
    r = await cli.chamar(flags.validar ? 'validar_fluxo' : 'criar_fluxo', { spec, ...(flags.pasta && !flags.validar ? { pasta_id: flags.pasta } : {}) });
  }
  console.log(typeof r.dados === 'string' ? r.dados : JSON.stringify(r.dados, null, 1));
  process.exit(r.erro ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro: ${e.message}`); process.exit(4); });

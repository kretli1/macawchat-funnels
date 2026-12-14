// Testes de contrato dos scripts do squad. Rodar com:
//   node --test macawchat-funnels/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { expand, validateSpec, build, PENDENTE } from '../scripts/build-macawchat.mjs';
import { audit, auditUpsell } from '../scripts/audit-macawchat.mjs';
import { indexFlow, loadFlow } from '../scripts/lib/macaw.mjs';
import { toFlowSpec, janela24h, documentoAntesDoPagamento, problemasEncaminhar, trechosFixos, problemasIdioma, problemasRastreio } from '../scripts/build-flowspec.mjs';
import { resolveIdioma, temTraducao, semPais } from '../scripts/lib/idioma.mjs';
import { filtrosBusca, candidatas, relatorio as relatorioVozes, registrarVoz } from '../scripts/buscar-vozes.mjs';
import { checarEscada } from '../scripts/check-escada.mjs';
import { dividir, proximoNivel } from '../scripts/split-flowspec.mjs';
import { lerResposta, BLOQUEADAS } from '../scripts/macaw-mcp.mjs';
import { parseWorkflow, merge } from '../scripts/extrair-producao.mjs';
import { estimate, jobHash, resolveVoz, ttsBody, problemasDoTexto, aplicarPronuncia, avisoVoz } from '../scripts/gen-audios.mjs';
import { analisar, toqueDaCompra, relatorio, linhaAprendizado, analisarFatorial, relatorioFatorial } from '../scripts/resultado-ab.mjs';
import { normalizar, comparar, porExtenso } from '../scripts/revisar-audios.mjs';
import { imageJobs } from '../scripts/gen-images.mjs';
import { pdfName, tokensToCss, excedePaginas, MAX_PAGINAS, renderHtml, rotuloSumario } from '../scripts/build-ebooks.mjs';
import { storagePath, publicUrl, setManifest } from '../scripts/upload-supabase.mjs';
import { paraXpag, paraXpagUpsell } from '../scripts/lib/xpag.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const squad = join(here, '..');
const template = JSON.parse(readFileSync(join(squad, 'templates', 'flow-spec-tmpl.json'), 'utf8'));

// Preenche o mapa padrão com textos neutros, como se o workflow tivesse sido aprovado.
function filledSpec() {
  const spec = JSON.parse(JSON.stringify(template));
  spec.aprovacao = { aprovado: true, por: 'teste', em: '2026-10-21', versao_workflow: 'v1' };
  spec.gatilho.keyword = 'teste';
  spec.nome = 'Mecanismo de Teste - Front';
  for (const n of spec.nodes) {
    if (n.kind === 'media_analyzer') n.instrucao = 'positivo só se o valor pago é acima de R$ 9,00 e o recebedor é o CNPJ 12345678000195 ou EMPRESA TESTE LTDA.';
    for (const it of n.items || []) {
      if (it.type !== 'text') continue;
      if (it.text === '{CHAVE_SO_NUMEROS}') it.text = '12345678000195';
      else if (it.text.startsWith('Chave Pix')) it.text = it.text.replace('{CHAVE_FORMATADA}', '12.345.678/0001-95').replace('{TIPO_DA_CHAVE}', 'CNPJ').replace('{NOME_NO_BANCO}', 'EMPRESA TESTE LTDA');
      else if (it.text.includes('{E3_VERSAO_ESCRITA')) it.text = 'Você recebe tudo antes e depois faz a contribuição de R$ {PRECO}, uma vez só.';
      else if (it.text.includes('{MENSAGEM_PARA_ENCAMINHAR')) it.text = 'Oi. Pode fazer um Pix pra mim?\nValor R$ {PRECO}\nChave 12345678000195\nNo banco aparece EMPRESA TESTE LTDA';
      else if (/PERGUNTA|PEDIDO|E5_PEDIDO/.test(it.text)) it.text = 'Posso te mandar?';
      else if (it.text.includes('{F16_ESCRITO}')) it.text = 'Esse é o meu último recado sobre isso. Eu confio em você.';
      else if (it.text.includes('{LINK_OU_ITEM_DO_BONUS}')) it.text = 'https://exemplo.com/bonus';
      else it.text = 'Mensagem neutra do bloco.';
    }
    if (n.kind === 'business_hours') { n.start = '08:00'; n.end = '21:00'; }
    for (const a of n.actions || []) if (a.tag_name) a.tag_name = a.tag_name.replace('{NOME_DO_MECANISMO}', 'Mecanismo de Teste');
  }
  return spec;
}

test('template não monta sem aprovação', () => {
  const errs = validateSpec(expand(template));
  assert.ok(errs.some((e) => e.includes('sem aprovação')));
});

test('spec com URL de mídia preenchida é recusado', () => {
  const spec = filledSpec();
  spec.nodes.find((n) => n.ref === 'e1_conexao').items[1].url = 'https://x/a.ogg'; // antes do expand: e1_conexao ainda sem a letra
  const errs = validateSpec(expand(spec));
  assert.ok(errs.some((e) => e.includes('URL preenchida')));
});

test('mapa padrão aprovado monta, expande 5 raias e sai com mídia vazia', () => {
  const spec = expand(filledSpec());
  assert.deepEqual(validateSpec(spec), []);
  const out = build(spec);
  const nodes = out.fluxo.nodes;
  const offers = nodes.filter((n) => /^e3_oferta_[a-e]$/.test(n.data.ref || ''));
  assert.equal(offers.length, 5);
  const rnd = nodes.find((n) => n.data.kind === 'random');
  assert.deepEqual(rnd.data.branches.map((b) => b.weight), [20, 20, 20, 20, 20]);
  for (const n of nodes) for (const it of n.data.items || []) {
    if (['audio', 'image', 'video', 'document'].includes(it.type)) {
      assert.equal(it.url, '');
      assert.ok(it.midia_id);
    }
  }
  assert.ok(JSON.stringify(out).includes(PENDENTE));
});

test('auditor não acha problema ALTO no mapa padrão montado', () => {
  const flow = indexFlow(build(expand(filledSpec())));
  const { findings } = audit(flow);
  const altos = findings.filter((f) => f.sev === 'ALTO');
  assert.deepEqual(altos.map((f) => `${f.checagem} ${f.oque}`), []);
});

test('auditor pega valor na cobrança, downsell, beco e mensagem depois do último', () => {
  const spec = expand(filledSpec());
  spec.nodes.find((n) => n.ref === 'cobranca_f6').items[1].text = 'Não é pelos 19,90, é pela palavra.';
  spec.nodes.find((n) => n.ref === 'cobranca_f2').items[1].text = 'Libero tudo por apenas R$ 4,90.';
  spec.edges = spec.edges.map((e) => (e[0] === 'analise_f3' && e[1] === 'nao' ? ['analise_f3', 'nao', 'fim_nao_pagou'] : e));
  spec.edges = spec.edges.map((e) => (e[0] === 'resposta_f16' && e[1] === 'timeout' ? ['resposta_f16', 'timeout', 'lembrete_e1_a'] : e));
  const { findings } = audit(indexFlow(build(spec)));
  const tipos = new Set(findings.map((f) => f.checagem));
  assert.ok(tipos.has('Valor fora do lugar'));
  assert.ok(tipos.has('Downsell'));
  assert.ok(tipos.has('Resposta em texto cai num beco'));
  assert.ok(tipos.has('Mensagem depois do "último"'));
});

test('auditor acha os bugs conhecidos do fluxo ao vivo de referência', () => {
  const fonte = join(here, 'fixtures');
  const flow = loadFlow(join(fonte, 'fluxo-referencia-front.macawchat.json'));
  const transcricoes = JSON.parse(readFileSync(join(fonte, 'fluxo-referencia-front.transcricoes.json'), 'utf8'));
  const tipos = new Set(audit(flow, { transcricoes, genero: 'feminino' }).findings.map((f) => f.checagem));
  for (const t of ['Downsell', 'Valor fora do lugar', 'Resposta em texto cai num beco', 'Mensagem depois do "último"',
    'Promessa não cumprida', 'Pix · áudio contradiz balão', 'Mais de uma pergunta no bloco', 'Etapa do CRM fora da hora',
    'Gatilho de mídia sem filtro', 'Sorteio', 'Gênero', 'Par áudio+texto ausente', 'Só o front']) {
    assert.ok(tipos.has(t), `faltou a checagem ${t}`);
  }
});

// ── Produção de mídia e subida para o MacawChat ─────────────────────────────

// Manifest com uma URL para cada midia_id do spec expandido.
function fakeManifest(spec) {
  const midias = {};
  for (const n of spec.nodes) for (const it of n.items || []) {
    if (['audio', 'image', 'video', 'document'].includes(it.type)) {
      midias[it.midia_id] = { tipo: it.type, url: `https://cdn.exemplo.com/${it.midia_id}` };
      if (it.type === 'audio') midias[it.midia_id].url_gravado = `https://cdn.exemplo.com/${it.midia_id}.ogg`;
    }
  }
  return { midias };
}

// O que o macaw-publisher passa, vindo do catalogo do MCP.
const OPTS = { funil: 'Mecanismo de Teste', pixel: 'Pixel X', rastreio: 'Análise de mídia: 05 · Mecanismo de Teste - Front · Comprovante', conta: 'Narrador X', contas: ['Narrador X', 'Outra Conta', 'Mais Uma'] };

test('FlowSpec do mapa padrão: sem ciclo, saídas ligadas, mídia do manifest, leitor e pixel criados direto', () => {
  const spec = expand(filledSpec());
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  assert.deepEqual(errs, []);
  const byRef = new Map(flowspec.nodes.map((n) => [n.ref, n]));
  assert.equal(flowspec.nodes.filter((n) => n.kind === 'trigger').length, 1);
  assert.ok(!flowspec.nodes.some((n) => n.kind === 'manter'), 'não há mais bloco manter nem fluxo-modelo');
  const leitor = byRef.get('analise_f0');
  assert.equal(leitor.kind, 'media_analyzer');
  assert.equal(leitor.rastreio, OPTS.rastreio);
  assert.ok(leitor.instrucao.includes('12345678000195'));
  const px = byRef.get('pixel_f0');
  assert.deepEqual([px.kind, px.pixel, px.evento, px.valor], ['meta_pixel', 'Pixel X', 'Purchase', '{{analise_f0.dados.valor}}']);
  // gatilho: etapa de entrada, só no número do produto, mídia só de quem recebeu o Pix
  const g = byRef.get('gatilho');
  assert.equal(g.etapa_de_entrada, 'Mecanismo de Teste: Novos');
  assert.ok(g.triggers.every((x) => JSON.stringify(x.contas_fora) === JSON.stringify(['Outra Conta', 'Mais Uma'])));
  assert.deepEqual(g.triggers.find((x) => x.type === 'media_message').filtro, { etapas: ['Mecanismo de Teste: Entrega', 'Mecanismo de Teste: Não pagou'] });
  // sorteio mede por venda e fixa o contato no ramo
  const rnd = flowspec.nodes.find((n) => n.kind === 'random');
  assert.deepEqual([rnd.medir_por, rnd.random_every_time], ['venda', false]);
  // analisador "sim" vai ao pixel, e o pixel segue para o uma_vez_compra
  assert.ok(flowspec.edges.some((e) => e.from === 'analise_f0' && e.out === 'sim' && e.to === 'pixel_f0'));
  assert.ok(flowspec.edges.some((e) => e.from === 'pixel_f0' && e.to === 'uma_vez_compra'));
  // "não" do analisador volta para a espera por goto_node, nunca por ligação de volta
  const volta = flowspec.edges.find((e) => e.from === 'analise_f0' && e.out === 'nao');
  assert.equal(byRef.get(volta.to).kind, 'goto_node');
  assert.equal(byRef.get(volta.to).target, 'resposta_f0');
  // sem ciclo
  const adj = new Map();
  for (const e of flowspec.edges) { if (!adj.has(e.from)) adj.set(e.from, []); adj.get(e.from).push(e.to); }
  const st = new Map();
  const dfs = (u) => { st.set(u, 1); for (const v of adj.get(u) || []) { assert.notEqual(st.get(v), 1, `ciclo em ${u} → ${v}`); if (!st.has(v)) dfs(v); } st.set(u, 2); };
  dfs('gatilho');
  // toda mídia com URL https e cada ligação com destino existente
  for (const n of flowspec.nodes) for (const it of n.items || []) if (it.type !== 'text') assert.match(it.url, /^https:\/\//);
  for (const e of flowspec.edges) assert.ok(byRef.has(e.to) && byRef.has(e.from), `${e.from} → ${e.to}`);
});

test('FlowSpec recusa mídia sem URL, leitor sem instrução e falta de pixel', () => {
  const spec = expand(filledSpec());
  const man = fakeManifest(spec);
  delete man.midias['A01-A'];
  spec.nodes.find((n) => n.ref === 'analise_f3').instrucao = '{PROMPT_DO_ANALISADOR}';
  const { errs } = toFlowSpec(spec, man, OPTS);
  assert.ok(errs.some((e) => e.includes('A01-A')));
  assert.ok(errs.some((e) => e.includes('analise_f3')));
  assert.ok(toFlowSpec(spec, man, { ...OPTS, pixel: '' }).errs.some((e) => e.includes('--pixel')));
  spec.nodes.find((n) => n.ref === 'analise_f3').instrucao = 'positivo só se o valor pago é acima de R$ 9,00.';
  const pend = toFlowSpec(spec, man, { ...OPTS, permitir: true });
  assert.deepEqual(pend.errs, []);
  assert.ok(pend.flowspec.notes.some((n) => n.includes('A01-A')));
});

test('export de importação só recebe URL pelo manifest', () => {
  const spec = expand(filledSpec());
  const out = build(spec, fakeManifest(spec));
  const midias = out.fluxo.nodes.flatMap((n) => n.data.items || []).filter((it) => it.type !== 'text');
  assert.ok(midias.length && midias.every((it) => it.url.startsWith('https://')));
});

test('funil por etapa: o mapa padrão move por Novos, Oferta, Entrega, Não pagou e Front, com a tag Front', () => {
  const spec = expand(filledSpec());
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const acts = flowspec.nodes.filter((n) => n.kind === 'action').flatMap((n) => n.actions);
  const cols = new Set(acts.filter((a) => a.type === 'move_column').map((a) => a.column));
  assert.deepEqual([...cols].sort(), ['Novos', 'Oferta', 'Entrega', 'Não pagou', 'Front'].map((c) => `Mecanismo de Teste: ${c}`).sort());
  assert.ok(acts.some((a) => a.type === 'add_tag' && a.tag.startsWith('Front ')));
  // Sem E2 (regra 36): em cada versão, a resposta ao E1 vai direto para a Oferta e dali para o E3
  for (const v of ['a', 'b', 'c', 'd', 'e']) {
    for (const r of ['resposta_e1', 'resposta_lembrete_e1', 'resposta_toque_e1']) {
      assert.ok(flowspec.edges.some((e) => e.from === `${r}_${v}` && e.out === 'replied' && e.to === `acoes_oferta_${v}`), `${r}_${v}`);
    }
    assert.ok(flowspec.edges.some((e) => e.from === `acoes_oferta_${v}` && e.to === `e3_oferta_${v}`));
  }
  assert.ok(!flowspec.nodes.some((n) => /e2|compromisso/.test(n.ref)), 'sobrou bloco do E2');
  // E1 com 3 áudios intercalados com a versão escrita
  const e1 = flowspec.nodes.find((n) => n.ref === 'e1_conexao_a').items.map((i) => i.type);
  assert.deepEqual(e1, ['text', 'audio', 'text', 'audio', 'text', 'audio', 'text']);
});

test('teste A/B de 5 versões: sorteio logo depois do Novos, cada ramo com E1 e preço próprios (regra 37)', () => {
  const spec = expand(filledSpec());
  // Os textos do E1 de cada versão vêm dos campos da variante
  const raw = JSON.parse(JSON.stringify(template));
  raw.variantes.forEach((v) => { v.e1_abertura = `Oi {{primeiro_nome}}, abertura da versão ${v.label}`; });
  const porVersao = expand(raw).nodes.filter((n) => /^e1_conexao_/.test(n.ref)).map((n) => n.items[0].text);
  assert.deepEqual(porVersao, ['A', 'B', 'C', 'D', 'E'].map((l) => `Oi {{primeiro_nome}}, abertura da versão ${l}`));
  const out = build(spec);
  const byRef = new Map(out.fluxo.nodes.map((n) => [n.data.ref, n]));
  const rnd = out.fluxo.nodes.find((n) => n.data.kind === 'random');
  assert.equal(rnd.data.ref, 'sorteio_versao');
  assert.deepEqual(rnd.data.branches.map((b) => b.weight), [20, 20, 20, 20, 20]);
  const novos = byRef.get('acoes_novos');
  assert.ok(out.fluxo.edges.some((e) => e.source === novos.id && e.target === rnd.id), 'Novos → sorteio');
  for (const v of ['a', 'b', 'c', 'd', 'e']) {
    const e1 = byRef.get(`e1_conexao_${v}`);
    assert.ok(e1, `falta e1_conexao_${v}`);
    const tag = byRef.get(`acoes_versao_${v}`);
    assert.ok(out.fluxo.edges.some((e) => e.source === rnd.id && e.sourceHandle === v && e.target === tag.id), 'sorteio → tag da versão');
    assert.ok(out.fluxo.edges.some((e) => e.source === tag.id && e.target === e1.id), 'tag da versão → E1');
    const ids = e1.data.items.filter((i) => i.type === 'audio').map((i) => i.midia_id);
    assert.deepEqual(ids, ['A01', 'A02', 'A03'].map((a) => `${a}-${v.toUpperCase()}`));
  }
  // Auditor lê o preço de cada ramo na oferta, mesmo com o E1 no meio
  const { findings } = audit(indexFlow(out));
  assert.ok(!findings.some((f) => f.checagem === 'Sorteio' && /Não achei o preço/.test(f.oque)), 'auditor não achou a oferta do ramo');
});

test('áudio gravado: .ogg e .m4a do mesmo id no manifest, e o export usa .ogg em url e .m4a em url_alternativa', () => {
  const man = { midias: {} };
  setManifest(man, { id: 'A01', campo: 'principal', tipo: 'audio', arquivo: 'A01.m4a' }, 'https://x/A01.m4a', 'h1', 10);
  setManifest(man, { id: 'A01', campo: 'gravado', tipo: 'audio', arquivo: 'A01.ogg' }, 'https://x/A01.ogg', 'h2', 8);
  assert.equal(man.midias.A01.url, 'https://x/A01.m4a');
  assert.equal(man.midias.A01.url_gravado, 'https://x/A01.ogg');
  const spec = expand(filledSpec());
  const m = fakeManifest(spec);
  m.midias['A01-A'] = man.midias.A01;
  const it = build(spec, m).fluxo.nodes.find((n) => n.data.ref === 'e1_conexao_a').data.items.find((x) => x.midia_id === 'A01-A');
  assert.equal(it.url, 'https://x/A01.ogg');
  assert.equal(it.url_alternativa, 'https://x/A01.m4a');
  assert.equal(it.gravado, true);
});

test('FlowSpec escreve a etapa como "Funil: Etapa" quando recebe o funil', () => {
  const spec = expand(filledSpec());
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const cols = flowspec.nodes.filter((n) => n.kind === 'action').flatMap((n) => n.actions).filter((a) => a.type === 'move_column').map((a) => a.column);
  assert.ok(cols.length && cols.every((c) => c.startsWith('Mecanismo de Teste: ')));
});

test('FlowSpec: todo áudio vai como voz gravada (.ogg) e recusa áudio sem .ogg', () => {
  const spec = expand(filledSpec());
  const man = fakeManifest(spec);
  const { errs, flowspec } = toFlowSpec(spec, man, OPTS);
  assert.deepEqual(errs, []);
  const audios = flowspec.nodes.flatMap((n) => n.items || []).filter((it) => it.type === 'audio');
  assert.ok(audios.length && audios.every((a) => a.url.endsWith('.ogg') && a.gravado === true));
  delete man.midias['A01-A'].url_gravado;
  assert.ok(toFlowSpec(spec, man, OPTS).errs.some((e) => e.includes('A01-A') && e.includes('.ogg')));
});

test('vídeo opcional sai do fluxo sem travar quando não vem', () => {
  const spec = expand(filledSpec());
  const man = fakeManifest(spec);
  delete man.midias.V01;
  const { errs, flowspec } = toFlowSpec(spec, man, OPTS);
  assert.deepEqual(errs, []);
  assert.ok(!flowspec.nodes.flatMap((n) => n.items || []).some((i) => i.type === 'image' || i.type === 'video'));
  assert.ok(flowspec.notes.some((n) => n.includes('V01')));
});

test('ebooks: principal + 2 bônus no E4 antes do Pix, 2 bônus de presente no E8, sem imagem, até 20 páginas', () => {
  const spec = expand(filledSpec());
  const docs = (ref) => spec.nodes.find((n) => n.ref === ref).items.filter((i) => i.type === 'document').map((i) => i.midia_id);
  assert.deepEqual(docs('e4_entrega_a'), ['D01', 'D02', 'D03']);
  assert.deepEqual(docs('e8_bonus'), ['D04', 'D05']);
  assert.ok(!spec.nodes.flatMap((n) => n.items || []).some((i) => i.type === 'image'), 'sobrou imagem no fluxo');
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const pdf = flowspec.nodes.find((n) => n.ref === 'e4_entrega_a').items.find((i) => i.type === 'document');
  assert.ok(!/{/.test(pdf.filename), 'filename com {CAMPO} vazou para o fluxo');
  assert.equal(MAX_PAGINAS, 20);
  assert.ok(excedePaginas(21) && !excedePaginas(20));
});

test('nomes no MacawChat: funil = produto, fluxo "{Produto} - Front", tags Front/Upsell {Produto}', () => {
  const spec = expand(filledSpec());
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), { ...OPTS, funil: undefined });
  assert.deepEqual(errs, []);
  assert.equal(flowspec.name, 'Mecanismo de Teste - Front');
  assert.equal(flowspec.nodes.find((n) => n.ref === 'gatilho').etapa_de_entrada, 'Mecanismo de Teste: Novos');
  assert.ok(flowspec.nodes.flatMap((n) => n.actions || []).some((a) => a.tag === 'Front Mecanismo de Teste'));
  assert.ok(toFlowSpec(spec, fakeManifest(spec), { ...OPTS, funil: 'Outro Nome' }).errs.some((e) => e.includes('nome do produto')));
  const errado = JSON.parse(JSON.stringify(spec));
  errado.nodes.find((n) => n.ref === 'acoes_cliente').actions[1].tag_name = 'Comprou Mecanismo de Teste';
  errado.nodes.find((n) => n.ref === 'acoes_cliente').actions[1].tag_name = 'front mecanismo';
  assert.ok(toFlowSpec(errado, fakeManifest(errado), OPTS).errs.some((e) => e.includes('Front Mecanismo de Teste')));
});

test('cobrança: F1 a F7 de 30 em 30 min, F8 a F16 de 2 em 2 h com horário comercial, último no F16, dentro de 24 h', () => {
  const spec = expand(filledSpec());
  const by = new Map(spec.nodes.map((n) => [n.ref, n]));
  const toques = spec.nodes.filter((n) => /^cobranca_f\d+/.test(n.ref));
  assert.equal(toques.length, 16);
  assert.ok(by.has('cobranca_f16_ultimo') && !by.has('cobranca_f7_ultimo'));
  // tempo do Pix até o último toque: 30 min de espera do Pix + 6 esperas de 30 min (F1 a F7) + 9 esperas de 2 h (F8 a F16)
  const min = (r) => { const n = by.get(r); return n.timeout_unit === 'hours' ? n.timeout_amount * 60 : n.timeout_unit === 'days' ? n.timeout_amount * 1440 : n.timeout_amount; };
  const ate16 = ['resposta_f0', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((k) => `resposta_f${k}`)].reduce((s, r) => s + min(r), 0);
  assert.equal(ate16, 21 * 60 + 30);
  assert.ok(ate16 < 24 * 60 - 120, 'o último toque precisa sair com folga antes de fechar a janela de 24 h');
  for (let k = 8; k <= 16; k++) {
    const ref = k === 16 ? 'cobranca_f16_ultimo' : `cobranca_f${k}`;
    assert.ok(spec.edges.some(([a, h, b]) => a === `horario_f${k}` && h === 'open' && b === ref));
    assert.ok(spec.edges.some(([a, h, b]) => a === `horario_f${k}` && h === 'closed' && b === `resposta_f${k}`), 'fora do horário o toque é pulado');
  }
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  assert.deepEqual(errs, []);
  assert.equal(flowspec.nodes.filter((n) => n.kind === 'business_hours').length, 9);
});

test('teste A/B: cada ramo aplica a tag AB {Produto} {V} na entrada, antes do E1', () => {
  const spec = expand(filledSpec());
  for (const v of ['a', 'b', 'c', 'd', 'e']) {
    const n = spec.nodes.find((x) => x.ref === `acoes_versao_${v}`);
    assert.equal(n.actions[0].tag_name, `AB Mecanismo de Teste ${v.toUpperCase()}`);
    assert.ok(spec.edges.some(([a, h, b]) => a === 'sorteio_versao' && h === v && b === `acoes_versao_${v}`));
    assert.ok(spec.edges.some(([a, , b]) => a === `acoes_versao_${v}` && b === `e1_conexao_${v}`));
  }
  const { errs } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  assert.deepEqual(errs, []);
  const errado = JSON.parse(JSON.stringify(spec));
  errado.nodes.find((x) => x.ref === 'acoes_versao_a').actions[0].tag_name = 'AB Outro Produto A';
  assert.ok(toFlowSpec(errado, fakeManifest(errado), OPTS).errs.some((e) => e.includes('teste A/B')));
});

test('janela de 24 h: nenhuma mensagem do mapa padrão sai depois de 23h30 da última mensagem do lead (regra 40)', () => {
  const spec = expand(filledSpec());
  assert.deepEqual(janela24h(spec), []);
  // toque de dia seguinte (1 dia depois do lembrete) quebra a janela e o build recusa
  const errado = JSON.parse(JSON.stringify(spec));
  const w = errado.nodes.find((n) => n.ref === 'resposta_lembrete_e1_a'); w.timeout_amount = 1; w.timeout_unit = 'days';
  assert.deepEqual(janela24h(errado).map((f) => f.ref), ['toque_e1_a']);
  assert.ok(toFlowSpec(errado, fakeManifest(errado), OPTS).errs.some((e) => e.includes('toque_e1_a') && e.includes('regra 40')));
  // a resposta do lead zera o relógio: a cobrança inteira cabe depois da resposta ao E3
  const ultimo = janela24h(spec, 21 * 60 + 29).map((f) => f.ref);
  assert.ok(ultimo.includes('cobranca_f16_ultimo'), 'o F16 sai em +21h30 do Pix');
});

test('auditor: chave de celular no balão bate com a instrução do leitor, mesmo com CNPJ junto; chave diferente é pega', () => {
  const mk = (instr, chave) => {
    const spec = expand(filledSpec());
    for (const n of spec.nodes) { if (n.kind === 'media_analyzer') n.instrucao = instr; for (const it of n.items || []) if (it.text === '12345678000195') it.text = chave; }
    return audit(indexFlow(build(spec))).findings.filter((f) => f.checagem === 'Pix · balão diverge do analisador');
  };
  const instr = 'positivo se o valor é acima de R$ 9,00 e a chave corresponde a (11) 98765-4321 (11987654321) ou a EMPRESA, ou o CNPJ 11.222.333/0001-81.';
  assert.deepEqual(mk(instr, '11987654321'), [], 'a chave de celular está na instrução');
  assert.equal(mk(instr, '11999990000').length, 1, 'chave que não está na instrução é ALTO');
});

test('regra 42: chave de celular sem +55 é ALTO; com +55 passa; CPF válido não é confundido com celular', () => {
  const mk = (chave) => {
    const spec = expand(filledSpec());
    for (const n of spec.nodes) { if (n.kind === 'media_analyzer') n.instrucao = 'positivo se acima de R$ 9,00 e chave (11) 98765-4321 (11987654321) ou CPF 529.982.247-25.'; for (const it of n.items || []) if (it.text === '12345678000195') it.text = chave; }
    return audit(indexFlow(build(spec))).findings.filter((f) => f.checagem === 'Pix · celular sem +55').length;
  };
  assert.ok(mk('11987654321') > 0, 'celular sem +55 reprova');
  assert.equal(mk('+5511987654321'), 0, 'celular com +55 passa');
  assert.equal(mk('52998224725'), 0, 'CPF válido não é celular');
});

test('ebook: sumário clicável aponta para a âncora de cada capítulo', async () => {
  const { marked } = await import('marked');
  const md = ['# T', '', '## Um', '', 'texto', '', '## Dois', '', 'texto'].join('\n');
  const html = renderHtml({ marked, md, ebook: { titulo: 'T' }, tokens: {}, extraCss: '', capaUrl: '', autor: '', baseUrl: 'file:///x/' });
  assert.ok(html.includes('<a href="#cap-1">Um</a>') && html.includes('<a href="#cap-2">Dois</a>'));
  assert.ok(html.includes('id="cap-1"') && html.includes('id="cap-2"'));
});

test('FlowSpec recusa balão acima de 1000 bytes', () => {
  const spec = expand(filledSpec());
  spec.nodes.find((n) => n.ref === 'e1_conexao_a').items[0].text = 'ã'.repeat(600);
  const { errs } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  assert.ok(errs.some((e) => e.includes('bytes')));
});

test('extrator separa fala final de roteiro em estrutura e lê PDFs e imagens', () => {
  const md = [
    '🎙️ **A01 · Quem eu sou** (cerca de 40 s) · Direção · calma',
    '> Oi, eu sou a pessoa que fala.',
    '',
    '🎙️ **A02 · O pedido** (cerca de 20 s) · Direção · leve',
    '> **Estrutura:** quem fala → pedido',
    '> Exemplo · "posso te mandar?"',
    '📄 **PDF 1 · O Guia do Método**',
    '📄 **PDF 2 · Calendário** [se mantido]',
    '| 🖼️ autoridade | I01 | E3 | Foto do especialista | parceiro | a pedir |',
  ].join('\n');
  const p = parseWorkflow(md);
  assert.equal(p.audios[0].final, true);
  assert.equal(p.audios[0].texto, 'Oi, eu sou a pessoa que fala.');
  assert.equal(p.audios[0].segundos, 40);
  assert.equal(p.audios[1].final, false);
  assert.deepEqual(p.ebooks.map((e) => [e.id, e.opcional]), [['D01', false], ['D02', true]]);
  const prod = merge({}, p, 'teste');
  assert.equal(prod.imagens[0].uso, 'autoridade');
  assert.equal(prod.imagens[0].gerar, false);
  // o que o media-producer já revisou não é sobrescrito
  prod.audios[1] = { ...prod.audios[1], texto: 'Fala revisada.', final: true };
  assert.equal(merge(prod, p, 'teste').audios[1].texto, 'Fala revisada.');
});

test('áudio só gera com texto final, estimativa conta caracteres, hash muda com a voz', () => {
  const prod = { audios: [{ id: 'A01', texto: 'abc', final: true }, { id: 'A02', texto: '', final: false }] };
  assert.deepEqual(estimate(prod), { total: 2, prontos: 1, pendentes: ['A02'], chars: 3 });
  assert.notEqual(jobHash(prod.audios[0], 'v1', {}), jobHash(prod.audios[0], 'v2', {}));
});

test('voz pelo gênero do narrador, eleven_v4 por padrão, ajustes do workflow por cima', () => {
  assert.equal(resolveVoz({ genero: 'feminino' }).voice_id, 'XrusvFAz43qAW76BcgeX');
  assert.equal(resolveVoz({ genero: 'masculino' }).voice_id, 'TTyZrDYo6LQowrH8mixJ');
  assert.equal(resolveVoz({ genero: 'masculino', voice_id: 'outra' }).voice_id, 'outra');
  const v = resolveVoz({ genero: 'feminino', speed: 1.1 });
  assert.deepEqual([v.model_id, v.language_code, v.speed, v.stability], ['eleven_v4', 'pt', 1.1, 0.5]);
  const b = ttsBody('fala', v, { anterior: 'antes', seguinte: 'depois' });
  assert.deepEqual([b.model_id, b.language_code, b.previous_text, b.next_text], ['eleven_v4', 'pt', 'antes', 'depois']);
  assert.ok(!('clone_strength' in b.voice_settings), 'clone_strength só vai quando definido');
  assert.equal(ttsBody('fala', { ...v, clone_strength: 0.8 }).voice_settings.clone_strength, 0.8);
});

test('texto do áudio no padrão do v4: recusa <break>, variável, roteiro e valor em algarismo', () => {
  assert.deepEqual(problemasDoTexto('[softly] Deixa eu te contar... é o JEITO. Dezenove e noventa.'), []);
  for (const ruim of ['Oi <break time="1s"/> tudo', 'Oi {{primeiro_nome}}', '**Estrutura:** quem fala', 'custa R$ 19,90']) {
    assert.ok(problemasDoTexto(ruim).length, ruim);
  }
});

test('resultado A/B: conversão e receita por lead por versão, vencedora, funil e toque da compra', () => {
  const ids = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`);
  const c = {
    produto: 'Produto X', publico: 'teste', periodo_dias: 7,
    ramos: {
      A: { preco: '9,90', angulo: 'cena da dor', combo: 'Wrath + Love', contatos: ids('a', 100) },
      B: { preco: '19,90', angulo: 'já tentou', combo: 'Greed + Curiosity', contatos: ids('b', 100) },
      C: { preco: '49,90', angulo: 'medo', combo: 'Love + Safety', contatos: ids('c', 10) },
    },
    compradores: [...ids('a', 20), ...ids('b', 15), ...ids('c', 5)],
    colunas: { Novos: 50, Oferta: 60, Entrega: 40, 'Não pagou': 20, Front: 40 },
    compras_minutos_apos_pix: [10, 35, 40, 70, 400, 400],
  };
  const r = analisar(c);
  const A = r.ramos.find((x) => x.v === 'A'); const B = r.ramos.find((x) => x.v === 'B');
  assert.equal(A.conv, 0.2); assert.equal(B.conv, 0.15);
  assert.equal(r.vencedor.v, 'B', 'B rende mais por lead (15% × 19,90 > 20% × 9,90)');
  assert.equal(r.maisConverte.v, 'A');
  assert.ok(r.ramos.find((x) => x.v === 'C').amostra_pequena, 'C tem só 10 leads');
  assert.equal(toqueDaCompra(10), 'E5 (antes da cobrança)'); assert.equal(toqueDaCompra(35), 'F1'); assert.equal(toqueDaCompra(400), 'F8');
  assert.equal(r.toqueTop[0], 'F1');
  assert.ok(relatorio(c, r).includes('**Vencedora (receita por lead):** versão B'));
  assert.ok(linhaAprendizado(c, r, '2026-11-14').startsWith('| 2026-11-14 | Produto X |'));
});

test('revisão dos áudios: normaliza número e tags, aponta palavra trocada e trecho que sumiu', () => {
  assert.equal(porExtenso(19), 'dezenove'); assert.equal(porExtenso(49), 'quarenta e nove'); assert.equal(porExtenso(1500), 'mil e quinhentos');
  assert.deepEqual(normalizar('[softly] Custa R$ 19,90... só HOJE!'), ['custa', 'dezenove', 'e', 'noventa', 'so', 'hoje']);
  assert.equal(comparar('[whispers] é dezenove e noventa, só hoje', 'É 19,90, só hoje.').taxa, 0);
  const c = comparar('o segredo do chá de alho antes de dormir', 'o segredo do chá de olho antes');
  assert.ok(c.difs.some((d) => d.tipo === 'trocada' && d.esperado === 'alho' && d.ouvido === 'olho'));
  assert.ok(c.difs.some((d) => d.tipo === 'faltou' && d.esperado === 'dormir'));
  assert.ok(c.taxa > 0.08);
});

test('revisão dos áudios: telefone ditado dígito a dígito bate com a transcrição em algarismos', () => {
  const falado = 'A chave é o meu celular, com o mais cinquenta e cinco na frente... vinte e um, nove oito sete seis cinco, quatro três dois um.';
  const ouvido = 'A chave é o meu celular, com +55 na frente: [21] 98765-4321.';
  assert.ok(comparar(falado, ouvido).taxa <= 0.08, JSON.stringify(comparar(falado, ouvido).difs));
});

test('dicionário de pronúncia troca a palavra inteira pelo IPA e muda o hash', () => {
  const mapa = { Ora: '/ˈɔɾɐ/' };
  assert.equal(aplicarPronuncia('A Ora-pro-nóbis e a hora certa. Ora!', mapa), 'A /ˈɔɾɐ/-pro-nóbis e a hora certa. /ˈɔɾɐ/!');
  const a = { texto: 'Ora' };
  assert.notEqual(jobHash(a, 'v', {}), jobHash({ texto: aplicarPronuncia('Ora', mapa) }, 'v', {}));
});

test('imagem de autoridade ou prova nunca é gerada por IA', () => {
  const { jobs, recusadas, sem_prompt } = imageJobs({ imagens: [
    { id: 'I01', uso: 'autoridade', gerar: true, prompt: 'foto do médico' },
    { id: 'C-D01', uso: 'capa', gerar: true, prompt: 'capa' },
    { id: 'X01', uso: 'ilustracao', gerar: true, prompt: '' },
  ] });
  assert.deepEqual(jobs.map((j) => j.id), ['C-D01']);
  assert.deepEqual(recusadas, ['I01']);
  assert.deepEqual(sem_prompt, ['X01']);
});

test('nomes e caminhos de ebook e storage', () => {
  assert.equal(pdfName('O Guia Prático: Ação em 7 Dias!'), 'O-Guia-Pratico-Acao-em-7-Dias.pdf');
  assert.match(tokensToCss({ cores: { primaria: '#123456' } }), /--cor-primaria: #123456;/);
  const p = storagePath('meu-slug', { tipo: 'document', arquivo: 'O-Guia.pdf' }, 'abcdef1234567890');
  assert.equal(p, 'workflow-zap/meu-slug/ebooks/abcdef12/O-Guia.pdf');
  assert.equal(publicUrl('https://x.supabase.co/', p), `https://x.supabase.co/storage/v1/object/public/meta-cdn/${p}`);
});

test('gatilho: palavras-chave extras viram gatilhos dm com o mesmo destino, no build e no fluxo de entrada', () => {
  const spec = expand(filledSpec());
  spec.gatilho.keywords_extra = ['Hola, quiero conocer la Biblioteca', '  '];
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const gat = flowspec.nodes.find((n) => n.ref === 'gatilho');
  const dm = gat.triggers.filter((t) => t.type === 'dm');
  assert.deepEqual(dm.map((t) => t.keyword), [spec.gatilho.keyword, 'Hola, quiero conocer la Biblioteca']);
  const destino = (out) => flowspec.edges.filter((e) => e.from === 'gatilho' && e.out === out).map((e) => e.to);
  assert.deepEqual(destino('palavra_2'), destino('palavra'));
  const entrada = dividir(flowspec).partes[0];
  const t = entrada.nodes.find((n) => n.kind === 'trigger');
  assert.deepEqual(t.triggers.map((x) => x.key), ['palavra', 'palavra_2']);
  assert.equal(entrada.edges.filter((e) => e.from === 'gatilho').length, 2);
  const sem = toFlowSpec(expand(filledSpec()), fakeManifest(spec), OPTS).flowspec;
  assert.equal(sem.nodes.find((n) => n.ref === 'gatilho').triggers.filter((x) => x.type === 'dm').length, 1);
});

test('divisor: a boas-vindas de cada versão sai no Front, antes da tag, e some do ângulo (regra 54)', () => {
  const spec = expand(filledSpec());
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const versoes = flowspec.nodes.find((n) => n.ref === 'sorteio_versao').branches.map((b) => b.key);
  const { partes } = dividir(flowspec);
  const front = partes.find((p) => / - Front$/.test(p.name));
  for (const v of versoes) {
    const e1 = flowspec.nodes.find((n) => n.ref === `e1_conexao_${v}`);
    const bv = front.nodes.find((n) => n.ref === `boas_vindas_${v}`);
    assert.ok(bv, `boas_vindas_${v} no Front`);
    assert.equal(bv.items.length, 1);
    assert.equal(bv.items[0].text, e1.items[0].text);
    assert.ok(bv.items[0].digitando_segundos <= 2);
    const doSorteio = front.edges.filter((e) => e.from === 'sorteio_versao').map((e) => e.to);
    assert.ok(doSorteio.includes(`boas_vindas_${v}`), 'o sorteio vai direto para a boas-vindas');
    assert.ok(front.edges.some((e) => e.from === `boas_vindas_${v}` && e.to === `acoes_versao_${v}`), 'a tag vem depois');
    const angulo = partes.find((p) => p.nodes.some((n) => n.ref === `e1_conexao_${v}`));
    const e1Angulo = angulo.nodes.find((n) => n.ref === `e1_conexao_${v}`);
    assert.equal(e1Angulo.items.length, e1.items.length - 1, 'o ângulo não repete a boas-vindas');
  }
  assert.equal(flowspec.nodes.find((n) => n.ref === `e1_conexao_${versoes[0]}`).items[0].text,
    toFlowSpec(expand(filledSpec()), fakeManifest(spec), OPTS).flowspec.nodes.find((n) => n.ref === `e1_conexao_${versoes[0]}`).items[0].text,
    'dividir não altera o spec recebido');
});

test('divisor: o mapa padrão vira fluxos de até 60 blocos, sem laço, sem ligação solta e sem perder bloco', () => {
  const spec = expand(filledSpec());
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const { partes } = dividir(flowspec);
  assert.ok(partes.length >= 5);
  for (const p of partes) {
    assert.ok(p.nodes.length <= 60, `${p.name}: ${p.nodes.length}`);
    assert.equal(p.nodes.filter((n) => n.kind === 'trigger').length, 1, p.name);
    const refs = new Set(p.nodes.map((n) => n.ref));
    assert.ok(p.edges.every((e) => refs.has(e.from) && refs.has(e.to)), p.name);
    const k = p.edges.map((e) => `${e.from}|${e.out ?? ''}|${e.to}`);
    assert.equal(k.length, new Set(k).size, `${p.name}: ligação duplicada`);
  }
  const nivel = (re) => partes.filter((p) => re.test(p.name)).map((p) => p.name.slice(0, 2));
  const nCob = partes.filter((p) => / · Cobrança \d+$/.test(p.name)).length;
  assert.ok(nCob >= 1, 'a cobrança existe');
  assert.deepEqual(nivel(/ - Front$/), ['00']);
  assert.deepEqual(nivel(/ · Cobrança \d+$/), Array.from({ length: nCob }, (_, i) => String(i + 3).padStart(2, '0')), 'uma cobrança por nível, a partir do 03');
  assert.deepEqual(nivel(/ · Comprovante$/), [String(nCob + 3).padStart(2, '0')]);
  assert.deepEqual(nivel(/ · Pós-venda$/), [String(nCob + 4).padStart(2, '0')]);
  // Fatorial: 5 ângulos no 01, 5 preços no 02, e cada ângulo sorteia os 5 preços.
  const angulos = partes.filter((p) => / · Ângulo [A-E]$/.test(p.name));
  const precos = partes.filter((p) => / · Preço R\$ \d+,\d{2}$/.test(p.name));
  assert.equal(angulos.length, 5); assert.equal(precos.length, 5);
  assert.ok(angulos.every((p) => p.name.startsWith('01 · ')) && precos.every((p) => p.name.startsWith('02 · ')));
  const tagsDePreco = new Set(precos.map((p) => p.nodes[0].triggers[0].tag));
  for (const a of angulos) {
    assert.ok(!a.nodes.some((n) => /^e3_oferta_/.test(n.ref)), `${a.name}: a oferta é do fluxo de preço`);
    const aplica = new Set(a.nodes.filter((n) => /^acoes_preco_/.test(n.ref)).map((n) => n.actions[0].tag));
    assert.deepEqual([...aplica].sort(), [...tagsDePreco].sort(), `${a.name}: sorteia os 5 preços`);
  }
  const preco = precos[0];
  const v = preco.nodes.find((n) => /^e5_pix_/.test(n.ref)).ref.slice(-1);
  assert.ok(preco.edges.some((e) => e.from === `e5_pix_${v}` && e.to === `acoes_entrega_${v}`), 'Entrega depois do Pix');
  assert.ok(!preco.nodes.some((n) => /^e1_/.test(n.ref)), 'o E1 é do fluxo de ângulo');
  assert.ok(partes.some((p) => p.nodes[0].triggers[0].type === 'etapa'), 'cobrança começa pela etapa Entrega');
});

test('cliente MCP: lê resposta em SSE e nunca publica nem confirma', () => {
  const sse = ['event: message', 'data: {"jsonrpc":"2.0","id":2,"result":{"ok":true}}', ''].join(String.fromCharCode(10));
  assert.deepEqual(lerResposta(sse, 2).result, { ok: true });
  assert.equal(lerResposta('{"jsonrpc":"2.0","id":1,"result":{}}', 1).id, 1);
  for (const f of ['publicar_fluxo', 'publicar_agente', 'confirmar_acao']) assert.ok(BLOQUEADAS.has(f));
});

test('resultado fatorial: cruza ângulo e preço em 25 células e escolhe por receita por lead', () => {
  const ids = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`);
  const A = ['A', 'B']; const P = ['9,90', '49,90'];
  const angulos = {}; const precos = {}; const compradores = [];
  for (const a of A) for (const p of P) {
    const cel = ids(`${a}-${p}-`, 40);
    (angulos[a] ||= { angulo: `ângulo ${a}`, contatos: [] }).contatos.push(...cel);
    (precos[p] ||= { contatos: [] }).contatos.push(...cel);
    const n = a === 'B' && p === '49,90' ? 8 : 4; compradores.push(...cel.slice(0, n));
  }
  const f = analisarFatorial({ angulos, precos, compradores });
  assert.equal(f.celulas.length, 4);
  assert.equal(f.melhorCelula.angulo, 'B'); assert.equal(f.melhorCelula.preco, '49,90');
  assert.equal(f.melhorAngulo.angulo, 'B'); assert.equal(f.melhorPreco.preco, '49,90');
  const cel = f.celulas.find((x) => x.angulo === 'A' && x.preco === '9,90');
  assert.equal(cel.entraram, 40); assert.equal(cel.compraram, 4);
  assert.ok(relatorioFatorial(f).includes('As 25 combinações'));
});

// ── Upsell 1 e 2 (regras 45 a 47) ───────────────────────────────────────────
const templateUpsell = JSON.parse(readFileSync(join(squad, 'templates', 'flow-spec-upsell-tmpl.json'), 'utf8'));

function filledUpsell(nivel = 1) {
  const spec = JSON.parse(JSON.stringify(templateUpsell).replaceAll('{NOME_DO_MECANISMO}', 'Mecanismo de Teste'));
  spec.nivel = nivel;
  if (nivel === 2) spec.gatilho.tag = 'Upsell 1 Mecanismo de Teste';
  spec.aprovacao = { aprovado: true, por: 'teste', em: '2026-11-15', versao_workflow: 'v1' };
  for (const v of spec.variantes) { v.produto = `Produto ${v.label}`; v.beneficio = `resultado forte ${v.label}`; }
  for (const n of spec.nodes) {
    if (n.kind === 'media_analyzer') n.instrucao = 'positivo só se o valor pago é igual ou maior que R$ 19,00 e o recebedor é +5521999999999 ou EMPRESA TESTE LTDA.';
    for (const it of n.items || []) {
      if (it.type !== 'text') continue;
      if (it.text === '{CHAVE_SO_NUMEROS}') it.text = '+5521999999999';
      else if (it.text.startsWith('A chave Pix')) it.text = it.text.replace('{CHAVE_FORMATADA}', '+55 (21) 99999-9999').replace('{NOME_NO_BANCO}', 'EMPRESA TESTE LTDA');
      else if (it.text.includes('{VALOR}')) it.text = 'Valor R$ {VALOR} para EMPRESA TESTE LTDA.';
      else if (it.text.includes('{PRODUTO}')) it.text = 'O {PRODUTO} te dá {BENEFICIO}. Você paga e recebe na hora.';
      else it.text = 'Mensagem neutra do bloco.';
    }
  }
  return spec;
}
const OPTS_UPSELL = { pixel: 'Pixel X', rastreio: 'Análise de mídia: 05 · Mecanismo de Teste - Front · Comprovante', conta: 'Narrador X', contas: ['Narrador X', 'Outra Conta'] };

test('upsell: mapa padrão monta, paga primeiro, cabe nas 24 h e sai com nomes do nível', () => {
  const spec = expand(filledUpsell(1));
  assert.deepEqual(validateSpec(spec), []);
  assert.deepEqual(janela24h(spec), [], 'cobrança dentro da janela de 24 h');
  assert.deepEqual(documentoAntesDoPagamento(spec), [], 'nenhum documento antes do leitor positivo');
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS_UPSELL);
  assert.deepEqual(errs, []);
  assert.equal(flowspec.name, 'Mecanismo de Teste - Upsell 1');
  const gat = flowspec.nodes[0];
  assert.equal(gat.triggers[0].type, 'tag'); assert.equal(gat.triggers[0].tag, 'Front Mecanismo de Teste');
  assert.deepEqual(gat.triggers[1].filtro.etapas, ['Mecanismo de Teste: Oferta Upsell 1']);
  // Cada oferta sorteia os mesmos 5 preços.
  const precosPorOferta = ['a', 'b', 'c', 'd', 'e'].map((v) => flowspec.nodes.filter((n) => n.ref.startsWith('acoes_preco_') && n.ref.endsWith(`_${v}`)).map((n) => n.actions[0].tag).sort());
  assert.equal(precosPorOferta[0].length, 5);
  for (const p of precosPorOferta) assert.deepEqual(p, precosPorOferta[0]);
  assert.ok(precosPorOferta[0].every((t) => /^Preço U1 Mecanismo de Teste \d+,\d{2}$/.test(t)));
  // U2: gatilho na compra do U1 e tags do nível 2.
  const s2 = expand(filledUpsell(2));
  const r2 = toFlowSpec(s2, fakeManifest(s2), OPTS_UPSELL);
  assert.deepEqual(r2.errs, []);
  assert.ok(r2.flowspec.nodes.some((n) => (n.actions || []).some((a) => a.tag === 'Upsell 2 Mecanismo de Teste')));
});

test('upsell: documento antes do comprovante é recusado', () => {
  const spec = expand(filledUpsell(1));
  spec.nodes.find((n) => n.ref === 'u3_oferta_a').items.push({ type: 'document', midia_id: 'D01-A' });
  assert.ok(documentoAntesDoPagamento(spec).includes('u3_oferta_a'));
  assert.ok(toFlowSpec(spec, fakeManifest(spec), OPTS_UPSELL).errs.some((e) => e.includes('regra 46')));
  assert.ok(auditUpsell(spec).findings.some((f) => f.sev === 'ALTO' && f.ref === 'u3_oferta_a'));
});

test('upsell: auditor pega preço falado no áudio e valor fora do Pix', () => {
  const spec = expand(filledUpsell(1));
  spec.nodes.find((n) => n.ref === 'cobranca_r2_b').items[0].text = 'Só R$ 47,00, aproveita.';
  const producao = { audios: [{ id: 'A04-A', final: true, texto: 'É só quarenta e sete reais, querida.' }, { id: 'A02-A', final: true, texto: 'Você merece dormir em paz.' }] };
  const tipos = auditUpsell(spec, { producao }).findings.map((f) => `${f.checagem}|${f.ref}`);
  assert.ok(tipos.includes('Upsell · preço falado no áudio|A04-A'));
  assert.ok(!tipos.some((t) => t.endsWith('|A02-A')));
  assert.ok(tipos.includes('Upsell · valor fora do Pix|cobranca_r2_b'));
});

test('upsell: divisor continua a numeração do funil anterior (entrada, 5 ofertas, comprovante, entrega), até 60 blocos', () => {
  const spec = expand(filledUpsell(1));
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS_UPSELL);
  assert.throws(() => dividir(flowspec), /continuar a numeração/);
  // Front termina no 06 → Upsell 1 vai de 07 a 10, e o Upsell 2 continua do 11.
  const inicio = proximoNivel({ ordem: [{ nivel: 0 }, { nivel: 1 }, { nivel: 6 }] });
  assert.equal(inicio, 7);
  const { partes, tagsTecnicas } = dividir(flowspec, { inicio });
  assert.equal(partes.length, 8);
  assert.deepEqual(partes.map((p) => p.name.slice(0, 2)), ['07', '08', '08', '08', '08', '08', '09', '10']);
  assert.equal(proximoNivel({ ordem: partes.map((p) => ({ nivel: p.nivel })) }), 11);
  assert.ok(partes.every((p) => p.nodes.length <= 60));
  for (const p of partes) {
    const refs = new Set(p.nodes.map((n) => n.ref));
    assert.ok(p.edges.every((e) => refs.has(e.from) && refs.has(e.to)), p.name);
  }
  const oferta = partes.find((p) => / · Oferta A$/.test(p.name));
  assert.ok(!oferta.nodes.some((n) => (n.items || []).some((it) => it.type === 'document')), 'a oferta não entrega nada');
  assert.equal(oferta.nodes.filter((n) => n.kind === 'random').length, 1, 'o sorteio do preço fica na oferta');
  const entrega = partes.find((p) => / · Entrega$/.test(p.name));
  assert.equal(entrega.nodes[0].triggers[0].tag, 'Upsell 1 Mecanismo de Teste');
  assert.equal(entrega.nodes.filter((n) => n.kind === 'condition').length, 5);
  assert.ok(tagsTecnicas.includes('Preço U1 Mecanismo de Teste 97,00'));
});

test('front com upsell: o pós-venda perde o retorno de 20 h e o resto fica igual', () => {
  const spec = expand(filledSpec());
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  const sem = dividir(flowspec).partes;
  const com = dividir(flowspec, { comUpsell: true }).partes;
  const pos = (ps) => ps.find((p) => / · Pós-venda$/.test(p.name));
  assert.ok(pos(sem).nodes.some((n) => n.ref === 'e8_retorno'));
  assert.ok(!pos(com).nodes.some((n) => n.ref === 'e8_retorno' || n.ref === 'resposta_retorno'));
  assert.ok(pos(com).edges.some((e) => e.from === 'e8_como_usar' && e.to === 'fim'));
  assert.equal(com.length, sem.length);
});

test('escada: aceita 5 + 5 produtos novos e recusa nome ou promessa repetidos', () => {
  const prod = (nivel, id, nome, promessa) => ({ id, nome, beneficio: `benefício de ${nome}`, promessa, complementa: 'complementa o front' });
  const boa = {
    front: { nome: 'Ritual Base', promessa: 'dormir a noite inteira sem acordar de madrugada' },
    u1: [prod(1, 'a', 'Chá da Meia-Noite', 'pegar no sono em menos de vinte minutos'),
      prod(1, 'b', 'Quarto Escuro', 'acordar descansado mesmo em noite de calor'),
      prod(1, 'c', 'Respiração 4-7-8', 'acalmar a cabeça antes de deitar'),
      prod(1, 'd', 'Diário do Sono', 'descobrir o que atrapalha as suas noites'),
      prod(1, 'e', 'Cardápio da Noite', 'jantar leve que não pesa no estômago')],
    u2: [prod(2, 'a', 'Sono do Casal', 'parar de acordar com o ronco de quem dorme ao lado'),
      prod(2, 'b', 'Sono dos Netos', 'criança dormindo cedo nos dias de visita'),
      prod(2, 'c', 'Manhã com Energia', 'levantar disposto sem precisar de café'),
      prod(2, 'd', 'Rotina de Viagem', 'dormir bem fora de casa'),
      prod(2, 'e', 'Áudios para Dormir', 'uma voz calma pronta para cada noite')],
  };
  assert.deepEqual(checarEscada(boa).erros, []);
  const nomeRepetido = JSON.parse(JSON.stringify(boa)); nomeRepetido.u2[0].nome = 'Chá da meia-noite';
  assert.ok(checarEscada(nomeRepetido).erros.some((e) => e.startsWith('Produto repetido')));
  const promessaRepetida = JSON.parse(JSON.stringify(boa)); promessaRepetida.u2[1].promessa = 'dormir a noite inteira sem acordar de madrugada sempre';
  assert.ok(checarEscada(promessaRepetida).erros.some((e) => e.startsWith('Promessa repetida')));
  const curta = JSON.parse(JSON.stringify(boa)); curta.u1.pop(); curta.u2[2].beneficio = '';
  const erros = checarEscada(curta).erros;
  assert.ok(erros.some((e) => e.includes('u1: precisa de 5')) && erros.some((e) => e.includes('"beneficio" vazio')));
});

test('expand: o nome do PDF de cada variante ({PDF_NOME}) chega no documento com acento, como o lead vê', () => {
  const spec = { nome: 'X', variantes: [{ id: 'a', label: 'A', peso: 100, pdf_nome: 'Proteção da Noite.pdf' }],
    nodes: [{ ref: 'entrega', kind: 'message', por_variante: true, items: [{ type: 'document', midia_id: 'D01-{V}', filename: '{PDF_NOME}' }] }], edges: [] };
  const it = expand(spec).nodes.find((n) => n.ref === 'entrega_a').items[0];
  assert.equal(it.filename, 'Proteção da Noite.pdf');
  assert.equal(it.midia_id, 'D01-A');
});

test('mensagem para encaminhar: um parágrafo só e sem dizer que o valor é livre (regra 30)', () => {
  const boa = 'Oi! Fiz uma compra pela internet, já recebi e agora só falta eu pagar. O valor é R$ 19,90. A chave Pix é o celular +55 (11) 98765-4321, no nome de EMPRESA EXEMPLO. Depois me manda o comprovante, por favor.';
  assert.deepEqual(problemasEncaminhar(boa), []);
  const NL = String.fromCharCode(10);
  const ruim = ['Oi! Fiz uma compra pela internet.', '', 'Valor R$ 19,90 (ou o valor que sentir)'].join(NL);
  const p = problemasEncaminhar(ruim);
  assert.equal(p.length, 2, JSON.stringify(p));
  assert.deepEqual(problemasEncaminhar('Contribuição sugerida R$ 9,90, ou o valor que sentir no coração'), [], 'o balão do Pix para a própria lead pode');
});

// ── Idioma do workflow (regra 48, 15/11/2026) ───────────────────────────────

test('idioma: sem campo vale pt-BR, código BCP-47 normalizado, inválido recusado', () => {
  assert.deepEqual(resolveIdioma(undefined), { nome: 'Português', pais: 'Brasil', codigo: 'pt-BR', iso: 'pt', regiao: 'BR', portugues: true });
  const es = resolveIdioma({ nome: 'Espanhol', pais: 'México', codigo: 'es_mx' });
  assert.deepEqual([es.codigo, es.iso, es.regiao, es.pais, es.portugues], ['es-MX', 'es', 'MX', 'México', false]);
  assert.ok(semPais('es') && !semPais('es-MX') && !semPais(undefined), 'workflow novo precisa do país');
  assert.equal(resolveIdioma('zh-hans-cn').codigo, 'zh-Hans-CN');
  assert.throws(() => resolveIdioma({ codigo: 'espanhol' }), /inválido/);
  assert.throws(() => resolveIdioma({ codigo: 'es-MX', iso: 'en' }), /não bate/);
  assert.ok(temTraducao('> _pt-BR: oi, tudo bem?_'));
  assert.ok(!temTraducao('Hola, ¿cómo estás?'));
});

test('idioma: language_code e voz seguem o idioma do workflow; explícito vence', () => {
  const vozes = { padrao: { model_id: 'eleven_v4', language_code: 'pt' }, feminino: { voice_id: 'fem-pt' }, por_idioma: { es: { feminino: { voice_id: 'fem-es' } }, 'es-AR': { feminino: { voice_id: 'fem-ar' } } } };
  const pt = resolveVoz({ genero: 'feminino' }, vozes);
  assert.deepEqual([pt.language_code, pt.voice_id, pt.voz_sem_idioma, pt.voz_sem_pais], ['pt', 'fem-pt', false, false]);
  const es = resolveVoz({ genero: 'feminino' }, vozes, { codigo: 'es-MX' });
  assert.deepEqual([es.language_code, es.voice_id, es.voz_origem, es.voz_sem_pais], ['es', 'fem-es', 'idioma', true], 'voz do idioma, mas não do México');
  assert.match(avisoVoz(es, resolveIdioma('es-MX')), /buscar-vozes\.mjs --idioma es-MX/);
  const ar = resolveVoz({ genero: 'feminino' }, vozes, { codigo: 'es-AR' });
  assert.deepEqual([ar.voice_id, ar.voz_origem, ar.voz_sem_pais], ['fem-ar', 'pais', false], 'voz do país vence a do idioma');
  assert.equal(avisoVoz(ar, resolveIdioma('es-AR')), '');
  assert.equal(ttsBody('hola', es).language_code, 'es');
  const en = resolveVoz({ genero: 'feminino' }, vozes, { codigo: 'en-US' });
  assert.deepEqual([en.language_code, en.voice_id, en.voz_sem_idioma], ['en', 'fem-pt', true], 'sem voz do idioma usa a padrão e avisa');
  assert.equal(resolveVoz({ genero: 'feminino' }, vozes, { codigo: 'pt-PT' }).voz_sem_pais, true, 'voz brasileira em Portugal avisa');
  assert.equal(resolveVoz({ genero: 'feminino', language_code: 'pt' }, vozes, { codigo: 'es-MX' }).language_code, 'pt');
  assert.notEqual(jobHash({ texto: 'x' }, 'v', pt), jobHash({ texto: 'x' }, 'v', es), 'trocar o idioma refaz o áudio');
});

test('idioma: áudio recusa valor em algarismo de qualquer moeda e a linha da tradução', () => {
  assert.ok(problemasDoTexto('It is only $19.99 today.').length);
  assert.ok(problemasDoTexto('Solo cuesta 19.90 hoy.').length);
  assert.ok(problemasDoTexto('Hola.\n_pt-BR: Oi._').some((p) => p.includes('tradução')));
  assert.deepEqual(problemasDoTexto('Solo diecinueve con noventa, ¿sabes?'), []);
});

test('idioma: revisão dos áudios fora do português não converte números com palavras em português', () => {
  assert.deepEqual(normalizar('¡Señora, 3 días!', 'es'), ['senora', '3', 'dias']);
  assert.deepEqual(normalizar('Привет, мир', 'ru'), ['привет', 'мир'], 'alfabeto não latino continua comparável');
  assert.equal(comparar('Hola, señora.', 'hola senora', 'es').taxa, 0);
});

test('idioma: extração lê a linha Idioma e deixa a tradução fora da fala', () => {
  const md = [
    '# Workflow de WhatsApp · Teste · v1', '', 'Idioma · Espanhol · país México (es-MX)', '',
    '🎙️ **A01 · Quién soy** (cerca de 30 s) · Direção · calma',
    '> Hola, soy la persona que habla.',
    '> _pt-BR: Oi, eu sou a pessoa que fala._',
  ].join('\n');
  const p = parseWorkflow(md);
  assert.deepEqual(p.idioma, { nome: 'Espanhol', pais: 'México', codigo: 'es-MX', iso: 'es' });
  assert.equal(p.audios[0].texto, 'Hola, soy la persona que habla.');
  assert.equal(merge({}, p, 't').idioma.codigo, 'es-MX');
  assert.equal(merge({}, parseWorkflow('🎙️ **A01 · X** · Direção · y\n> Oi.'), 't').idioma.codigo, 'pt-BR', 'sem a linha, pt-BR');
});

test('idioma: FlowSpec recusa texto fixo do template em português num workflow em espanhol e a tradução em qualquer um', () => {
  assert.ok(trechosFixos().includes('no banco aparece'));
  const es = filledSpec();
  es.idioma = { nome: 'Espanhol (México)', codigo: 'es-MX', iso: 'es' };
  const spec = expand(es);
  const { errs } = toFlowSpec(spec, fakeManifest(spec), OPTS);
  assert.ok(errs.some((e) => e.includes('no banco aparece') && e.includes('es-MX')), errs.join('\n'));
  const pt = expand(filledSpec());
  pt.nodes.find((n) => n.ref === 'e1_conexao_a').items[0].text = 'Oi!\n_pt-BR: Oi!_';
  assert.ok(toFlowSpec(pt, fakeManifest(pt), OPTS).errs.some((e) => e.includes('_pt-BR:')));
  assert.deepEqual(problemasIdioma(expand(filledSpec())), [], 'em pt o template passa');
});

test('idioma: ebook sai com o lang do workflow e o sumário no idioma', async () => {
  const { marked } = await import('marked');
  const md = ['# T', '', '## Uno', '', 'texto', '', '## Dos', '', 'texto'].join('\n');
  const html = renderHtml({ marked, md, ebook: { titulo: 'T' }, tokens: {}, extraCss: '', capaUrl: '', autor: '', baseUrl: 'file:///x/', lang: 'es-MX', sumario: 'Lo que hay aquí' });
  assert.ok(html.includes('<html lang="es-MX">') && html.includes('<h2>Lo que hay aquí</h2>'));
  assert.equal(rotuloSumario({}), 'O que tem aqui');
  assert.equal(rotuloSumario({ idioma: { codigo: 'es-MX' }, rotulos: { sumario: 'Lo que hay aquí' } }), 'Lo que hay aquí');
  assert.throws(() => rotuloSumario({ idioma: { codigo: 'en-US' } }), /rotulos\.sumario/);
});

test('idioma: check-agnostico acha termo com acento e ñ de léxico em outro idioma', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'agn-'));
  mkdirSync(join(tmp, 'lex')); mkdirSync(join(tmp, 'alvo'));
  writeFileSync(join(tmp, 'lex', 'x.json'), JSON.stringify({ slug: 'x', termos: ['Doña Señora'] }));
  writeFileSync(join(tmp, 'alvo', 'a.md'), 'Aqui fala a doña señora do outro nicho.');
  writeFileSync(join(tmp, 'alvo', 'b.md'), 'Aqui fala a doñaseñora junto, sem fronteira.');
  const r = spawnSync(process.execPath, [join(squad, 'scripts', 'check-agnostico.mjs'), join(tmp, 'alvo'), '--lexicos', join(tmp, 'lex')], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout);
  assert.ok(r.stdout.includes('a.md:1') && !r.stdout.includes('b.md'), r.stdout);
});

test('vozes do país: busca pelo locale do país e depois pelo idioma, voz do país primeiro, grava sem mexer no resto', () => {
  const [pais, idioma] = filtrosBusca('es-MX', 'feminino', 'idosa', 10);
  assert.deepEqual([pais.locale, pais.language, pais.gender, pais.age], ['es-MX', 'es', 'female', 'old']);
  assert.ok(!('locale' in idioma) && idioma.language === 'es');
  assert.equal(filtrosBusca('es', 'masculino').length, 1, 'sem país, só o idioma');
  const lista = candidatas([
    { voice_id: 'a', public_owner_id: 'o1', name: 'Uso alto, Espanha', locale: 'es-ES', usage_character_count_1y: 900 },
    { voice_id: 'b', public_owner_id: 'o2', name: 'Do México', locale: 'es-MX', usage_character_count_1y: 10 },
    { voice_id: 'c', public_owner_id: 'o3', name: 'Verificada no México', verified_languages: [{ language: 'es', locale: 'es_MX' }] },
    { voice_id: 'b', public_owner_id: 'o2', name: 'Do México (repetida)', locale: 'es-MX' },
  ], 'es-MX', 10);
  assert.deepEqual(lista.map((v) => [v.voice_id, v.do_pais]), [['b', true], ['c', true], ['a', false]]);
  const md = relatorioVozes(lista, { nome: 'Espanhol', pais: 'México', codigo: 'es-MX' }, 'feminino');
  assert.ok(md.includes('`o2/b`') && md.includes('--idioma es-MX --genero feminino'));
  const vozes = { padrao: { model_id: 'eleven_v4' }, feminino: { voice_id: 'f' }, por_idioma: { 'es-AR': { masculino: { voice_id: 'm' } } } };
  const nova = registrarVoz(vozes, 'es-MX', 'feminino', { voice_id: 'novo' });
  assert.equal(nova.por_idioma['es-MX'].feminino.voice_id, 'novo');
  assert.equal(nova.por_idioma['es-AR'].masculino.voice_id, 'm');
  assert.equal(vozes.por_idioma['es-MX'], undefined, 'não altera o original');
});

test('rastreio (regra 49): integração própria do produto, obrigatória, com o nome dele', () => {
  assert.deepEqual(problemasRastreio('Análise de mídia: 05 · Mecanismo de Teste - Front · Comprovante', 'Mecanismo de Teste'), []);
  assert.deepEqual(problemasRastreio('Analise de midia: mecanismo  de teste', 'Mecanismo de Teste'), [], 'sem acento e caixa');
  assert.ok(problemasRastreio('', 'Mecanismo de Teste')[0].includes('Falta --rastreio'));
  assert.ok(problemasRastreio('Análise de mídia: Outro Produto', 'Mecanismo de Teste')[0].includes('não é deste produto'));
  const spec = expand(filledSpec());
  assert.ok(toFlowSpec(spec, fakeManifest(spec), { ...OPTS, rastreio: '' }).errs.some((e) => e.includes('regra 49')));
  assert.ok(toFlowSpec(spec, fakeManifest(spec), { ...OPTS, rastreio: 'Análise de mídia: Outro Produto' }).errs.some((e) => e.includes('regra 49')));
});

// ── Pagamento fora do Brasil: bloco XPAG (regra 50, 16/11/2026) ─────────────────────────────────
const DADOS_XPAG = [
  { type: 'text', text: 'Tu pago de {{pag_{v}.valor_formatado}} está listo, a nombre de {{pag_{v}.beneficiario}}.', digitando_segundos: 4 },
  { type: 'text', text: '{{pag_{v}.clabe}}', digitando_segundos: 2 },
  { type: 'text', text: '{{pag_{v}.oxxo.referencia}}', digitando_segundos: 2 },
];
function xpagSpec() {
  const base = filledSpec();
  base.variantes = base.variantes.map((v, i) => ({ ...v, preco: String(100 + 25 * i) }));
  return paraXpag(base, { moeda: 'MXN', metodos: ['SPEI', 'OXXO'], conta: '{CONTA_XPAG}', itensDados: DADOS_XPAG });
}
const OPTS_XPAG = { funil: 'Mecanismo de Teste', pixel: 'Pixel X', xpag: 'XPAG México', conta: 'Narrador X', contas: ['Narrador X', 'Outra Conta'] };

test('XPAG: monta o bloco pagamento por versão, Pixel na moeda, sem leitor nem rastreio', () => {
  const spec = expand(xpagSpec());
  assert.deepEqual(validateSpec(spec), []);
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS_XPAG);
  assert.deepEqual(errs, []);
  const pags = flowspec.nodes.filter((n) => n.kind === 'pagamento');
  assert.deepEqual(pags.map((p) => p.valor), ['100', '125', '150', '175', '200']);
  assert.ok(pags.every((p) => p.conta === 'XPAG México' && p.moeda === 'MXN' && p.mensagem === false && p.ao_falhar.saida_de_erro));
  assert.ok(!flowspec.nodes.some((n) => n.kind === 'media_analyzer'), 'sem leitor de comprovante');
  assert.ok(!flowspec.nodes[0].triggers.some((t) => t.type === 'media_message'), 'sem gatilho de mídia');
  const px = flowspec.nodes.filter((n) => n.kind === 'meta_pixel');
  assert.equal(px.length, 5);
  assert.ok(px.every((p) => p.moeda === 'MXN' && /^\{\{pag_[a-e]\.valor_pago\}\}$/.test(p.valor)));
  for (const p of pags) for (const o of ['gerada', 'pago', 'nao_pago', 'erro']) assert.ok(flowspec.edges.some((e) => e.from === p.ref && e.out === o), `${p.ref} ${o}`);
  const dados = flowspec.nodes.find((n) => n.ref === 'e5_dados_c');
  assert.equal(dados.items[1].text, '{{pag_c.clabe}}', 'variável aponta para o bloco da própria versão');
});

test('XPAG: ramo de valor aberto pelo "sobrepor" da variante (só a raia dele muda)', () => {
  const base = xpagSpec();
  base.variantes[0].preco = 'Aberto';
  base.variantes[0].sobrepor = {
    pag: { valor: null, valor_aberto: true },
    e5_dados: { items: [{ type: 'text', text: 'Elige el monto. CLABE {{pag_{v}.clabe}}', digitando_segundos: 3 }] },
  };
  const spec = expand(base);
  assert.deepEqual(validateSpec(spec), []);
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS_XPAG);
  assert.deepEqual(errs, []);
  const pagA = flowspec.nodes.find((n) => n.ref === 'pag_a');
  assert.equal(pagA.valor_aberto, true);
  assert.equal(pagA.valor, undefined);
  assert.equal(flowspec.nodes.find((n) => n.ref === 'pag_b').valor, '125', 'as outras raias não mudam');
  assert.equal(flowspec.nodes.find((n) => n.ref === 'e5_dados_a').items[0].text, 'Elige el monto. CLABE {{pag_a.clabe}}');
  assert.equal(flowspec.nodes.find((n) => n.ref === 'e5_dados_b').items[1].text, '{{pag_b.clabe}}');
  const { partes, tagsTecnicas } = dividir(flowspec);
  assert.ok(partes.some((p) => / · Preço MX\$ Aberto$/.test(p.name)));
  assert.ok(tagsTecnicas.includes('Preço Mecanismo de Teste Aberto'));
  const semValor = expand(xpagSpec());
  delete semValor.nodes.find((n) => n.ref === 'pag_a').valor;
  assert.ok(toFlowSpec(semValor, fakeManifest(semValor), OPTS_XPAG).errs.some((e) => e.includes('sem valor')));
});

test('XPAG: recusa sem conta, Pixel em moeda errada e moeda estrangeira sem bloco pagamento', () => {
  const spec = expand(xpagSpec());
  assert.ok(toFlowSpec(spec, fakeManifest(spec), { ...OPTS_XPAG, xpag: '' }).errs.some((e) => e.includes('--xpag')));
  const errado = expand(xpagSpec());
  errado.nodes.find((n) => n.kind === 'meta_pixel').moeda = 'BRL';
  assert.ok(validateSpec(errado).some((e) => e.includes('regra 50')));
  const semBloco = expand(filledSpec());
  semBloco.moeda = { codigo: 'MXN' };
  assert.ok(toFlowSpec(semBloco, fakeManifest(semBloco), OPTS).errs.some((e) => e.includes('sem bloco pagamento')));
  assert.equal(problemasEncaminhar('¡Hola! Hice una compra por internet.\nSon $100 pesos.').length, 1, 'regra 30 em espanhol');
});

test('XPAG: divisor sem fluxo Comprovante, preço em MX$, pago e não pago saem do fluxo de preço', () => {
  const spec = expand(xpagSpec());
  const { flowspec } = toFlowSpec(spec, fakeManifest(spec), OPTS_XPAG);
  const { partes } = dividir(flowspec);
  for (const p of partes) {
    assert.ok(p.nodes.length <= 60, `${p.name}: ${p.nodes.length}`);
    const refs = new Set(p.nodes.map((n) => n.ref));
    assert.ok(p.edges.every((e) => refs.has(e.from) && refs.has(e.to)), p.name);
  }
  assert.ok(!partes.some((p) => / · Comprovante$/.test(p.name)));
  const precos = partes.filter((p) => / · Preço MX\$ \d+$/.test(p.name));
  assert.equal(precos.length, 5);
  const nCob = partes.filter((p) => / · Cobrança \d+$/.test(p.name)).length;
  assert.equal(partes.find((p) => / · Pós-venda$/.test(p.name)).name.slice(0, 2), String(nCob + 3).padStart(2, '0'));
  const pr = precos[0];
  const v = pr.nodes.find((n) => n.kind === 'pagamento').ref.slice(-1);
  assert.ok(pr.edges.some((e) => e.from === `e5_dados_${v}` && e.to === `acoes_entrega_${v}`), 'Entrega depois dos dados');
  assert.ok(pr.edges.some((e) => e.from === 'uma_vez_compra' && e.out === 'first' && e.to === 'acoes_cliente'));
  assert.ok(pr.edges.some((e) => e.from === `pag_${v}` && e.out === 'nao_pago' && e.to === 'acoes_nao_pagou'));
  assert.ok(pr.edges.some((e) => e.from === 'acoes_nao_pagou'), 'Não pagou fecha no fim');
  const cob = partes.filter((p) => / · Cobrança \d+$/.test(p.name)).flatMap((p) => p.nodes);
  assert.ok(!cob.some((n) => n.kind === 'media_analyzer') && cob.some((n) => n.kind === 'delay'));
});

test('XPAG: auditor lê o preço do bloco e pega Pixel em moeda diferente da cobrança', () => {
  const spec = expand(xpagSpec());
  const r = audit(indexFlow(build(spec)));
  assert.ok(!r.findings.some((f) => /Não achei o preço/.test(f.oque || '')), 'preço vem do bloco pagamento');
  const altos = r.findings.filter((f) => f.sev === 'ALTO').map((f) => f.checagem);
  assert.deepEqual(altos.filter((c) => c !== 'Pagamento sem conta XPAG'), [], altos.join(', '));
  const errado = expand(xpagSpec());
  for (const n of errado.nodes) if (n.kind === 'meta_pixel') n.moeda = 'BRL';
  assert.ok(audit(indexFlow(build(errado))).findings.some((f) => f.checagem === 'Moeda do Pixel diverge'));
});

test('regra 50: resultado A/B na moeda do produto e check-agnostico aceita o mesmo produto de outro país', () => {
  const f = analisarFatorial({ moeda: 'MXN', angulos: { A: { contatos: ['1'] } }, precos: { 100: { contatos: ['1'] } }, compradores: ['1'] });
  assert.ok(relatorioFatorial(f).includes('MX$ 100') && !relatorioFatorial(f).includes('R$'));
  const tmp = mkdtempSync(join(tmpdir(), 'agn-'));
  mkdirSync(join(tmp, 'lex')); mkdirSync(join(tmp, 'alvo'));
  writeFileSync(join(tmp, 'lex', 'br.json'), JSON.stringify({ slug: 'br', termos: ['limão'] }));
  writeFileSync(join(tmp, 'lex', 'mx.json'), JSON.stringify({ slug: 'mx', mesmo_produto: ['br'], termos: ['limón'] }));
  writeFileSync(join(tmp, 'alvo', 'a.md'), '> _pt-BR: o truque do limão_');
  const roda = (atual) => spawnSync(process.execPath, [join(squad, 'scripts', 'check-agnostico.mjs'), join(tmp, 'alvo'), '--atual', atual, '--lexicos', join(tmp, 'lex')], { encoding: 'utf8' });
  assert.equal(roda('mx').status, 0, 'mesmo produto não é outro nicho');
  writeFileSync(join(tmp, 'alvo', 'a.md'), 'el truco del limón');
  assert.equal(roda('br').status, 0, 'vale nos dois sentidos');
  writeFileSync(join(tmp, 'lex', 'outro.json'), JSON.stringify({ slug: 'outro', termos: ['limón'] }));
  assert.equal(roda('br').status, 1, 'outro produto com o mesmo termo continua acusando');
});

test('XPAG no upsell: pague primeiro pelo bloco, preço em MXN sem centavos, sem leitor, cabe nas 24 h e nos 60 blocos', () => {
  const base = filledUpsell(1);
  base.precos = ['150', '200', '250', '300', '400'].map((valor, i) => ({ id: `p${i + 1}`, valor, peso: 20 }));
  const conv = paraXpagUpsell(base, { moeda: 'MXN', conta: 'XPAG Teste', itensDados: [
    { type: 'text', text: 'Tu pago de {{pag_{p}_{v}.valor_formatado}} está listo.', digitando_segundos: 4 },
    { type: 'text', text: '{{pag_{p}_{v}.clabe}}', digitando_segundos: 2 },
  ] });
  const spec = expand(conv);
  assert.deepEqual(validateSpec(spec), []);
  assert.deepEqual(janela24h(spec), []);
  assert.deepEqual(documentoAntesDoPagamento(spec), [], 'nada antes do pago');
  const { errs, flowspec } = toFlowSpec(spec, fakeManifest(spec), { pixel: 'Pixel X', xpag: 'XPAG Teste', conta: 'Narrador X', contas: ['Narrador X'] });
  assert.deepEqual(errs, []);
  const pags = flowspec.nodes.filter((n) => n.kind === 'pagamento');
  assert.equal(pags.length, 25, '5 ofertas × 5 preços');
  assert.deepEqual([...new Set(pags.map((p) => p.valor))].sort(), ['150', '200', '250', '300', '400']);
  assert.equal(flowspec.nodes.find((n) => n.ref === 'u4_dados_p3_c').items.find((i) => i.type === 'text').text, 'Tu pago de {{pag_p3_c.valor_formatado}} está listo.');
  assert.ok(flowspec.nodes.filter((n) => n.kind === 'meta_pixel').every((p) => p.moeda === 'MXN' && /\{\{pag_p\d_[a-e]\.valor_pago\}\}/.test(p.valor)));
  assert.ok(!flowspec.nodes.some((n) => n.kind === 'media_analyzer'));
  assert.ok(!flowspec.nodes.some((n) => /^espera_r4_/.test(n.ref)), 'sem espera solta depois do último toque');
  assert.ok(flowspec.nodes.filter((n) => /^acoes_preco_/.test(n.ref)).every((n) => /^Preço U1 Mecanismo de Teste \d+$/.test(n.actions[0].tag)));
  assert.ok(flowspec.nodes.find((n) => n.ref === 'sorteio_preco_a').branches.every((b) => b.label.startsWith('MX$ ')));
  const { partes } = dividir(flowspec, { inicio: 5 });
  assert.ok(!partes.some((p) => / · Comprovante$/.test(p.name)));
  for (const p of partes) {
    assert.ok(p.nodes.length <= 60, `${p.name}: ${p.nodes.length}`);
    const refs = new Set(p.nodes.map((n) => n.ref));
    assert.ok(p.edges.every((e) => refs.has(e.from) && refs.has(e.to)), p.name);
  }
  assert.deepEqual([...new Set(partes.map((p) => p.name.slice(0, 2)))], ['05', '06', '07'], 'sem Comprovante, a numeração não pula');
  const oferta = partes.find((p) => / · Oferta B$/.test(p.name));
  assert.ok(oferta.edges.some((e) => e.from === 'pag_p1_b' && e.out === 'pago' && e.to === 'pixel_compra_p1_b'));
  assert.ok(oferta.edges.some((e) => e.from === 'uma_vez_compra' && e.to === 'acoes_compra'));
});

// ── Contas de outros usuários (regra 52, 19/11/2026) ──
const ENV_MJS = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'lib', 'env.mjs');
function rodarEnv(codigo, env = {}, argv = []) {
  const dir = mkdtempSync(join(tmpdir(), 'conta-'));
  writeFileSync(join(dir, '.env'), 'MACAWCHAT_API_KEY=chave-dono\nMACAWCHAT_API_KEY__JOAO_SILVA=chave-joao\n');
  const env2 = { ...process.env, ...env };
  delete env2.MACAWCHAT_API_KEY; if (!env.MACAW_CONTA) delete env2.MACAW_CONTA;
  const script = `import * as m from ${JSON.stringify(pathToFileURL(ENV_MJS).href)}; ${codigo}`;
  return spawnSync(process.execPath, ['--input-type=module', '-e', script, '--', ...argv], { cwd: dir, env: env2, encoding: 'utf8' });
}

test('conta: sem conta usa a chave do dono', () => {
  const r = rodarEnv("console.log(m.findEnvKey('MACAWCHAT_API_KEY'))");
  assert.equal(r.stdout.trim(), 'chave-dono');
});

test('conta: --conta e MACAW_CONTA usam a chave com sufixo', () => {
  assert.equal(rodarEnv("console.log(m.findEnvKey('MACAWCHAT_API_KEY'))", {}, ['--conta', 'joao-silva']).stdout.trim(), 'chave-joao');
  assert.equal(rodarEnv("console.log(m.findEnvKey('MACAWCHAT_API_KEY'))", { MACAW_CONTA: 'joao-silva' }).stdout.trim(), 'chave-joao');
});

test('conta: sem a chave da conta, para e nunca cai na do dono', () => {
  const r = rodarEnv("m.requireEnv('MACAWCHAT_API_KEY', 'teste'); console.log('NAO')", { MACAW_CONTA: 'maria' });
  assert.equal(r.status, 3);
  assert.ok(!r.stdout.includes('NAO'));
});

test('conta: arquivo e linha de comando em conflito recusa', () => {
  const r = rodarEnv("m.usarConta('maria'); console.log('NAO')", {}, ['--conta', 'joao-silva']);
  assert.equal(r.status, 2);
});

test('conta: listarContas mostra só nomes, chaves fora da lista ficam de fora', () => {
  const r = rodarEnv("console.log(JSON.stringify(m.listarContas()))");
  const c = JSON.parse(r.stdout.trim());
  assert.deepEqual(c.JOAO_SILVA, ['MACAWCHAT_API_KEY']);
  assert.ok(!r.stdout.includes('chave-joao'));
});

test('capa de revista (regra 53): confere os campos, não repete o cabeçalho e vira a página 1 inteira', async () => {
  const { problemasCapa, htmlCapa } = await import('../scripts/build-capas.mjs');
  const prod = { capa_revista: { cabecalho: 'Produto X', edicao: 'Edição especial', selo: 'Exclusivo', assinatura: 'Ana' },
    ebooks: [{ id: 'D01', titulo: 'Produto X', subtitulo: 'O subtítulo', capa_foto: 'capas/D01.jpg', capa_chamadas: ['a', 'b'], capa_tema: 'claro' },
      { id: 'D02', titulo: 'Outro livro', capa_chamadas: ['1', '2', '3', '4'], capa_tema: 'azul' }] };
  const erros = problemasCapa(prod);
  assert.ok(erros.some((e) => /D02: sem capa_foto/.test(e)));
  assert.ok(erros.some((e) => /D02: mais de 3 chamadas/.test(e)));
  assert.ok(erros.some((e) => /capa_tema "azul"/.test(e)));
  assert.equal(problemasCapa({ ...prod, ebooks: [prod.ebooks[0]] }).length, 0);
  assert.equal(problemasCapa({ ebooks: [] })[0].includes('cabecalho'), true);
  const html = htmlCapa({ ebook: prod.ebooks[0], n: 1, total: 4, cr: prod.capa_revista, tokens: {}, fotoUrl: 'file:///x.jpg', lang: 'pt-BR' });
  assert.match(html, /<div class="titulo">O subtítulo<\/div>/);
  assert.match(html, /Livro 1 de 4/);
  const { marked } = await import('marked');
  const pag = renderHtml({ marked, md: '# T\n\n## Um\n\ntexto\n\n## Dois\n\nmais', ebook: { titulo: 'T' }, tokens: {}, capaPaginaUrl: 'file:///c.png', baseUrl: 'file:///' });
  assert.match(pag, /<section class="capa-inteira"><img src="file:\/\/\/c.png"/);
  assert.doesNotMatch(pag, /<section class="capa">/);
  assert.match(pag, /@page :first \{ @bottom-center \{ content: none; \} \}/);
  const sem = renderHtml({ marked, md: '# T\n\ntexto', ebook: { titulo: 'T' }, tokens: {}, capaUrl: '', baseUrl: 'file:///' });
  assert.match(sem, /<section class="capa">/);
});

test('.env: chave vazia não lê a linha de baixo como valor', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'envvazia-'));
  writeFileSync(join(tmp, '.env'), 'ZZ_TESTE_VAZIA=\n# comentário que não é chave\nZZ_TESTE_CHEIA=abc123\n');
  const envUrl = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'lib', 'env.mjs')).href;
  const code = `import(${JSON.stringify(envUrl)}).then((m) => console.log(JSON.stringify([m.findEnvKey('ZZ_TESTE_VAZIA'), m.findEnvKey('ZZ_TESTE_CHEIA')])))`;
  const r = spawnSync(process.execPath, ['-e', code], { cwd: tmp, encoding: 'utf8' });
  assert.deepEqual(JSON.parse(r.stdout), [null, 'abc123'], r.stderr);
});

#!/usr/bin/env node
// Converte o flow-spec.json aprovado no FlowSpec do MCP do MacawChat (o formato que
// criar_fluxo / editar_fluxo recebem), com as URLs de mídia do midias-manifest.json.
// Desde a ampliação do MCP (14/11/2026) o FlowSpec cria tudo o que o fluxo usa: leitor de
// comprovante (media_analyzer), Pixel (meta_pixel), áudio gravado, nome do PDF, filtro do
// gatilho de mídia, etapa de entrada e sorteio medido por venda. Não há mais fluxo-modelo.
//
// Uso:
//   node build-flowspec.mjs <flow-spec.json> --manifest <midias-manifest.json> --out <flowspec.json> \
//        --funil "<Funil>" --pixel "<Pixel>" --rastreio "<Integração>" \
//        [--conta "<Conta WhatsApp>" --contas "<todas as contas, separadas por |>"] [--permitir-pendente]
//        [--xpag "<Conta XPAG>"]
//        [--tipo upsell --nivel 1|2]
//
// --tipo upsell  (ou "tipo": "upsell" no spec, templates/flow-spec-upsell-tmpl.json): fluxo
//             "{Produto} - Upsell {N}", gatilho na tag de compra do nível anterior, pague primeiro
//             (recusa documento antes do leitor positivo) e nomes de tag/coluna do upsell.
//
// --funil     opcional: o funil é o nome do produto ("{Produto} - Front" sem o " - Front").
//             Se vier, tem que ser igual ao produto. Etapas saem como "{Produto}: Etapa".
// --pixel     nome do pixel do produto (catalogo → pixels).
// --rastreio  integração "Análise de mídia" do produto que registra a venda (catalogo → integracoes_de_pagamento).
//             Obrigatória e com o nome do produto (regra 49) quando o fluxo tem leitor de comprovante.
// --xpag      conta XPAG do bloco pagamento (regra 50: workflow fora do Brasil, SPEI/OXXO etc.). O fluxo
//             com bloco pagamento não tem leitor nem rastreio: a XPAG confirma e registra a venda.
// --conta     a conta de WhatsApp do narrador. Com --contas (todas do catalogo), as outras
//             entram em contas_fora, para o gatilho só disparar no número do produto.
// --permitir-pendente  mídia sem URL vira nota em vez de recusar (revisar antes da mídia pronta).
//
// Regras aplicadas (como_montar_fluxo): sem ciclo (volta vira goto_node), toda saída de bloco com
// 2+ saídas ligada, até 1000 bytes por balão, URL https, áudio gravado .ogg + .m4a (regra 35).
// Idioma (regra 48): "idioma" na raiz do spec (padrão pt-BR). Recusa a linha _pt-BR: da tradução
// em qualquer balão e, fora do português, trecho fixo dos templates que ficou em português.
// Exit: 0 ok, 1 recusado, 2 uso.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expand, validateSpec, moedaDe } from './build-macawchat.mjs';
import { parseArgs, isMain } from './lib/env.mjs';
import { resolveIdioma, temTraducao } from './lib/idioma.mjs';

const MEDIA = new Set(['audio', 'image', 'video', 'document']);
const SAIDAS = { wait_reply: ['replied', 'timeout'], once: ['first', 'repeat'], media_analyzer: ['sim', 'nao'], business_hours: ['open', 'closed'], condition: ['true', 'false'], pagamento: ['gerada', 'pago', 'nao_pago'] };
const bytes = (s) => Buffer.byteLength(String(s), 'utf8');

// Mensagem pronta para encaminhar (regra 30, decisão do dono de 15/11/2026): um parágrafo só, sem
// quebra de linha, e sem dizer que o valor é livre ("ou o valor que sentir"), nem no religioso.
export function problemasEncaminhar(text) {
  const t = String(text);
  // Também em espanhol (regra 48): "¡Hola! Hice una compra".
  if (!/^(Oi! Fiz uma compra|¡Hola! Hice una compra)/.test(t)) return [];
  const p = [];
  if (/\n/.test(t)) p.push('quebra de linha (tem que ser um parágrafo só)');
  if (/valor que sentir|quanto sentir|o que (o seu )?cora[cç][aã]o mandar/i.test(t)) p.push('diz que o valor é livre ("ou o valor que sentir")');
  return p;
}

// Idioma (regra 48). Trechos fixos em português dos templates de flow-spec (o que sobra de cada
// linha de balão tirando os {CAMPOS}, com 3 palavras ou mais). Num workflow em outro idioma, balão
// com um desses trechos é texto do template que não foi reescrito no idioma do lead.
const TEMPLATES = ['flow-spec-tmpl.json', 'flow-spec-upsell-tmpl.json'].map((f) => join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', f));
const normTxt = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function trechosFixos(templates = TEMPLATES.map((f) => JSON.parse(readFileSync(f, 'utf8')))) {
  const trechos = new Set();
  for (const t of templates) {
    for (const n of t.nodes || []) {
      for (const it of n.items || []) {
        if (it.type !== 'text') continue;
        let s = String(it.text);
        while (/\{[^{}]*\}/.test(s)) s = s.replace(/\{[^{}]*\}/g, '\n');
        for (const parte of s.split(/\n|\*/)) {
          const p = normTxt(parte);
          if (p.split(' ').length >= 3) trechos.add(p);
        }
      }
    }
  }
  return [...trechos];
}

// Problemas de idioma de um spec expandido: a linha _pt-BR: da tradução no fluxo (qualquer idioma)
// e trecho fixo do template ainda em português (idioma diferente de pt).
export function problemasIdioma(spec, trechos = trechosFixos()) {
  const errs = [];
  const lang = resolveIdioma(spec.idioma);
  for (const n of spec.nodes || []) {
    (n.items || []).forEach((it, i) => {
      if (it.type !== 'text') return;
      if (temTraducao(it.text)) errs.push(`${n.ref} item ${i + 1}: tem a linha _pt-BR: da tradução. Ela é só para o dono ler no workflow, nunca vai para o fluxo (regra 48).`);
      if (lang.portugues) return;
      const t = normTxt(it.text);
      const fixo = trechos.find((p) => t.includes(p));
      if (fixo) errs.push(`${n.ref} item ${i + 1}: texto fixo do template ainda em português ("${fixo}") num workflow em ${lang.codigo}. Reescreva no idioma do lead (regra 48).`);
    });
  }
  return errs;
}

function convertItem(it, manifest, ref, i, errs, notes, permitir) {
  if (it.type === 'text') {
    if (bytes(it.text) > 1000) errs.push(`${ref} item ${i + 1}: balão com ${bytes(it.text)} bytes (máximo 1000).`);
    for (const p of problemasEncaminhar(it.text)) errs.push(`${ref} item ${i + 1}: mensagem para encaminhar com ${p} (regra 30).`);
    const o = { type: 'text', text: it.text };
    if (it.digitando_segundos != null) o.digitando_segundos = Math.min(60, Math.max(0, it.digitando_segundos));
    return o;
  }
  if (MEDIA.has(it.type)) {
    const m = manifest.midias?.[it.midia_id];
    if (!m?.url && it.opcional) { notes.push(`${ref}: ${it.midia_id} (${it.type}) é opcional e não veio, saiu do fluxo.`); return null; }
    if (!m?.url) {
      if (permitir) { notes.push(`${ref}: falta subir a mídia ${it.midia_id} (${it.type}).`); return null; }
      errs.push(`${ref} item ${i + 1}: mídia ${it.midia_id} (${it.type}) sem URL no manifest.`);
      return null;
    }
    if (!m.url.startsWith('https://')) errs.push(`${ref}: URL de ${it.midia_id} não é https.`);
    if (m.tipo !== it.type) errs.push(`${ref}: ${it.midia_id} é ${m.tipo} no manifest e ${it.type} no spec.`);
    // Regra 35: todo áudio vai como voz gravada, .ogg em url e .m4a em url_alternativa.
    if (it.type === 'audio') {
      if (!m.url_gravado) {
        errs.push(`${ref}: áudio ${it.midia_id} sem .ogg (voz gravada) no manifest. Rode gen-audios.mjs e upload-supabase.mjs de novo.`);
        return null;
      }
      return { type: 'audio', url: m.url_gravado, url_alternativa: m.url, gravado: true };
    }
    if (it.type === 'document') return { type: 'document', url: m.url, filename: it.filename && !/{/.test(it.filename) ? it.filename : m.arquivo };
    return { type: it.type, url: m.url };
  }
  errs.push(`${ref} item ${i + 1}: tipo de item desconhecido "${it.type}".`);
  return null;
}

const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);

// Regra 40 (janela de 24 h): nenhuma mensagem sai depois de 24 h da última mensagem do lead.
// Calcula, para cada bloco, o PIOR tempo desde a última mensagem do lead ao chegar nele:
// o gatilho, a resposta (saída "replied" da espera) e o leitor (o lead mandou mídia) zeram o
// relógio; a saída "timeout" de uma espera soma o tempo dela; "delay" soma o atraso.
// Devolve as mensagens que sairiam depois do limite (padrão 23 h 30, meia hora de folga).
const MIN = { minutes: 1, hours: 60, days: 1440 };
export const JANELA_LIMITE_MIN = 23 * 60 + 30;
export function janela24h(spec, limite = JANELA_LIMITE_MIN) {
  const kind = new Map([['gatilho', 'trigger'], ...spec.nodes.map((n) => [n.ref, n.kind])]);
  const node = new Map(spec.nodes.map((n) => [n.ref, n]));
  const dist = new Map([['gatilho', 0]]);
  const passo = (from, out) => {
    const k = kind.get(from);
    // pagamento → pago: a lead acabou de pagar (como mandar o comprovante, zera o relógio).
    if (k === 'trigger' || k === 'media_analyzer' || (k === 'wait_reply' && out === 'replied') || (k === 'pagamento' && out === 'pago')) return 0;
    const n = node.get(from);
    if (k === 'wait_reply' && out === 'timeout') return (dist.get(from) ?? 0) + n.timeout_amount * (MIN[n.timeout_unit] || 1);
    if (k === 'delay') return (dist.get(from) ?? 0) + n.amount * (MIN[n.unit] || 1);
    return dist.get(from) ?? 0;
  };
  let mudou = true; let voltas = 0;
  while (mudou && voltas++ <= spec.nodes.length + 1) {
    mudou = false;
    for (const [s, h, t] of spec.edges) {
      if (!dist.has(s)) continue;
      const v = passo(s, h);
      if (v > (dist.get(t) ?? -1)) { dist.set(t, v); mudou = true; }
    }
  }
  const fora = [];
  for (const [ref, min] of dist) if (kind.get(ref) === 'message' && min > limite) fora.push({ ref, minutos: min });
  if (mudou) fora.push({ ref: '(laço)', minutos: Infinity });
  return fora;
}

// Regra 46 (pague primeiro, upsell): nenhum documento antes do comprovante. Percorre o mapa a partir
// do gatilho guardando se o caminho já passou pela saída "sim" de um leitor; devolve os blocos com
// documento que dá para alcançar sem pagar.
export function documentoAntesDoPagamento(spec) {
  const kind = new Map([['gatilho', 'trigger'], ...spec.nodes.map((n) => [n.ref, n.kind])]);
  const temDoc = new Set(spec.nodes.filter((n) => (n.items || []).some((it) => it.type === 'document')).map((n) => n.ref));
  const adj = new Map();
  for (const [s, h, t] of spec.edges) { if (!adj.has(s)) adj.set(s, []); adj.get(s).push([h, t]); }
  const visto = new Set(); const fila = [['gatilho', false]]; const sem = new Set();
  while (fila.length) {
    const [u, pago] = fila.shift();
    const k = `${u}|${pago}`;
    if (visto.has(k)) continue;
    visto.add(k);
    if (!pago && temDoc.has(u)) sem.add(u);
    for (const [h, t] of adj.get(u) || []) fila.push([t, pago || (kind.get(u) === 'media_analyzer' && h === 'sim') || (kind.get(u) === 'pagamento' && h === 'pago')]);
  }
  return [...sem];
}

const coluna = (nome, funil) => (funil && !String(nome).includes(':') ? `${funil}: ${nome}` : nome);

function convertAction(a, funil) {
  if (a.type === 'move_column') return { type: 'move_column', column: coluna(a.column_name, funil) };
  if (a.type === 'add_tag') return { type: 'add_tag', tag: a.tag_name };
  if (a.type === 'remove_tag') return { type: 'remove_tag', tag: a.tag_name };
  if (a.type === 'set_field') return { type: 'set_field', field: a.field, value: a.value };
  return a;
}

// Regra 49: cada produto registra a venda na sua própria integração "Análise de mídia" (front e upsell
// usam a mesma), criada pelo MCP (criar_integracao_de_pagamento) com o nome "Análise de mídia: {Produto}".
// O nome precisa conter o nome do produto. Integração de outro produto mistura as vendas.
export function problemasRastreio(rastreio, produto) {
  const norm = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  if (!rastreio) return ['Falta --rastreio: a integração "Análise de mídia" do produto, que registra a venda (regra 49). Se não existe no catalogo, crie com criar_integracao_de_pagamento, nome "Análise de mídia: {Produto}".'];
  if (produto && !norm(rastreio).includes(norm(produto))) return [`O rastreio "${rastreio}" não é deste produto: o nome da integração precisa conter "${produto}" (regra 49). Integração de outro produto mistura as vendas no painel.`];
  return [];
}

export function toFlowSpec(spec, manifest, opts = {}) {
  const { permitir = false, pixel = '', rastreio = '', conta = '', contas = [], xpag = '' } = opts;
  const moeda = moedaDe(spec);
  const temLeitor = spec.nodes.some((n) => n.kind === 'media_analyzer');
  const temPagamento = spec.nodes.some((n) => n.kind === 'pagamento');
  const contaXpag = xpag || spec.pagamento?.conta || '';
  const errs = []; const notes = [];
  // Padrão de nomes (data/analisador-e-crm.md, igual ao funil de referência em produção): funil = {Produto},
  // fluxo = "{Produto} - Front", tags "Front {Produto}" e "Upsell {Produto}".
  // Upsell (regras 45 a 47): fluxo "{Produto} - Upsell {N}", tags "Upsell {N} {Produto}",
  // "AB U{N} {Produto} {A..E}" (oferta) e "Preço U{N} {Produto} {valor}", colunas "Oferta Upsell {N}" e "Upsell {N}".
  const upsell = (opts.tipo || spec.tipo) === 'upsell';
  const nivel = Number(opts.nivel || spec.nivel || 0);
  const sufixo = upsell ? ` - Upsell ${nivel}` : ' - Front';
  const produto = String(spec.nome || '').replace(upsell ? / - Upsell \d+$/ : / - Front$/, '').trim();
  const funil = opts.funil || produto;
  try { errs.push(...problemasIdioma(spec, opts.trechos)); } catch (error) { errs.push(error.message); }
  if (upsell &&![1, 2].includes(nivel)) errs.push(`Upsell sem nível 1 ou 2 (veio "${opts.nivel || spec.nivel}"). Use --nivel 1|2 ou "nivel" no spec.`);
  if (!produto || spec.nome !== `${produto}${sufixo}`) errs.push(`O nome do fluxo precisa ser "{Produto}${upsell ? ' - Upsell {N}' : ' - Front'}" (veio "${spec.nome}").`);
  if (upsell) {
    for (const ref of documentoAntesDoPagamento(spec)) errs.push(`${ref}: documento antes do comprovante. No upsell a lead paga primeiro e recebe depois (regra 46).`);
    const anterior = nivel === 1 ? `Front ${produto}` : `Upsell ${nivel - 1} ${produto}`;
    if (spec.gatilho?.tag !== anterior) errs.push(`O gatilho do Upsell ${nivel} é a tag de compra do nível anterior, "${anterior}" (veio "${spec.gatilho?.tag}").`);
  }
  for (const f of janela24h(spec)) {
    errs.push(f.ref === '(laço)'
      ? 'Janela de 24 h: há um caminho que repete esperas sem resposta do lead (laço sem fim). Regra 40.'
      : `${f.ref}: sairia ${Math.floor(f.minutos / 60)} h ${f.minutos % 60} min depois da última mensagem do lead. Nenhuma mensagem depois de 24 h (regra 40); encurte as esperas antes dele.`);
  }
  if (opts.funil && opts.funil !== produto) errs.push(`O funil precisa ter o nome do produto: "${produto}" (veio "${opts.funil}").`);
  const P = escRe(produto);
  for (const n of spec.nodes) for (const a of n.actions || []) {
    const tag = a.tag_name || '';
    if (a.type !== 'add_tag') continue;
    if (upsell) {
      if (/^ab /i.test(tag) && !new RegExp(`^AB U${nivel} ${P} [A-E]$`).test(tag)) errs.push(`${n.ref}: a tag da oferta precisa ser "AB U${nivel} ${produto} {A..E}" (veio "${tag}").`);
      if (/^pre[çc]o /i.test(tag) && !new RegExp(`^Preço U${nivel} ${P} \\d+(,\\d{2})?$`).test(tag)) errs.push(`${n.ref}: a tag do preço precisa ser "Preço U${nivel} ${produto} {valor}" (veio "${tag}").`);
      if (/^(front|upsell) /i.test(tag) && tag !== `Upsell ${nivel} ${produto}`) errs.push(`${n.ref}: no Upsell ${nivel} a tag de compra é "Upsell ${nivel} ${produto}" (veio "${tag}").`);
      continue;
    }
    if (/^ab /i.test(tag) && !new RegExp(`^AB ${P} [A-F]$`).test(tag)) {
      errs.push(`${n.ref}: a tag do teste A/B precisa ser "AB ${produto} {A..E}" (veio "${tag}").`);
    }
    if (/^(front|upsell) /i.test(tag) && !new RegExp(`^(Front|Upsell( \\d)?) ${P}$`).test(tag)) {
      errs.push(`${n.ref}: a tag precisa ser "Front ${produto}" ou "Upsell ${produto}" (veio "${tag}").`);
    }
  }
  if (!pixel) errs.push('Falta --pixel (catalogo → pixels). O Purchase precisa de um pixel.');
  if (temLeitor) errs.push(...problemasRastreio(rastreio, produto));
  // Regra 50: fora do Brasil o pagamento é o bloco XPAG. Sem conta, o bloco não cobra.
  if (temPagamento && (!contaXpag || /\{/.test(contaXpag))) errs.push('Falta --xpag: a conta XPAG do bloco pagamento (Integrações > Cobranças). Regra 50.');
  if (moeda !== 'BRL' && !temPagamento) errs.push(`Workflow em ${moeda} sem bloco pagamento. Fora do Brasil o pagamento é o bloco XPAG (regra 50).`);
  const contasFora = conta ? contas.filter((c) => c && c !== conta) : [];
  if (conta && !contas.length) notes.push('Com --conta, passe também --contas (todas do catalogo) para montar o contas_fora.');
  if (!conta) notes.push('Sem --conta: o gatilho dispara em todos os números conectados da conta.');
  const fora = contasFora.length ? { contas_fora: contasFora } : {};

  const canais = spec.gatilho.canais || ['whatsapp'];
  // Upsell: começa pela tag de compra do nível anterior (gatilho "tag", sem canal nem conta) e a
  // lead já está no funil, então não tem etapa de entrada. O de mídia só olha quem está na oferta.
  const trigger = upsell
    ? { ref: 'gatilho', kind: 'trigger', triggers: [{ key: 'tag', type: 'tag', tag: spec.gatilho.tag, evento: 'adicionada' }] }
    : {
      ref: 'gatilho', kind: 'trigger',
      triggers: [{ key: 'palavra', type: 'dm', canais, match_mode: 'keywords', keyword: spec.gatilho.keyword, operator: 'contains', ...fora }],
      etapa_de_entrada: coluna('Novos', funil),
    };
  // Palavras-chave extras (gatilho.keywords_extra): um gatilho dm a mais para cada uma, com o mesmo destino da
  // palavra principal. Serve para a mensagem pronta do anúncio, que nem sempre traz a palavra do produto.
  const extras = upsell ? [] : (spec.gatilho.keywords_extra || []).map((k) => String(k).trim()).filter(Boolean);
  extras.forEach((k, i) => trigger.triggers.push({ key: `palavra_${i + 2}`, type: 'dm', canais, match_mode: 'keywords', keyword: k, operator: 'contains', ...fora }));
  // Gatilho de mídia só para quem já recebeu o Pix (filtro "Só de leads com", pendência 4 resolvida).
  if (spec.gatilho.midia !== false) {
    trigger.triggers.push({ key: 'midia', type: 'media_message', canais, ...fora,
      filtro: { etapas: upsell ? [coluna(`Oferta Upsell ${nivel}`, funil)] : [coluna('Entrega', funil), coluna('Não pagou', funil)] } });
  }
  const nodes = [trigger];
  const kindOf = new Map([['gatilho', 'trigger']]);
  for (const n of spec.nodes) {
    kindOf.set(n.ref, n.kind);
    switch (n.kind) {
      case 'once': nodes.push({ ref: n.ref, kind: 'once', period: n.period ?? '' }); break;
      case 'action': nodes.push({ ref: n.ref, kind: 'action', actions: (n.actions || []).map((a) => convertAction(a, funil)) }); break;
      case 'wait_reply': nodes.push({ ref: n.ref, kind: 'wait_reply', timeout_amount: n.timeout_amount, timeout_unit: n.timeout_unit }); break;
      case 'random':
        nodes.push({ ref: n.ref, kind: 'random', branches: (n.branches || []).map((b) => ({ key: b.id, label: b.label, weight: b.weight })),
          medir_por: n.medir_por || 'venda', random_every_time: n.random_every_time ?? false });
        break;
      case 'message': {
        const items = (n.items || []).map((it, i) => convertItem(it, manifest, n.ref, i, errs, notes, permitir)).filter(Boolean);
        if (!items.length) items.push({ type: 'text', text: '[mídia pendente]' });
        nodes.push({ ref: n.ref, kind: 'message', items });
        break;
      }
      case 'media_analyzer': {
        if (!n.instrucao || /\{[A-Z_]+\}/.test(n.instrucao)) errs.push(`${n.ref}: instrução do leitor vazia ou com {CAMPO} (prompt de data/analisador-e-crm.md com a chave Pix).`);
        nodes.push({ ref: n.ref, kind: 'media_analyzer', tipos: n.tipos || ['imagem', 'pdf'], preset: 'pix',
          instrucao: n.instrucao, confianca: n.confianca ?? 0.8, ...(rastreio ? { rastreio } : {}) });
        break;
      }
      case 'meta_pixel':
        nodes.push({ ref: n.ref, kind: 'meta_pixel', pixel, evento: n.evento || 'Purchase', valor: n.valor, moeda: n.moeda || moeda });
        break;
      case 'pagamento':
        // valor_aberto (só BRL e MXN no MCP): a lead escolhe quanto paga; o bloco não leva valor fixo.
        if (n.valor_aberto && !['BRL', 'MXN'].includes(String(n.moeda || moeda).toUpperCase())) errs.push(`${n.ref}: valor_aberto só existe em BRL e MXN.`);
        if (!n.valor_aberto && (n.valor == null || /\{/.test(String(n.valor)))) errs.push(`${n.ref}: bloco pagamento sem valor (ou use valor_aberto).`);
        nodes.push({ ref: n.ref, kind: 'pagamento', conta: contaXpag, moeda: n.moeda || moeda, metodos: n.metodos, ...(n.valor_aberto ? { valor_aberto: true } : { valor: String(n.valor) }),
          descricao: n.descricao || produto, escuta_dias: n.escuta_dias ?? 2, ...(n.mensagem === false ? { mensagem: false } : {}),
          ao_falhar: n.ao_falhar || { repetir: { vezes: 2, intervalo_s: 60 }, saida_de_erro: true } });
        break;
      case 'business_hours': {
        if (/\{/.test(`${n.start}${n.end}`)) errs.push(`${n.ref}: horário da cobrança sem preencher (start/end "HH:MM").`);
        nodes.push({ ref: n.ref, kind: 'business_hours', days: n.days || [0, 1, 2, 3, 4, 5, 6], start: n.start, end: n.end, timezone: n.timezone || 'America/Sao_Paulo' });
        break;
      }
      case 'delay': nodes.push({ ref: n.ref, kind: 'delay', amount: n.amount, unit: n.unit }); break;
      case 'condition':
        nodes.push({ ref: n.ref, kind: 'condition', match: n.match || 'all',
          rules: (n.rules || []).map((r) => (r.source === 'tag' ? { source: 'tag', operator: r.operator || 'has', tag: r.tag } : r)) });
        break;
      case 'end': nodes.push({ ref: n.ref, kind: 'end' }); break;
      default: errs.push(`${n.ref}: kind "${n.kind}" sem tradução para o FlowSpec.`);
    }
  }

  // Ligações. Duas saídas iguais para destinos diferentes só existem no padrão
  // "analisador sim → pixel e → uma_vez_compra": vira a corrente analisador → pixel → destino.
  const grupos = new Map();
  const ligacoes = [...spec.edges, ...extras.flatMap((_, i) => spec.edges
    .filter(([s, h]) => s === 'gatilho' && h === 'palavra').map(([s, , t]) => [s, `palavra_${i + 2}`, t]))];
  for (const [s, h, t] of ligacoes) {
    const k = `${s}\u0000${h}`;
    if (!grupos.has(k)) grupos.set(k, { from: s, out: h, to: [] });
    grupos.get(k).to.push(t);
  }
  let edges = [];
  const pixelSeguinte = new Map();
  for (const g of grupos.values()) {
    if (g.to.length === 1) { edges.push({ from: g.from, out: g.out, to: g.to[0] }); continue; }
    const px = g.to.filter((t) => kindOf.get(t) === 'meta_pixel');
    const outros = g.to.filter((t) => kindOf.get(t) !== 'meta_pixel');
    if (px.length === 1 && outros.length === 1) {
      edges.push({ from: g.from, out: g.out, to: px[0] });
      if (pixelSeguinte.has(px[0]) && pixelSeguinte.get(px[0]) !== outros[0]) errs.push(`${px[0]} seguiria para dois lugares.`);
      pixelSeguinte.set(px[0], outros[0]);
    } else errs.push(`${g.from} saída ${g.out} vai para ${g.to.join(' e ')}. O FlowSpec liga cada saída a um bloco só.`);
  }
  for (const [px, to] of pixelSeguinte) edges.push({ from: px, out: 'default', to });

  // Sem ciclos: a ligação que volta para um bloco já percorrido vira um goto_node.
  const adj = new Map();
  for (const e of edges) { if (!adj.has(e.from)) adj.set(e.from, []); adj.get(e.from).push(e); }
  const estado = new Map(); const voltas = new Set();
  const dfs = (u) => {
    estado.set(u, 1);
    for (const e of adj.get(u) || []) {
      if (estado.get(e.to) === 1) voltas.add(e);
      else if (!estado.has(e.to)) dfs(e.to);
    }
    estado.set(u, 2);
  };
  dfs('gatilho');
  let nv = 0;
  edges = edges.map((e) => {
    if (!voltas.has(e)) return e;
    const ref = `volta_${++nv}_${e.from}`;
    nodes.push({ ref, kind: 'goto_node', target: e.to, max_loops: 20 });
    return { ...e, to: ref };
  });
  for (const e of edges) if (e.out === 'default') delete e.out;

  // Toda saída de bloco com 2+ saídas precisa de ligação.
  const ligadas = new Set(edges.map((e) => `${e.from}\u0000${e.out || 'default'}`));
  for (const n of nodes) {
    const outs = n.kind === 'random' ? n.branches.map((b) => b.key) : n.kind === 'trigger' ? n.triggers.map((t) => t.key) : SAIDAS[n.kind];
    for (const o of outs || []) if (!ligadas.has(`${n.ref}\u0000${o}`)) errs.push(`${n.ref}: saída "${o}" sem ligação (impede publicar).`);
  }
  const alcancados = new Set(['gatilho']);
  const fila = ['gatilho'];
  const adj2 = new Map();
  for (const e of edges) { if (!adj2.has(e.from)) adj2.set(e.from, []); adj2.get(e.from).push(e.to); }
  while (fila.length) for (const t of adj2.get(fila.shift()) || []) if (!alcancados.has(t)) { alcancados.add(t); fila.push(t); }
  for (const n of nodes) if (!alcancados.has(n.ref)) notes.push(`${n.ref} não é alcançado a partir do gatilho.`);

  return {
    errs,
    flowspec: {
      version: 1, name: spec.nome,
      summary: spec.resumo || (upsell
        ? `Upsell ${nivel} do ${produto}: pague primeiro, 5 ofertas × 5 preços, gerado pelo macawchat-funnels.`
        : `Workflow de WhatsApp do front (${spec.gatilho.keyword}), material antes do Pix, teste A/B de 5 versões, gerado pelo macawchat-funnels.`),
      nodes, edges, notes,
    },
  };
}

if (isMain(import.meta.url)) {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['permitir-pendente']);
  const [file] = pos;
  if (!file || !flags.manifest || !flags.out) {
    console.error('Uso: node build-flowspec.mjs <flow-spec.json> --manifest <midias-manifest.json> --out <flowspec.json> --funil "<Funil>" --pixel "<Pixel>" [--rastreio "<Integração>" | --xpag "<Conta XPAG>"] [--conta "<Conta>" --contas "<A|B|C>"] [--permitir-pendente]');
    process.exit(2);
  }
  try {
    const spec = expand(JSON.parse(readFileSync(file, 'utf8')));
    const errs = validateSpec(spec);
    const manifest = JSON.parse(readFileSync(flags.manifest, 'utf8'));
    const r = toFlowSpec(spec, manifest, {
      tipo: flags.tipo, nivel: flags.nivel,
      permitir: flags['permitir-pendente'], funil: flags.funil, pixel: flags.pixel, rastreio: flags.rastreio, xpag: flags.xpag,
      conta: flags.conta, contas: (flags.contas || '').split('|').map((s) => s.trim()).filter(Boolean),
    });
    errs.push(...r.errs);
    if (errs.length) {
      console.error('FlowSpec recusado. Nada foi gravado.');
      for (const e of errs) console.error(`- ${e}`);
      process.exit(1);
    }
    writeFileSync(flags.out, JSON.stringify(r.flowspec, null, 1), 'utf8');
    console.log(`OK · ${r.flowspec.nodes.length} blocos · ${r.flowspec.edges.length} ligações · ${r.flowspec.notes.length} nota(s) · ${flags.out}`);
    for (const n of r.flowspec.notes) console.log(`  nota · ${n}`);
  } catch (error) {
    console.error(`Erro ao montar o FlowSpec: ${error.message}`);
    process.exit(2);
  }
}

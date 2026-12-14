#!/usr/bin/env node
// Lê o workflow aprovado (WORKFLOW-ZAP-{SLUG}-v{N}.md) e monta o rascunho do producao.json:
// a lista de áudios (id, título, direção, texto da fala), de PDFs (D01..D05, B01..) e de
// imagens (I01..). O media-producer completa o que faltar (prompts das imagens, voz).
//
// Uso:
//   node extrair-producao.mjs <workflow.md> --out <producao.json> [--slug <slug>]
//
// Se --out já existe, o que já estava nele é mantido (texto revisado, prompt, voz) e só
// entra o que é novo. Um áudio cujo roteiro ainda é "Estrutura"/"Exemplo" sai com
// final: false, e o gen-audios.mjs não gera áudio que não seja final.
// Formato: templates/producao-tmpl.json.
// Idioma (regra 48): lê a linha "Idioma · {idioma} · país {país} ({codigo})" do topo e grava producao.idioma.
// As linhas "_pt-BR: ..._" (tradução para o dono ler no checkpoint) nunca entram no texto do áudio.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs, isMain } from './lib/env.mjs';
import { PADRAO, resolveIdioma, temTraducao } from './lib/idioma.mjs';

// "Idioma · Espanhol · país México (es-MX)" no topo do workflow (regra 48).
const IDIOMA = /^\**Idioma\**\s*·\s*(.+?)\s*\(([A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*)\)\s*$/u;
const AUDIO = /^🎙️\s*\*\*([A-Z]\d{2}[A-Z0-9-]*)\s*·\s*([^*]+)\*\*(.*)$/u;
const PDF = /^📄\s*\*\*(?:PDF\s*(\d+)|([DB]\d{2}))\s*·\s*([^*]+)\*\*(.*)$/u;
const TABELA = /^\|\s*(?:📄[^|]*|🖼️[^|]*)\|\s*([DBI]\d{2}[A-Z0-9-]*)\s*\|\s*([^|]*)\|\s*([^|]*)\|/u;

export function parseWorkflow(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const audios = [];
  const ebooks = new Map();
  const imagens = new Map();
  let idioma = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    const mi = !idioma && l.match(IDIOMA);
    if (mi) {
      const r = resolveIdioma(mi[2]);
      const [nome, pais = ''] = mi[1].split(/\s*·\s*pa[ií]s\s*/i).map((s) => s.trim());
      idioma = { nome, pais, codigo: r.codigo, iso: r.iso };
      continue;
    }
    let m = l.match(AUDIO);
    if (m) {
      const [, id, titulo, resto] = m;
      const direcao = (resto.split('Direção ·')[1] || '').trim();
      const dur = resto.match(/cerca de (\d+)\s*s/);
      const quote = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() === '') j++;
      while (j < lines.length && lines[j].trim().startsWith('>')) {
        const q = lines[j].trim().replace(/^>\s?/, '');
        // A tradução para o dono ler (regra 48) nunca entra na fala.
        if (!temTraducao(q)) quote.push(q);
        j++;
      }
      const rascunho = quote.some((q) => /^\*\*Estrutura|^Exemplo/.test(q)) || !quote.length;
      audios.push({
        id, titulo: titulo.trim(), direcao, segundos: dur ? Number(dur[1]) : null,
        texto: rascunho ? '' : quote.join(' ').trim(),
        roteiro: rascunho ? quote.join('\n') : undefined,
        final: !rascunho,
      });
      continue;
    }
    m = l.match(PDF);
    if (m) {
      const id = m[2] || `D${String(m[1]).padStart(2, '0')}`;
      const opcional = /\[se mantido\]|\[PROPOSTA/i.test(m[4]);
      if (!ebooks.has(id)) ebooks.set(id, { id, titulo: m[3].trim(), escopo: '', opcional });
      continue;
    }
    m = l.match(TABELA);
    if (m) {
      const [, id, bloco, conteudo] = m;
      if (id.startsWith('I')) {
        if (!imagens.has(id)) imagens.set(id, { id, bloco: bloco.trim(), pedido: conteudo.trim() });
      } else {
        const e = ebooks.get(id) || { id, titulo: '', escopo: '', opcional: false };
        const partes = conteudo.split('·').map((s) => s.trim());
        if (!e.titulo) e.titulo = partes[0].replace(/^"|"$/g, '');
        if (!e.escopo) e.escopo = partes.slice(1).join(' · ');
        if (/PROPOSTA|aguarda/i.test(l)) e.opcional = true;
        ebooks.set(id, e);
      }
    }
  }
  return { idioma, audios, ebooks: [...ebooks.values()], imagens: [...imagens.values()] };
}

// Mantém o que já foi trabalhado no producao.json e acrescenta o que é novo.
export function merge(prev, parsed, slug) {
  const byId = (arr) => new Map((arr || []).map((x) => [x.id, x]));
  const pa = byId(prev.audios); const pe = byId(prev.ebooks); const pi = byId(prev.imagens);
  return {
    slug: prev.slug || slug,
    // Idioma do workflow (regra 48). Sem a linha "Idioma ·" no workflow, vale pt-BR.
    idioma: prev.idioma || parsed.idioma || { ...PADRAO },
    voz: prev.voz || { genero: '', voice_id: '' }, // ajustes no padrão de data/vozes-elevenlabs.json
    audios: parsed.audios.map((a) => (pa.get(a.id)?.final ? pa.get(a.id) : { ...pa.get(a.id), ...a })),
    ebooks: parsed.ebooks.map((e) => ({ arquivo: `ebooks/md/${e.id}.md`, ...e, ...pe.get(e.id) })),
    // Imagem de autoridade/prova nunca é gerada por IA (regras 13 e 21): fica como pedido.
    imagens: [
      ...parsed.imagens.map((im) => pi.get(im.id) || { ...im, uso: 'autoridade', gerar: false, prompt: '' }),
      ...(prev.imagens || []).filter((im) => !parsed.imagens.some((p) => p.id === im.id)),
    ],
  };
}

if (isMain(import.meta.url)) {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const [file] = pos;
  if (!file || !flags.out) {
    console.error('Uso: node extrair-producao.mjs <workflow.md> --out <producao.json> [--slug <slug>]');
    process.exit(2);
  }
  const slug = flags.slug || basename(file).replace(/^WORKFLOW-ZAP-|-v\d+\.md$/g, '').toLowerCase();
  const parsed = parseWorkflow(readFileSync(file, 'utf8'));
  const prev = existsSync(flags.out) ? JSON.parse(readFileSync(flags.out, 'utf8')) : {};
  const out = merge(prev, parsed, slug);
  writeFileSync(flags.out, JSON.stringify(out, null, 2), 'utf8');
  const pend = out.audios.filter((a) => !a.final).map((a) => a.id);
  console.log(`OK · ${out.audios.length} áudios (${pend.length} sem texto final${pend.length ? `: ${pend.join(', ')}` : ''}) · ` +
    `${out.ebooks.length} PDFs · ${out.imagens.length} imagens · ${flags.out}`);
}

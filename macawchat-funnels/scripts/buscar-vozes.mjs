#!/usr/bin/env node
// Procura na biblioteca de vozes da ElevenLabs uma voz nativa do país do workflow, com o sotaque
// daquele país (regra 48). O language_code do v4 só leva o idioma (es); o sotaque vem da voz.
//
// Uso:
//   node buscar-vozes.mjs --idioma es-MX --genero feminino [--idade jovem|adulta|idosa] [--n 10] [--out VOZES.md]
//   node buscar-vozes.mjs --adicionar <public_owner_id>/<voice_id> --nome "Nome da voz" \
//        [--gravar --idioma es-MX --genero feminino]
//
// Busca é só leitura e não gasta caractere. Procura primeiro pelo locale do país (es-MX); se não
// achar, pelo idioma (es), mostrando o sotaque de cada voz para o dono escolher pela prévia.
// --adicionar põe a voz escolhida na conta (POST /v1/voices/add). Só rodar depois que o dono
// escolher no checkpoint. Com --gravar, grava em data/vozes-elevenlabs.json → por_idioma[codigo][genero],
// e o gen-audios.mjs passa a usar essa voz em todo workflow daquele país.
// Credencial: ELEVENLABS_API_KEY. Exit: 0 ok, 1 nada achado ou falha, 2 uso, 3 credencial.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireEnv, parseArgs, isMain } from './lib/env.mjs';
import { resolveIdioma } from './lib/idioma.mjs';

const API = 'https://api.elevenlabs.io/v1';
const VOZES_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'vozes-elevenlabs.json');
const GENERO = { feminino: 'female', masculino: 'male' };
const IDADE = { jovem: 'young', adulta: 'middle_aged', adulto: 'middle_aged', idosa: 'old', idoso: 'old' };

// Filtros da busca, do mais preciso (locale do país) ao mais largo (só o idioma).
export function filtrosBusca(idioma, genero, idade, n = 10) {
  const lang = resolveIdioma(idioma);
  const base = { page_size: String(Math.min(100, Math.max(n * 3, 30))), sort: 'usage_character_count_1y', language: lang.iso };
  if (GENERO[genero]) base.gender = GENERO[genero];
  if (IDADE[idade]) base.age = IDADE[idade];
  const tentativas = [];
  if (lang.regiao) tentativas.push({ ...base, locale: lang.codigo });
  tentativas.push(base);
  return tentativas;
}

// A voz é do país quando o locale dela, ou um dos idiomas verificados, é o código do workflow.
export function doPais(v, codigo) {
  const loc = (x) => String(x || '').replace('_', '-').toLowerCase();
  const c = codigo.toLowerCase();
  return loc(v.locale) === c || (v.verified_languages || []).some((l) => loc(l.locale) === c);
}

// Candidatas ordenadas: do país primeiro, depois as mais usadas. Sem duplicadas.
export function candidatas(voices, codigo, n = 10) {
  const vistas = new Set();
  return voices
    .filter((v) => v.voice_id && !vistas.has(v.voice_id) && vistas.add(v.voice_id))
    .map((v) => ({ ...v, do_pais: doPais(v, codigo) }))
    .sort((a, b) => (b.do_pais - a.do_pais) || ((b.usage_character_count_1y || 0) - (a.usage_character_count_1y || 0)))
    .slice(0, n);
}

export function relatorio(lista, idioma, genero) {
  const lang = resolveIdioma(idioma);
  const titulo = lang.nome === lang.codigo ? lang.codigo : `${lang.nome}${lang.pais ? ` · ${lang.pais}` : ''} (${lang.codigo})`;
  const L = [`# Vozes candidatas · ${titulo} · ${genero || 'qualquer gênero'}`, '',
    'Ouça a prévia e escolha uma. Depois, para pôr na conta e gravar como voz do país:', '',
    `\`node scripts/buscar-vozes.mjs --adicionar {dono}/{voice_id} --nome "{nome}" --gravar --idioma ${lang.codigo} --genero ${genero || '{genero}'}\``, '',
    '| # | Nome | Do país | Sotaque | Locale | Idade | Prévia | dono/voice_id |', '|---|---|---|---|---|---|---|---|'];
  lista.forEach((v, i) => {
    L.push(`| ${i + 1} | ${String(v.name || '').replace(/\|/g, '/')} | ${v.do_pais ? 'sim' : 'não'} | ${v.accent || '-'} | ${v.locale || '-'} | ${v.age || '-'} | ${v.preview_url ? `[ouvir](${v.preview_url})` : '-'} | \`${v.public_owner_id}/${v.voice_id}\` |`);
  });
  if (!lista.some((v) => v.do_pais)) L.push('', `Nenhuma voz marcada como de ${lang.codigo}. As acima são do idioma; confira o sotaque na prévia antes de escolher.`);
  return `${L.join('\n')}\n`;
}

// Grava a voz escolhida como a voz do país (por_idioma[codigo][genero]) sem mexer no resto.
export function registrarVoz(vozes, codigo, genero, voz) {
  const out = { ...vozes, por_idioma: { ...(vozes.por_idioma || {}) } };
  out.por_idioma[codigo] = { ...(out.por_idioma[codigo] || {}), [genero]: voz };
  return out;
}

async function api(path, key, init = {}) {
  const r = await fetch(`${API}${path}`, { ...init, headers: { 'xi-api-key': key, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const txt = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${txt.slice(0, 300)}`);
  return txt ? JSON.parse(txt) : {};
}

async function main() {
  const { flags } = parseArgs(process.argv.slice(2), ['gravar']);
  const key = requireEnv('ELEVENLABS_API_KEY', 'buscar vozes na biblioteca da ElevenLabs');
  if (flags.adicionar) {
    const [dono, voiceId] = String(flags.adicionar).split('/');
    if (!dono || !voiceId || !flags.nome) { console.error('Uso: --adicionar <public_owner_id>/<voice_id> --nome "Nome" [--gravar --idioma es-MX --genero feminino]'); process.exit(2); }
    if (flags.gravar && (!flags.idioma || !GENERO[flags.genero])) { console.error('--gravar precisa de --idioma (com o país, ex. es-MX) e --genero feminino|masculino'); process.exit(2); }
    const r = await api(`/voices/add/${encodeURIComponent(dono)}/${encodeURIComponent(voiceId)}`, key, { method: 'POST', body: JSON.stringify({ new_name: flags.nome }) });
    console.log(`ADICIONADA · ${flags.nome} · voice_id ${r.voice_id}`);
    if (flags.gravar) {
      const lang = resolveIdioma(flags.idioma);
      const vozes = JSON.parse(readFileSync(VOZES_FILE, 'utf8'));
      const nova = registrarVoz(vozes, lang.codigo, flags.genero, { voice_id: r.voice_id, nome: flags.nome, origem: `biblioteca ${dono}/${voiceId}`, em: new Date().toISOString().slice(0, 10) });
      writeFileSync(VOZES_FILE, `${JSON.stringify(nova, null, 2)}\n`, 'utf8');
      console.log(`GRAVADA · data/vozes-elevenlabs.json → por_idioma["${lang.codigo}"].${flags.genero}`);
    }
    return;
  }
  if (!flags.idioma) { console.error('Uso: node buscar-vozes.mjs --idioma es-MX --genero feminino [--idade jovem|adulta|idosa] [--n 10] [--out VOZES.md]'); process.exit(2); }
  const n = Number(flags.n || 10);
  const lang = resolveIdioma(flags.idioma);
  if (!lang.regiao) console.error(`[aviso] ${lang.codigo} sem país: a busca fica só pelo idioma. Use o código com o país (ex. ${lang.iso}-MX).`);
  let voices = [];
  for (const q of filtrosBusca(flags.idioma, flags.genero, flags.idade, n)) {
    const r = await api(`/shared-voices?${new URLSearchParams(q)}`, key);
    voices = voices.concat(r.voices || []);
    console.error(`[busca] ${new URLSearchParams(q)} · ${(r.voices || []).length} voz(es)`);
    if (candidatas(voices, lang.codigo, n).filter((v) => v.do_pais).length >= Math.min(3, n)) break;
  }
  const lista = candidatas(voices, lang.codigo, n);
  const md = relatorio(lista, flags.idioma, flags.genero);
  if (flags.out) writeFileSync(flags.out, md, 'utf8');
  console.log(md);
  process.exit(lista.length ? 0 : 1);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro na busca de vozes: ${e.message}`); process.exit(1); });

#!/usr/bin/env node
// Revisão automática dos áudios gerados: transcreve cada um com o ElevenLabs Scribe (speech-to-text)
// e compara palavra a palavra com o texto que foi mandado gerar (producao.json). Acha palavra
// trocada, trecho que sumiu, número dito errado e nome mal pronunciado sem ninguém ouvir os 43.
//
// Uso:
//   node revisar-audios.mjs <producao.json> --audios <pasta> --out <REVISAO-AUDIOS.md> [--so A01,A02] [--limite 0.08]
//
// Credencial: ELEVENLABS_API_KEY (SDK @elevenlabs/elevenlabs-js, modelo scribe_v3, no idioma do
// workflow: producao.json → idioma, padrão pt-BR, regra 48).
// Retomável: as transcrições ficam em <pasta>/transcricoes.json pelo hash do arquivo de áudio, então
// rodar de novo só transcreve o que mudou (não gasta crédito à toa).
// Exit: 0 tudo dentro do limite, 1 algum áudio reprovado, 2 uso, 3 credencial.

import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { usarConta, requireEnv, parseArgs, sleep, isMain } from './lib/env.mjs';
import { resolveIdioma } from './lib/idioma.mjs';

const UNI = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CEN = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

// Inteiro por extenso, de 0 a 999.999 (o que aparece em preço, idade, dias e doses).
export function porExtenso(n) {
  n = Number(n);
  if (n < 20) return UNI[n];
  if (n < 100) return DEZ[Math.floor(n / 10)] + (n % 10 ? ` e ${UNI[n % 10]}` : '');
  if (n === 100) return 'cem';
  if (n < 1000) return CEN[Math.floor(n / 100)] + (n % 100 ? ` e ${porExtenso(n % 100)}` : '');
  const mil = Math.floor(n / 1000); const resto = n % 1000;
  const m = mil === 1 ? 'mil' : `${porExtenso(mil)} mil`;
  if (!resto) return m;
  return `${m}${resto < 100 || resto % 100 === 0 ? ' e' : ''} ${porExtenso(resto)}`;
}

// Deixa texto e transcrição comparáveis: sem tags [..], sem IPA /../, número por extenso,
// "19,90" → "dezenove e noventa", sem acento, sem pontuação, minúsculo.
// Número por extenso só em português (iso 'pt'). Nos outros idiomas o texto já vem com os números
// por extenso (problemasDoTexto recusa algarismo de valor) e algarismo que sobrar fica como está,
// para a divergência aparecer no relatório e alguém conferir.
export function normalizar(texto, iso = 'pt') {
  if (iso !== 'pt') {
    return String(texto)
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\/[^/\s][^/]*\//g, ' ')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/).filter(Boolean);
  }
  return String(texto)
    // Telefone (regra 42): o transcritor escreve "+55 [21] 98765-4321" e a fala é "mais cinquenta e
    // cinco... vinte e um, nove oito sete seis cinco, quatro três dois um". DDD por extenso, o resto
    // dígito por dígito. Vem antes de tirar as tags [..], porque o DDD pode vir entre colchetes.
    .replace(/\+\s?55\b/g, ' mais cinquenta e cinco ')
    .replace(/[[(](\d{2})[\])]\s*(?=\d{4,5}-?\d{4}\b)/g, (_, ddd) => ` ${porExtenso(Number(ddd))} `)
    .replace(/\b(\d{4,5})-?(\d{4})\b/g, (_, a, b) => ` ${[...`${a}${b}`].map((d) => UNI[Number(d)]).join(' ')} `)
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\/[^/\s][^/]*\//g, ' ')
    .replace(/r\$\s*/gi, ' ')
    .replace(/(\d+)[.,](\d{2})\b/g, (_, a, b) => `${porExtenso(Number(a.replace(/\./g, '')))} e ${porExtenso(Number(b))}`)
    .replace(/\d+/g, (d) => porExtenso(Number(d)))
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/).filter(Boolean);
}

// Alinhamento palavra a palavra (Levenshtein). Devolve a taxa de divergência e as diferenças.
export function comparar(esperado, ouvido, iso = 'pt') {
  const a = normalizar(esperado, iso); const b = normalizar(ouvido, iso);
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  const difs = [];
  let i = a.length; let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j--; continue; }
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) { difs.push({ tipo: 'trocada', esperado: a[i - 1], ouvido: b[j - 1] }); i--; j--; continue; }
    if (i > 0 && d[i][j] === d[i - 1][j] + 1) { difs.push({ tipo: 'faltou', esperado: a[i - 1] }); i--; continue; }
    difs.push({ tipo: 'sobrou', ouvido: b[j - 1] }); j--;
  }
  difs.reverse();
  return { taxa: a.length ? d[a.length][b.length] / a.length : (b.length ? 1 : 0), difs, palavras: a.length };
}

async function transcrever(client, arquivo, iso = 'pt') {
  let last = '';
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const r = await client.speechToText.convert({ file: createReadStream(arquivo), modelId: 'scribe_v3', languageCode: iso });
      return r.text || '';
    } catch (error) {
      last = `HTTP ${error.statusCode ?? '?'} ${JSON.stringify(error.body ?? error.message ?? '').slice(0, 200)}`;
      if ([429, 500, 502, 503, 504].includes(error.statusCode)) { await sleep(10000 * (attempt + 1)); continue; }
      break;
    }
  }
  throw new Error(`Scribe recusou (${last})`);
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const [file] = pos;
  if (!file || !flags.audios || !flags.out) {
    console.error('Uso: node revisar-audios.mjs <producao.json> --audios <pasta> --out <REVISAO-AUDIOS.md> [--so A01,A02] [--limite 0.08]');
    process.exit(2);
  }
  const limite = Number(flags.limite || 0.08);
  const prod = JSON.parse(readFileSync(file, 'utf8'));
  usarConta(prod.conta);
  const want = flags.so ? new Set(flags.so.split(',')) : null;
  const idioma = resolveIdioma(prod.idioma);
  console.error(`[idioma] ${idioma.nome} · Scribe em ${idioma.iso}`);
  const jobs = (prod.audios || []).filter((a) => a.final && a.texto && (!want || want.has(a.id)));
  process.env.ELEVENLABS_API_KEY = requireEnv('ELEVENLABS_API_KEY', 'transcrever os áudios no ElevenLabs Scribe');
  const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
  const client = new ElevenLabsClient();
  const cacheFile = join(flags.audios, 'transcricoes.json');
  const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
  const linhas = []; let reprovados = 0;
  for (const a of jobs) {
    const arq = join(flags.audios, `${a.id}.m4a`);
    if (!existsSync(arq)) { linhas.push({ id: a.id, erro: 'arquivo não existe' }); reprovados++; continue; }
    const h = createHash('sha1').update(readFileSync(arq)).digest('hex');
    try {
      if (cache[a.id]?.sha1 !== h) {
        cache[a.id] = { sha1: h, texto: await transcrever(client, arq, idioma.iso) };
        writeFileSync(cacheFile, JSON.stringify(cache, null, 1), 'utf8');
      }
      const c = comparar(a.texto, cache[a.id].texto, idioma.iso);
      const ok = c.taxa <= limite;
      if (!ok) reprovados++;
      linhas.push({ id: a.id, ok, ...c, ouvido: cache[a.id].texto });
      console.error(`[${ok ? 'ok' : 'REPROVADO'}] ${a.id} · divergência ${(c.taxa * 100).toFixed(1)}%`);
    } catch (error) {
      reprovados++;
      linhas.push({ id: a.id, erro: error.message });
      console.error(`[erro] ${a.id}: ${error.message}`);
    }
  }
  const L = ['# Revisão dos áudios (speech-to-text)', '', `Limite de divergência ${(limite * 100).toFixed(0)}% · ${jobs.length} áudios · ${reprovados} reprovados`, '',
    '| Áudio | Resultado | Divergência | O que mudou |', '|---|---|---|---|'];
  for (const l of linhas) {
    if (l.erro) { L.push(`| ${l.id} | erro | - | ${l.erro} |`); continue; }
    const top = l.difs.slice(0, 6).map((x) => (x.tipo === 'trocada' ? `"${x.esperado}" → "${x.ouvido}"` : x.tipo === 'faltou' ? `faltou "${x.esperado}"` : `sobrou "${x.ouvido}"`)).join(' · ');
    L.push(`| ${l.id} | ${l.ok ? 'ok' : '**reprovado**'} | ${(l.taxa * 100).toFixed(1)}% | ${top || '-'} |`);
  }
  L.push('', 'Reprovado → corrigir a palavra no texto (por extenso, ou IPA entre barras em `pronuncia.json`) e gerar só ele de novo: `gen-audios.mjs ... --so {ID}`.', '');
  writeFileSync(flags.out, L.join('\n'), 'utf8');
  console.log(`REVISÃO · ${jobs.length - reprovados}/${jobs.length} ok · ${flags.out}`);
  process.exit(reprovados ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro na revisão: ${e.message}`); process.exit(2); });

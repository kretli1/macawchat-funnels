#!/usr/bin/env node
// Gera os áudios do workflow no ElevenLabs e converte para .m4a (AAC, o formato que o FlowSpec
// do MCP aceita) e .ogg (opus, o que o WhatsApp mostra como áudio gravado).
//
// Uso:
//   node gen-audios.mjs <producao.json> --out <pasta> [--so A01,A02] [--estimar]
//
// --estimar  não chama a API. Mostra quantos caracteres seriam gerados (é o que o
//            ElevenLabs cobra), para a estimativa de custo do checkpoint 1.
// --so       gera só os ids listados.
//
// Credencial: ELEVENLABS_API_KEY, que o SDK oficial (@elevenlabs/elevenlabs-js) lê do ambiente.
// O script carrega o .env.local (gravado pelo onboarding da ElevenLabs) ou o .env acima da pasta, sem exibir.
// Voz: producao.json → voz.genero (feminino | masculino) escolhe a voz de data/vozes-elevenlabs.json;
// voz.voice_id sobrepõe. Ajustes (modelo, stability, similarity, clone_strength, idioma, seed) vêm
// do "padrao" desse arquivo, e producao.json → voz sobrepõe por workflow. Áudios com o mesmo
// "bloco" saem encadeados (previous_text/next_text), para a entonação seguir de um para o outro.
// Retomável: o log <pasta>/geracao-log.json guarda o hash de texto+voz de cada áudio.
// Áudio que já existe com o mesmo hash não é gerado de novo (não gasta crédito).
// Só gera áudio com "final": true. Exit: 0 ok, 1 alguma falha, 2 uso, 3 credencial.

import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { usarConta, contaAtiva, findEnvKey, requireEnv, parseArgs, sleep, isMain } from './lib/env.mjs';
import { resolveIdioma, temTraducao } from './lib/idioma.mjs';

export function audioJobs(prod, so) {
  const want = so ? new Set(so.split(',').map((s) => s.trim())) : null;
  return (prod.audios || []).filter((a) => !want || want.has(a.id));
}

// O que o v4 não aceita ou o squad não deixa ir para o áudio (data/guia-voz-v4.md, regra 5).
export function problemasDoTexto(texto) {
  const p = [];
  if (/<break\b/i.test(texto)) p.push('tem <break> (o v4 não aceita; use reticências)');
  if (/<phoneme\b/i.test(texto)) p.push('tem <phoneme> (o v4 não aceita; use IPA entre barras)');
  if (/\{\{|\{[A-Z_]+\}/.test(texto)) p.push('tem variável ou {CAMPO} (áudio é o mesmo para todos)');
  if (/\*\*Estrutura|^Exemplo\b/m.test(texto)) p.push('ainda é roteiro (Estrutura/Exemplo), não a fala');
  if (/R\$\s*\d|[$€£]\s*\d|\d+[.,]\d{2}\b/.test(texto)) p.push('tem valor em algarismo (escreva por extenso, no idioma do workflow)');
  if (temTraducao(texto)) p.push('tem a linha _pt-BR: da tradução (ela é só para o dono ler, regra 48)');
  return p;
}

// Dicionário de pronúncia do workflow (pronuncia.json ao lado do producao.json, ou producao.json →
// pronuncia): { "Termo": "/ˈipa/" }. A palavra inteira vira o IPA entre barras, que o v4 lê
// (data/guia-voz-v4.md). Muda o texto enviado, então muda o hash e o áudio é refeito.
export function aplicarPronuncia(texto, mapa = {}) {
  let t = String(texto);
  for (const [termo, ipa] of Object.entries(mapa)) {
    if (!termo || !ipa) continue;
    const esc = termo.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);
    t = t.replace(new RegExp(`(^|[^\\p{L}])${esc}(?=$|[^\\p{L}])`, 'giu'), (_, antes) => `${antes}${ipa}`);
  }
  return t;
}

export function estimate(prod, so) {
  const jobs = audioJobs(prod, so);
  const prontos = jobs.filter((a) => a.final && a.texto);
  const pendentes = jobs.filter((a) => !a.final || !a.texto).map((a) => a.id);
  const chars = prontos.reduce((s, a) => s + a.texto.length, 0);
  return { total: jobs.length, prontos: prontos.length, pendentes, chars };
}

const VOZES = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'vozes-elevenlabs.json'), 'utf8'));

// Voz e ajustes do workflow: data/vozes-elevenlabs.json (padrão + voz por gênero) com o que vier
// em producao.json → voz por cima. voz.voice_id explícito vence o gênero.
// Idioma e país (regra 48): language_code = voz.language_code explícito > idioma.iso do workflow > padrão
// (o ElevenLabs só recebe o idioma; o sotaque vem da voz).
// Voz = voz.voice_id > vozes.por_idioma[codigo do país, ex. es-MX][gênero] > por_idioma[iso][gênero]
// > vozes[gênero] (as vozes padrão são brasileiras).
// voz_origem diz de onde veio. voz_sem_idioma: idioma sem voz própria (sai a brasileira).
// voz_sem_pais: a voz não é do país do workflow (sotaque de outro país). O dono escolhe uma voz do
// país com scripts/buscar-vozes.mjs.
export function resolveVoz(voz = {}, vozes = VOZES, idioma = null) {
  const lang = resolveIdioma(idioma);
  const merged = { ...vozes.padrao, ...Object.fromEntries(Object.entries(voz).filter(([, v]) => v !== '' && v != null)) };
  if (!voz.language_code && idioma) merged.language_code = lang.iso;
  const genero = String(voz.genero || '').toLowerCase();
  const doPais = vozes.por_idioma?.[lang.codigo]?.[genero]?.voice_id;
  const doIdioma = lang.portugues ? null : vozes.por_idioma?.[lang.iso]?.[genero]?.voice_id;
  const porGenero = vozes[genero]?.voice_id;
  merged.voice_id = voz.voice_id || doPais || doIdioma || porGenero || null;
  merged.voz_origem = voz.voice_id ? 'explicita' : doPais ? 'pais' : doIdioma ? 'idioma' : porGenero ? 'padrao' : null;
  merged.voz_sem_idioma = !lang.portugues && merged.voz_origem === 'padrao';
  const brasileira = lang.codigo === 'pt-BR' && merged.voz_origem === 'padrao';
  merged.voz_sem_pais = !!merged.voz_origem && !['explicita', 'pais'].includes(merged.voz_origem) && !brasileira;
  return merged;
}

// Aviso de sotaque para o --estimar (checkpoint) e para a geração.
export function avisoVoz(v, lang) {
  const busca = `node scripts/buscar-vozes.mjs --idioma ${lang.codigo} --genero ${v.genero || '{genero}'}`;
  if (v.voz_sem_idioma) return `sem voz própria para ${lang.codigo} em data/vozes-elevenlabs.json → por_idioma; vai a voz brasileira do gênero (o sotaque sai brasileiro). Escolha uma voz do país: ${busca}`;
  if (v.voz_sem_pais) return `a voz é de ${lang.iso}, mas não de ${lang.codigo}${lang.pais ? ` (${lang.pais})` : ''}: o sotaque pode ser de outro país. Escolha uma voz do país: ${busca}`;
  return '';
}

// O Eleven v4 só usa stability e similarity_boost (e clone_strength em voz profissional ajustada
// ao v4). style, speed e speaker boost valem só nos modelos v2/v3. No v4, ritmo e emoção vêm das
// tags e da pontuação do texto (data/guia-voz-v4.md).
export const isV4 = (model) => /^eleven_v4/.test(model || 'eleven_v4');

export function voiceSettings(voz = {}) {
  const s = { stability: voz.stability ?? 0.5, similarity_boost: voz.similarity_boost ?? 0.75 };
  if (isV4(voz.model_id)) {
    if (voz.clone_strength != null) s.clone_strength = voz.clone_strength;
    return s;
  }
  return { ...s, style: voz.style ?? 0, use_speaker_boost: voz.use_speaker_boost ?? true, speed: voz.speed ?? 1 };
}

// Corpo da chamada. previous_text/next_text (falas vizinhas do mesmo bloco) deixam a entonação
// contínua entre áudios que saem em sequência.
export function ttsBody(text, voz, vizinhos = {}) {
  const body = { text, model_id: voz.model_id || 'eleven_v4', voice_settings: voiceSettings(voz) };
  if (voz.language_code) body.language_code = voz.language_code;
  if (voz.apply_text_normalization) body.apply_text_normalization = voz.apply_text_normalization;
  if (voz.seed != null) body.seed = voz.seed;
  if (voz.encadear_textos !== false) {
    if (vizinhos.anterior) body.previous_text = vizinhos.anterior;
    if (vizinhos.seguinte) body.next_text = vizinhos.seguinte;
  }
  return body;
}

export function jobHash(a, voiceId, voz) {
  return createHash('sha1').update(JSON.stringify([a.texto, voiceId, voz.model_id, voiceSettings(voz), voz.language_code, voz.seed])).digest('hex').slice(0, 12);
}

const OPCIONAIS = ['language_code', 'previous_text', 'next_text', 'apply_text_normalization', 'seed'];

// Corpo da API (snake_case) → parâmetros do SDK (camelCase).
export function sdkRequest(body) {
  const vs = body.voice_settings || {};
  const req = {
    text: body.text, modelId: body.model_id, outputFormat: 'mp3_44100_128',
    voiceSettings: {
      stability: vs.stability, similarityBoost: vs.similarity_boost,
      ...(vs.clone_strength != null ? { cloneStrength: vs.clone_strength } : {}),
      ...(vs.style != null ? { style: vs.style } : {}),
      ...(vs.use_speaker_boost != null ? { useSpeakerBoost: vs.use_speaker_boost } : {}),
      ...(vs.speed != null ? { speed: vs.speed } : {}),
    },
  };
  if (body.language_code) req.languageCode = body.language_code;
  if (body.apply_text_normalization) req.applyTextNormalization = body.apply_text_normalization;
  if (body.seed != null) req.seed = body.seed;
  if (body.previous_text) req.previousText = body.previous_text;
  if (body.next_text) req.nextText = body.next_text;
  return req;
}

async function streamToBuffer(audio) {
  const chunks = [];
  for await (const c of audio) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks);
}

// Gera pelo SDK oficial (skill text-to-speech da ElevenLabs). Recusa de parâmetro opcional
// → tira o parâmetro e tenta de novo; 429/5xx → espera e tenta de novo.
async function tts(client, body, voiceId) {
  let last = '';
  const corpo = { ...body };
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return await streamToBuffer(await client.textToSpeech.convert(voiceId, sdkRequest(corpo)));
    } catch (error) {
      const status = error.statusCode;
      const txt = JSON.stringify(error.body ?? error.message ?? '');
      last = `HTTP ${status ?? '?'} ${txt.slice(0, 300)}`;
      if (status === 402) throw new Error(`a voz ${voiceId} exige plano pago do ElevenLabs (paid_plan_required)`);
      const recusado = [400, 422].includes(status) && OPCIONAIS.find((p) => corpo[p] != null && txt.includes(p));
      if (recusado) { console.error(`[aviso] o modelo ${corpo.model_id} não aceita ${recusado}; seguindo sem`); delete corpo[recusado]; continue; }
      if ([429, 500, 502, 503, 504].includes(status)) { await sleep(10000 * (attempt + 1)); continue; }
      break;
    }
  }
  throw new Error(`ElevenLabs recusou (${last})`);
}

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' });
  if (r.error) throw new Error(`ffmpeg não encontrado no PATH (${r.error.message}). Instale com: winget install Gyan.FFmpeg`);
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${r.stderr}`);
}

// .m4a (AAC) é o que o FlowSpec do MCP aceita. .ogg (opus) é o que o WhatsApp mostra como
// áudio gravado: o app usa os dois (url .ogg + url_alternativa .m4a, gravado: true).
function convert(mp3, m4a, ogg) {
  ffmpeg(['-i', mp3, '-c:a', 'aac', '-b:a', '96k', '-ac', '1', m4a]);
  ffmpeg(['-i', mp3, '-c:a', 'libopus', '-b:a', '32k', '-ac', '1', '-ar', '48000', '-application', 'voip', ogg]);
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['estimar']);
  const [file] = pos;
  if (!file || (!flags.out && !flags.estimar)) {
    console.error('Uso: node gen-audios.mjs <producao.json> --out <pasta> [--so A01,A02] [--estimar]');
    process.exit(2);
  }
  const prod = JSON.parse(readFileSync(file, 'utf8'));
  usarConta(prod.conta); // conta de outro usuário (producao.json → conta); sem o campo, a do dono
  const est = estimate(prod, flags.so);
  if (flags.estimar) {
    const v = resolveVoz(prod.voz || {}, VOZES, prod.idioma);
    const lang = resolveIdioma(prod.idioma);
    console.log(`IDIOMA · ${lang.codigo}${lang.pais ? ` (${lang.pais})` : ''} · language_code ${v.language_code} · voz ${v.voz_origem || 'nenhuma'}`);
    const aviso = avisoVoz(v, lang);
    if (aviso) console.log(`AVISO · ${aviso}`);
    console.log(`ESTIMATIVA · ${est.prontos}/${est.total} áudios com texto final · ${est.chars} caracteres` +
      (est.pendentes.length ? ` · sem texto final: ${est.pendentes.join(', ')}` : ''));
    return;
  }
  // O SDK lê ELEVENLABS_API_KEY do ambiente; aqui só garantimos que ela esteja lá (vinda do
  // .env.local do onboarding ou do .env), sem exibir.
  process.env.ELEVENLABS_API_KEY = requireEnv('ELEVENLABS_API_KEY', 'gerar os áudios no ElevenLabs');
  const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
  const client = new ElevenLabsClient();
  const idioma = resolveIdioma(prod.idioma);
  const voz = resolveVoz(prod.voz || {}, VOZES, prod.idioma);
  console.error(`[idioma] ${idioma.nome} · ${idioma.codigo} · language_code ${voz.language_code}`);
  const aviso = avisoVoz(voz, idioma);
  if (aviso) console.error(`[aviso] ${aviso}`);
  // Conta de outro usuário com voz própria (ELEVENLABS_VOICE_ID__<SLUG>) vence a voz por gênero,
  // a não ser que o producao.json fixe voz.voice_id.
  const vozDaConta = contaAtiva() && !(prod.voz || {}).voice_id ? findEnvKey('ELEVENLABS_VOICE_ID') : null;
  const voiceId = vozDaConta || voz.voice_id || findEnvKey('ELEVENLABS_VOICE_ID');
  if (!voiceId) {
    console.error('Sem voz. Preencha voz.genero (feminino | masculino) ou voz.voice_id no producao.json (vozes em data/vozes-elevenlabs.json).');
    process.exit(3);
  }
  console.error(`[voz] ${voz.genero || 'voice_id'} · ${voiceId} · ${voz.model_id} · ${JSON.stringify(voiceSettings(voz))}`);
  // Falas vizinhas do mesmo bloco, para a entonação seguir de um áudio para o outro.
  const todos = prod.audios || [];
  const vizinhos = (a) => {
    const i = todos.indexOf(a);
    const mesmo = (b) => b && b.final && b.texto && a.bloco && b.bloco === a.bloco;
    return { anterior: mesmo(todos[i - 1]) ? todos[i - 1].texto : '', seguinte: mesmo(todos[i + 1]) ? todos[i + 1].texto : '' };
  };
  const pronFile = join(dirname(file), 'pronuncia.json');
  const pronuncia = { ...(existsSync(pronFile) ? JSON.parse(readFileSync(pronFile, 'utf8')) : {}), ...(prod.pronuncia || {}) };
  if (Object.keys(pronuncia).length) console.error(`[pronúncia] ${Object.keys(pronuncia).length} termo(s)`);
  const falado = (a) => aplicarPronuncia(a.texto, pronuncia);
  mkdirSync(flags.out, { recursive: true });
  const logFile = join(flags.out, 'geracao-log.json');
  const log = existsSync(logFile) ? JSON.parse(readFileSync(logFile, 'utf8')) : {};
  let feitos = 0; let pulados = 0; let falhas = 0; let chars = 0;
  for (const a of audioJobs(prod, flags.so)) {
    if (!a.final || !a.texto) { console.error(`[pendente] ${a.id} sem texto final, não gerado`); falhas++; continue; }
    const probs = problemasDoTexto(a.texto);
    if (probs.length) { console.error(`[recusado] ${a.id}: ${probs.join('; ')}`); falhas++; continue; }
    const m4a = join(flags.out, `${a.id}.m4a`);
    const ogg = join(flags.out, `${a.id}.ogg`);
    const h = jobHash({ ...a, texto: falado(a) }, voiceId, voz);
    if (existsSync(m4a) && existsSync(ogg) && log[a.id]?.hash === h) { pulados++; continue; }
    try {
      const mp3 = join(flags.out, `${a.id}.mp3`);
      // Áudio já pago com o mesmo texto e voz: só reconverte, não chama a API de novo.
      if (!(existsSync(m4a) && log[a.id]?.hash === h)) writeFileSync(mp3, await tts(client, ttsBody(falado(a), voz, vizinhos(a)), voiceId));
      else ffmpeg(['-i', m4a, mp3]);
      convert(mp3, m4a, ogg);
      unlinkSync(mp3);
      log[a.id] = { hash: h, arquivos: [`${a.id}.m4a`, `${a.id}.ogg`], caracteres: a.texto.length, voice_id: voiceId, em: new Date().toISOString() };
      writeFileSync(logFile, JSON.stringify(log, null, 1), 'utf8');
      feitos++; chars += a.texto.length;
      console.error(`[ok] ${a.id} · ${a.texto.length} caracteres`);
    } catch (error) {
      falhas++;
      console.error(`[erro] ${a.id}: ${error.message}`);
    }
  }
  console.log(`ÁUDIOS · gerados ${feitos} (${chars} caracteres) · já prontos ${pulados} · falhas/pendentes ${falhas} · ${flags.out}`);
  process.exit(falhas ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro nos áudios: ${e.message}`); process.exit(2); });

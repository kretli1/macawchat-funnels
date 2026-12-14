#!/usr/bin/env node
// Capa premium de revista dos ebooks (regra 53, decisão do dono em 02/12/2026).
//
// A primeira página de todo PDF entregável é uma imagem feita à parte: a foto da expert com o
// produto (gerada no Google Flow a partir da foto de perfil do WhatsApp do funil, ou foto real que o
// dono mandou) e, por cima, a tipografia de capa de revista de luxo, montada aqui em HTML e salva
// como imagem. O texto nunca sai da IA de imagem (erra letra); sai daqui, do producao.json.
// Nada de nome, logo ou selo de revista real, nem "saiu na revista X": o cabeçalho é o produto.
//
// Uso:
//   node build-capas.mjs <producao.json> [--so D01,D02] [--previa <pasta>]
//
// Lê do producao.json:
//   capa_revista: { cabecalho, edicao, assinatura, selo, livro_de }   textos fixos, no idioma do lead
//     livro_de: modelo com {n} e {total}, ex. "Livro {n} de {total}"
//   ebooks[]: { id, titulo, capa_foto, capa_chamadas: [até 3], capa_tema: "claro" | "escuro" }
//     capa_foto é relativo à pasta do slug (ex. "capas/D01.jpg")
// Grava <slug>/imagens/CAPA-<id>.png (A5 a 150 dpi). O build-ebooks usa essa imagem como página 1.

import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findEnvKey, parseArgs, isMain } from './lib/env.mjs';
import { resolveIdioma } from './lib/idioma.mjs';

export const CAPA_PX = { largura: 1240, altura: 1748 }; // A5 (148 × 210 mm) a 150 dpi
const norm = (s) => String(s ?? '').trim().toLowerCase();
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function problemasCapa(prod) {
  const erros = [];
  const cr = prod.capa_revista || {};
  if (!cr.cabecalho) erros.push('capa_revista.cabecalho vazio (o nome do produto no alto da capa)');
  for (const e of (prod.ebooks || []).filter((x) => !x.cortado)) {
    if (!e.capa_foto) erros.push(`${e.id}: sem capa_foto (foto da expert com o produto)`);
    if ((e.capa_chamadas || []).length > 3) erros.push(`${e.id}: mais de 3 chamadas na capa`);
    for (const c of e.capa_chamadas || []) if (c.length > 60) erros.push(`${e.id}: chamada com mais de 60 caracteres: "${c}"`);
    if (e.capa_tema && !['claro', 'escuro'].includes(e.capa_tema)) erros.push(`${e.id}: capa_tema "${e.capa_tema}" (use claro ou escuro)`);
  }
  return erros;
}

export function htmlCapa({ ebook, n, total, cr, tokens, fotoUrl, lang }) {
  const escuro = ebook.capa_tema === 'escuro';
  const prim = tokens.cores?.primaria || '#7A1430';
  const ouro = '#C9A45C';
  const tinta = escuro ? '#FFF8EF' : prim;
  const livro = (cr.livro_de || 'Livro {n} de {total}').replace('{n}', n).replace('{total}', total);
  const topo = escuro
    ? 'linear-gradient(rgba(10,6,8,.78), rgba(10,6,8,.35) 30%, transparent 46%)'
    : 'linear-gradient(rgba(255,250,244,.92), rgba(255,250,244,.55) 30%, transparent 46%)';
  const chamadas = (ebook.capa_chamadas || []).map((c) => `<li>${esc(c)}</li>`).join('');
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,500;1,600&family=Montserrat:wght@500;600;700&display=swap">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${CAPA_PX.largura}px;height:${CAPA_PX.altura}px;overflow:hidden;background:#111}
.capa{position:relative;width:100%;height:100%;overflow:hidden}
.foto{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 70%}
.veu-topo{position:absolute;inset:0;background:${topo}}
.veu-base{position:absolute;inset:0;background:linear-gradient(transparent 62%, rgba(12,6,8,.82) 100%)}
.faixa{position:absolute;left:70px;right:70px;top:58px;display:flex;justify-content:space-between;
  font:600 24px/1 Montserrat,sans-serif;letter-spacing:.28em;text-transform:uppercase;color:${tinta};
  border-top:2px solid ${ouro};border-bottom:2px solid ${ouro};padding:14px 0}
.mast{position:absolute;left:56px;right:56px;top:112px;text-align:center;color:${tinta};
  font:900 160px/0.92 'Playfair Display',serif;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap}
.titulo{position:absolute;left:90px;right:90px;top:300px;text-align:center;color:${tinta};
  font:italic 600 58px/1.12 'Playfair Display',serif}
.titulo:after{content:"";display:block;width:120px;height:3px;background:${ouro};margin:26px auto 0}
.chamadas{position:absolute;left:70px;bottom:92px;max-width:620px;list-style:none}
.chamadas li{color:#FFF8EF;font:700 34px/1.2 Montserrat,sans-serif;text-transform:uppercase;letter-spacing:.02em;
  margin-top:26px;padding-left:24px;border-left:6px solid ${ouro};text-shadow:0 2px 12px rgba(0,0,0,.55)}
.assinatura{position:absolute;right:70px;bottom:96px;text-align:right;color:#FFF8EF;
  font:italic 500 40px/1.2 'Playfair Display',serif;text-shadow:0 2px 12px rgba(0,0,0,.55)}
.assinatura small{display:block;font:600 20px/1 Montserrat,sans-serif;font-style:normal;letter-spacing:.3em;
  text-transform:uppercase;color:${ouro};margin-bottom:10px}
.selo{position:absolute;right:64px;top:520px;width:200px;height:200px;border-radius:50%;
  background:${prim};border:5px solid ${ouro};display:flex;align-items:center;justify-content:center;text-align:center;
  color:#FFF8EF;font:700 25px/1.18 Montserrat,sans-serif;text-transform:uppercase;letter-spacing:.06em;padding:24px;
  box-shadow:0 10px 30px rgba(0,0,0,.35);transform:rotate(-8deg)}
.rodape{position:absolute;left:0;right:0;bottom:34px;text-align:center;color:${ouro};
  font:600 18px/1 Montserrat,sans-serif;letter-spacing:.4em;text-transform:uppercase}
</style></head><body><div class="capa">
<img class="foto" src="${esc(fotoUrl)}" alt="">
<div class="veu-topo"></div><div class="veu-base"></div>
<div class="faixa"><span>${esc(cr.edicao || '')}</span><span>${esc(livro)}</span></div>
<div class="mast" id="mast">${esc(cr.cabecalho)}</div>
<div class="titulo">${esc(norm(ebook.titulo) === norm(cr.cabecalho) && ebook.subtitulo ? ebook.subtitulo : ebook.titulo)}</div>
${cr.selo ? `<div class="selo">${esc(cr.selo)}</div>` : ''}
${chamadas ? `<ul class="chamadas">${chamadas}</ul>` : ''}
${cr.assinatura ? `<div class="assinatura"><small>${esc(cr.assinatura_rotulo || '')}</small>${esc(cr.assinatura)}</div>` : ''}
</div>
<script>
// cabeçalho do tamanho da largura, como o nome de uma revista
const m=document.getElementById('mast');let f=160;while(m.scrollWidth>m.clientWidth&&f>60){f-=2;m.style.fontSize=f+'px'}
const t=document.querySelector('.titulo');t.style.top=(m.offsetTop+m.offsetHeight+34)+'px';
</script></body></html>`;
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), []);
  const [file] = pos;
  if (!file) { console.error('Uso: node build-capas.mjs <producao.json> [--so D01,D02] [--previa <pasta>]'); process.exit(2); }
  const root = dirname(resolve(file));
  const prod = JSON.parse(readFileSync(file, 'utf8'));
  const erros = problemasCapa(prod);
  if (erros.length) { erros.forEach((e) => console.error(`[capa] ${e}`)); process.exit(2); }
  const want = flags.so ? new Set(flags.so.split(',')) : null;
  const todos = (prod.ebooks || []).filter((e) => !e.cortado);
  const tokensFile = join(root, 'design-system', 'tokens.json');
  const tokens = existsSync(tokensFile) ? JSON.parse(readFileSync(tokensFile, 'utf8')) : {};
  const lang = resolveIdioma(prod.idioma).codigo;
  const { chromium } = await import('playwright-core');
  // AD_LIBRARY_CHROME (ambiente ou .env) = caminho de um Chrome/Chromium; sem ela, usa o Chrome ou o Edge instalado.
  const exe = findEnvKey('AD_LIBRARY_CHROME');
  let browser = exe ? await chromium.launch({ executablePath: exe }) : null;
  for (const channel of browser ? [] : ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel }); break; } catch { /* tenta o próximo */ }
  }
  if (!browser) { console.error('Nem Chrome nem Edge abriram. Rode: npm install --prefix macawchat-funnels'); process.exit(2); }
  const page = await browser.newPage({ viewport: { width: CAPA_PX.largura, height: CAPA_PX.altura } });
  mkdirSync(join(root, 'imagens'), { recursive: true });
  for (const [i, e] of todos.entries()) {
    if (want && !want.has(e.id)) continue;
    const foto = resolve(root, e.capa_foto);
    if (!existsSync(foto)) { console.error(`[falha] ${e.id}: foto não existe: ${foto}`); continue; }
    const html = htmlCapa({ ebook: e, n: i + 1, total: todos.length, cr: prod.capa_revista, tokens, fotoUrl: pathToFileURL(foto).href, lang });
    const tmp = join(root, 'imagens', `.capa-${e.id}.html`);
    writeFileSync(tmp, html, 'utf8');
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const dest = join(root, 'imagens', `CAPA-${e.id}.png`);
    await page.screenshot({ path: dest });
    if (flags.previa) { mkdirSync(flags.previa, { recursive: true }); await page.screenshot({ path: join(flags.previa, `CAPA-${e.id}.jpg`), type: 'jpeg', quality: 70 }); }
    unlinkSync(tmp);
    console.error(`[ok] ${e.id} → imagens/CAPA-${e.id}.png`);
  }
  await browser.close();
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });

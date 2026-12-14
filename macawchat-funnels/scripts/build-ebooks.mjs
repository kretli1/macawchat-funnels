#!/usr/bin/env node
// Diagrama os ebooks do workflow: markdown + design system → PDF A5 para ler no celular.
//
// Uso:
//   node build-ebooks.mjs <producao.json> --out <pasta-pdf> [--so D01,D02] [--html]
//
// Lê de producao.json → ebooks[] (id, titulo, subtitulo, arquivo, capa) e do design system em
// <pasta do producao.json>/design-system/ (tokens.json e, se existir, ebook.css).
// - arquivo .md  → HTML (capa + sumário + corpo) → PDF pelo Chrome/Edge do sistema.
// - arquivo .pdf → ebook pronto que o dono apontou: só é copiado com o nome final.
// A capa é a imagem <pasta>/imagens/<capa>.png|jpg (gerada pelo gen-images). Sem ela, capa
// em cor sólida com o título.
// Markdown: "## " abre capítulo (página nova); "> ⚠️ ..." vira caixa de cuidado;
// "<!-- quebra -->" força página nova. --html grava também o HTML para conferir.
// Saída: <pasta-pdf>/<Titulo-Do-Ebook>.pdf (o nome que o lead vê no WhatsApp) e
// <pasta-pdf>/ebooks.json (id → arquivo, páginas).
// Idioma (regra 48): producao.json → idioma define o <html lang> (hifenização e aspas) e, fora do
// português, rotulos.sumario é obrigatório (o título do sumário no idioma do lead).
// Limite: no máximo 20 páginas por ebook, contando capa e sumário (decisão do dono, 14/11/2026).
// Passou do limite → o ebook sai com erro e volta ao ebook-author para cortar. --max-paginas muda o teto.

import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findEnvKey, parseArgs, isMain } from './lib/env.mjs';
import { resolveIdioma } from './lib/idioma.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const BASE_CSS = join(here, '..', 'templates', 'ebook-base.css');

// Nome de arquivo que o lead vê: sem acento, palavras separadas por hífen, caixa mantida.
export function pdfName(titulo) {
  return `${String(titulo).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)}.pdf`;
}

export const MAX_PAGINAS = 20;
export function excedePaginas(paginas, max = MAX_PAGINAS) { return paginas > max; }

export function tokensToCss(t = {}) {
  const v = {
    '--cor-fundo': t.cores?.fundo, '--cor-texto': t.cores?.texto, '--cor-suave': t.cores?.suave,
    '--cor-primaria': t.cores?.primaria, '--cor-secundaria': t.cores?.secundaria,
    '--cor-destaque-fundo': t.cores?.destaque_fundo, '--cor-borda': t.cores?.borda,
    '--fonte-titulo': t.fontes?.titulo && `'${t.fontes.titulo}', Georgia, serif`,
    '--fonte-texto': t.fontes?.texto && `'${t.fontes.texto}', Verdana, sans-serif`,
    '--tamanho-base': t.tamanho?.base, '--entrelinha': t.tamanho?.entrelinha, '--raio': t.raio,
  };
  const linhas = Object.entries(v).filter(([, x]) => x).map(([k, x]) => `  ${k}: ${x};`);
  return `:root {\n${linhas.join('\n')}\n}`;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Idioma (regra 48): <html lang> e o título do sumário seguem o idioma do workflow. Em pt o
// sumário é "O que tem aqui"; nos outros idiomas vem de producao.json → rotulos.sumario.
export function rotuloSumario(prod = {}) {
  const lang = resolveIdioma(prod.idioma);
  if (prod.rotulos?.sumario) return prod.rotulos.sumario;
  if (lang.portugues) return 'O que tem aqui';
  throw new Error(`producao.json sem rotulos.sumario no idioma ${lang.codigo} (o título do sumário do ebook)`);
}

export function renderHtml({ marked, md, ebook, tokens, extraCss, capaUrl, capaPaginaUrl, autor, baseUrl, lang = 'pt-BR', sumario = 'O que tem aqui' }) {
  const corpo = md.replace(/\r/g, '').replace(/^#\s+.+\n/, ''); // o título vem da capa
  let html = marked.parse(corpo.replace(/<!--\s*quebra\s*-->/g, '<div class="quebra"></div>'));
  // Índice clicável: cada capítulo ganha uma âncora (cap-1, cap-2...) e o sumário aponta para ela.
  let nCap = 0;
  html = html.replace(/<h2>/g, () => `<h2 class="capitulo" id="cap-${++nCap}">`)
    .replace(/<blockquote>\s*<p>⚠️/g, '<blockquote class="cuidado"><p>⚠️');
  const caps = [...corpo.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].replace(/[*_`]/g, '').trim());
  const fontes = tokens.fontes?.google_fonts ? `<link rel="stylesheet" href="${esc(tokens.fontes.google_fonts)}">` : '';
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><base href="${esc(baseUrl)}">
<title>${esc(ebook.titulo)}</title>${fontes}
<style>${readFileSync(BASE_CSS, 'utf8')}\n${tokensToCss(tokens)}\n${extraCss || ''}</style></head><body>
${capaPaginaUrl ? `<style>@page { @bottom-center { content: counter(page); font-size: 8px; color: #999; } } @page :first { @bottom-center { content: none; } }</style><section class="capa-inteira"><img src="${esc(capaPaginaUrl)}" alt="${esc(ebook.titulo)}"></section>` : `<section class="capa">${capaUrl ? `<img src="${esc(capaUrl)}" alt="">` : ''}<div class="faixa">
<h1>${esc(ebook.titulo)}</h1>${ebook.subtitulo ? `<p class="sub">${esc(ebook.subtitulo)}</p>` : ''}
${autor ? `<div class="autor">${esc(autor)}</div>` : ''}</div></section>`}
${caps.length > 1 ? `<section class="sumario"><h2>${esc(sumario)}</h2><ol>${caps.map((c, i) => `<li><a href="#cap-${i + 1}">${esc(c)}</a></li>`).join('')}</ol></section>` : ''}
<main>${html}</main></body></html>`;
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2), ['html']);
  const [file] = pos;
  if (!file || !flags.out) {
    console.error('Uso: node build-ebooks.mjs <producao.json> --out <pasta-pdf> [--so D01,D02] [--html] [--max-paginas 20]');
    process.exit(2);
  }
  const root = dirname(resolve(file));
  const prod = JSON.parse(readFileSync(file, 'utf8'));
  const want = flags.so ? new Set(flags.so.split(',')) : null;
  const ebooks = (prod.ebooks || []).filter((e) => !want || want.has(e.id)).filter((e) => !e.cortado);
  const idioma = resolveIdioma(prod.idioma);
  let sumario;
  try { sumario = rotuloSumario(prod); } catch (error) { console.error(error.message); process.exit(2); }
  console.error(`[idioma] ${idioma.nome} · <html lang="${idioma.codigo}"> · sumário "${sumario}"`);
  const dsDir = join(root, 'design-system');
  const tokens = existsSync(join(dsDir, 'tokens.json')) ? JSON.parse(readFileSync(join(dsDir, 'tokens.json'), 'utf8')) : {};
  const extraCss = existsSync(join(dsDir, 'ebook.css')) ? readFileSync(join(dsDir, 'ebook.css'), 'utf8') : '';
  if (!existsSync(join(dsDir, 'tokens.json'))) console.error('[aviso] sem design-system/tokens.json, usando o tema base');
  mkdirSync(flags.out, { recursive: true });
  const indexFile = join(flags.out, 'ebooks.json');
  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};

  let marked; let browser;
  const precisaRender = ebooks.some((e) => String(e.arquivo || '').endsWith('.md'));
  if (precisaRender) {
    try {
      ({ marked } = await import('marked'));
      const { chromium } = await import('playwright-core');
      // AD_LIBRARY_CHROME (ambiente ou .env) = caminho de um Chrome/Chromium; sem ela, usa o Chrome ou o Edge instalado.
      const exe = findEnvKey('AD_LIBRARY_CHROME');
      if (exe) browser = await chromium.launch({ executablePath: exe });
      for (const channel of browser ? [] : ['chrome', 'msedge']) {
        try { browser = await chromium.launch({ channel }); break; } catch { /* tenta o próximo */ }
      }
      if (!browser) throw new Error('nem Chrome nem Edge abriram');
    } catch (error) {
      console.error(`Dependências do diagramador ausentes (${error.message}). Rode: npm install --prefix macawchat-funnels`);
      process.exit(2);
    }
  }
  let falhas = 0;
  for (const e of ebooks) {
    const src = resolve(root, e.arquivo || `ebooks/md/${e.id}.md`);
    const nome = pdfName(e.titulo || e.id);
    const dest = join(flags.out, nome);
    try {
      if (!existsSync(src)) throw new Error(`arquivo não existe: ${src}`);
      if (src.toLowerCase().endsWith('.pdf')) {
        copyFileSync(src, dest);
        index[e.id] = { arquivo: nome, origem: 'pronto' };
      } else {
        const capaId = e.capa || `C-${e.id}`;
        const capa = ['png', 'jpg'].map((x) => join(root, 'imagens', `${capaId}.${x}`)).find(existsSync);
        // Regra 53: a capa de revista (build-capas.mjs) vira a página 1 inteira, sem margem.
        const capaPagina = ['png', 'jpg'].map((x) => join(root, 'imagens', `CAPA-${e.id}.${x}`)).find(existsSync);
        const html = renderHtml({
          marked, md: readFileSync(src, 'utf8'), ebook: e, tokens, extraCss,
          capaUrl: capa ? pathToFileURL(capa).href : '', capaPaginaUrl: capaPagina ? pathToFileURL(capaPagina).href : '', autor: e.autor || prod.narrador || '',
          lang: idioma.codigo, sumario,
          baseUrl: pathToFileURL(dirname(src) + '/').href,
        });
        const htmlFile = join(flags.out, nome.replace(/\.pdf$/, '.html'));
        writeFileSync(htmlFile, html, 'utf8');
        const page = await browser.newPage();
        await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'networkidle' });
        await page.pdf({
          path: dest, format: tokens.pagina?.formato || 'A5', printBackground: true,
          margin: { top: '14mm', bottom: '16mm', left: '13mm', right: '13mm' },
          // Com a capa de revista, o número vem do CSS (@page :first sem número) para não cair em cima da capa.
          displayHeaderFooter: !capaPagina, headerTemplate: '<span></span>',
          footerTemplate: '<div style="width:100%;text-align:center;font-size:8px;color:#999"><span class="pageNumber"></span></div>',
        });
        await page.close();
        if (!flags.html) unlinkSync(htmlFile);
        const paginas = (readFileSync(dest, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
        index[e.id] = { arquivo: nome, origem: 'diagramado', paginas, capa: Boolean(capa), capa_revista: Boolean(capaPagina) };
        const teto = Number(flags['max-paginas'] || MAX_PAGINAS);
        if (excedePaginas(paginas, teto)) throw new Error(`${paginas} páginas, o limite é ${teto}. Volta ao ebook-author para cortar (teoria primeiro, o prático fica).`);
      }
      console.error(`[ok] ${e.id} → ${nome}`);
    } catch (error) {
      falhas++;
      console.error(`[erro] ${e.id}: ${error.message}`);
    }
  }
  if (browser) await browser.close();
  writeFileSync(indexFile, JSON.stringify(index, null, 1), 'utf8');
  console.log(`EBOOKS · ${ebooks.length - falhas}/${ebooks.length} prontos · ${flags.out}`);
  process.exit(falhas ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(`Erro na diagramação: ${e.message}`); process.exit(2); });

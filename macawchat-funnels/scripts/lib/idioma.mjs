// Idioma e país do workflow (regra 48, 15/11/2026). Fica na raiz do flow-spec.json e do producao.json:
//   "idioma": { "nome": "Espanhol", "pais": "México", "codigo": "es-MX", "iso": "es" }
// O código BCP-47 leva sempre a região do país principal do público: ela decide o jeito de escrever
// (vocabulário, gírias, tratamento) e a voz com o sotaque daquele país no ElevenLabs.
// Sem o campo, vale pt-BR, para os workflows antigos continuarem iguais.
// Pagamento fora do Brasil: regra 50 (bloco XPAG na moeda do país, scripts/lib/xpag.mjs).

export const PADRAO = Object.freeze({ nome: 'Português', pais: 'Brasil', codigo: 'pt-BR', iso: 'pt' });

// BCP-47 simples: idioma de 2 ou 3 letras, script e região opcionais (pt-BR, es-MX, en, zh-Hans-CN).
const BCP47 = /^([a-z]{2,3})(?:-([A-Z][a-z]{3}))?(?:-([A-Z]{2}|\d{3}))?$/;

export function normalizarCodigo(codigo) {
  const partes = String(codigo || '').trim().replace(/_/g, '-').split('-').filter(Boolean);
  if (!partes.length) return '';
  return partes.map((p, i) => {
    if (i === 0) return p.toLowerCase();
    if (p.length === 4) return p[0].toUpperCase() + p.slice(1).toLowerCase();
    return p.toUpperCase();
  }).join('-');
}

// Aceita o objeto do spec, só o código ("es-MX") ou nada. Lança erro com código inválido.
// regiao é o país do código (MX), ou '' quando o código veio sem país.
export function resolveIdioma(entrada) {
  if (entrada == null || entrada === '') return { ...PADRAO, regiao: 'BR', portugues: true };
  const obj = typeof entrada === 'string' ? { codigo: entrada } : entrada;
  const codigo = normalizarCodigo(obj.codigo || obj.iso);
  if (!codigo) return { ...PADRAO, regiao: 'BR', portugues: true };
  const m = codigo.match(BCP47);
  if (!m) throw new Error(`idioma.codigo inválido: "${obj.codigo || obj.iso}" (use BCP-47 com o país, ex. es-MX, en-US, pt-BR)`);
  const iso = m[1];
  if (obj.iso && String(obj.iso).toLowerCase() !== iso) {
    throw new Error(`idioma.iso "${obj.iso}" não bate com o código "${codigo}" (esperado "${iso}")`);
  }
  return { nome: obj.nome || codigo, pais: obj.pais || '', codigo, iso, regiao: m[3] || '', portugues: iso === 'pt' };
}

// Workflow novo precisa do país (regra 48): sem região no código, não dá para escolher o jeito de
// escrever nem o sotaque da voz.
export function semPais(entrada) {
  return !resolveIdioma(entrada).regiao;
}

// Marcador da tradução para o dono ler no checkpoint. Nunca vai para áudio nem para o fluxo.
export const MARCA_TRADUCAO = /(^|\n)\s*>?\s*_?pt-BR:/i;
export const temTraducao = (texto) => MARCA_TRADUCAO.test(String(texto || ''));

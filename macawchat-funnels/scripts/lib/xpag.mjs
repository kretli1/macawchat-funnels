// Regra 50 (16/11/2026): fora do Brasil o pagamento é o bloco nativo "pagamento" (XPAG) do MacawChat.
// Converte o flow-spec do front no modelo do Pix (templates/flow-spec-tmpl.json, ainda com {v}) para o
// modelo XPAG, sem mexer no resto do mapa:
//   e4_entrega_{v} → e5_pago_{v} (áudio A06) → pag_{v} (cobrança XPAG com o preço da versão)
//     gerada   → e5_dados_{v} (os dados da cobrança, pelas variáveis {{pag_{v}.clabe}} etc.) → espera_f0 → cobrança
//     pago     → pixel_compra_{v} (Purchase com {{pag_{v}.valor_pago}} na moeda) → uma_vez_compra → acoes_cliente
//     nao_pago → acoes_nao_pagou
//     erro     → aviso_humano_{v} (notify_human com o bot pausado) → fim_erro
// Sem leitor de comprovante, sem gatilho de mídia e sem Pixel por toque: a cobrança vira esperas (delay) e
// não reenvia chave, porque cada lead tem os dados da própria cobrança.
// Os textos de e5_dados vêm de opts.itensDados (no idioma do lead); {{pag_{v}.campo}} vira o bloco da versão.

const DROP = /^(analise_|pixel_f|pixel_midia$|fim_midia_negativa$)/;
const AVISO = 'A XPAG não gerou a cobrança. Mandar os dados de pagamento à mão.';

export function paraXpag(spec, { moeda = 'MXN', metodos = ['SPEI', 'OXXO'], conta = '{CONTA_XPAG}', descricao, itensDados, escutaDias = 2 } = {}) {
  if (!Array.isArray(itensDados) || !itensDados.length) throw new Error('paraXpag: passe itensDados (os balões com os dados da cobrança, no idioma do lead)');
  const s = JSON.parse(JSON.stringify(spec));
  const produto = String(s.nome || '').replace(/ - Front$/, '');
  const chave = new Set(['{CHAVE_SO_NUMEROS}']);
  s.gatilho = { ...s.gatilho, midia: false };
  s.moeda = { codigo: moeda };
  s.pagamento = { bloco: 'pagamento (XPAG)', conta, moeda, metodos, escuta_dias: escutaDias };

  const nodes = [];
  for (const n of s.nodes) {
    if (DROP.test(n.ref)) continue;
    if (n.ref === 'e5_pix') {
      nodes.push({ ref: 'e5_pago', kind: 'message', por_variante: true, items: [{ type: 'audio', midia_id: 'A06' }] });
      nodes.push({ ref: 'pag', kind: 'pagamento', por_variante: true, conta, moeda, metodos, valor: '{PRECO}', descricao: descricao || produto,
        escuta_dias: escutaDias, mensagem: false, ao_falhar: { repetir: { vezes: 2, intervalo_s: 60 }, saida_de_erro: true } });
      nodes.push({ ref: 'e5_dados', kind: 'message', por_variante: true, items: JSON.parse(JSON.stringify(itensDados)) });
      continue;
    }
    if (/^resposta_f\d+$/.test(n.ref)) {
      nodes.push({ ref: n.ref.replace('resposta_', 'espera_'), kind: 'delay', amount: n.timeout_amount, unit: n.timeout_unit });
      continue;
    }
    if (/^cobranca_f/.test(n.ref)) n.items = (n.items || []).filter((i) => !(i.type === 'text' && chave.has(i.text)));
    nodes.push(n);
    if (n.ref === 'uma_vez_compra') {
      nodes.push({ ref: 'pixel_compra', kind: 'meta_pixel', por_variante: true, evento: 'Purchase', valor: '{{pag_{v}.valor_pago}}', moeda });
    }
  }
  nodes.push({ ref: 'aviso_humano', kind: 'action', por_variante: true, actions: [{ type: 'notify_human', pause_bot: true, note: AVISO }] });
  nodes.push({ ref: 'fim_cobranca', kind: 'end' }, { ref: 'fim_erro', kind: 'end' });

  const edges = [];
  for (const [from, out, to] of s.edges) {
    if (DROP.test(from) || DROP.test(to)) continue;
    if (from === 'gatilho' && out === 'midia') continue;
    if (/^resposta_f\d+$/.test(from) && out === 'replied') continue;
    if (from === 'e5_pix_{v}' || from === 'resposta_f16' || from === 'uma_vez_compra') continue;
    if (from === 'e4_entrega_{v}') { edges.push([from, out, 'e5_pago_{v}']); continue; }
    if (from === 'cobranca_f16_ultimo') { edges.push([from, 'default', 'fim_cobranca']); continue; }
    const f = from.replace(/^resposta_(f\d+)$/, 'espera_$1');
    edges.push([f, f.startsWith('espera_') ? 'default' : out, to.replace(/^resposta_(f\d+)$/, 'espera_$1')]);
  }
  // horário fechado no F16 cai na espera dele, que fecha a régua.
  if (!edges.some(([f]) => f === 'espera_f16')) edges.push(['espera_f16', 'default', 'fim_cobranca']);
  edges.push(
    ['e5_pago_{v}', 'default', 'pag_{v}'],
    ['pag_{v}', 'gerada', 'e5_dados_{v}'],
    ['pag_{v}', 'pago', 'pixel_compra_{v}'],
    ['pag_{v}', 'nao_pago', 'acoes_nao_pagou'],
    ['pag_{v}', 'erro', 'aviso_humano_{v}'],
    ['aviso_humano_{v}', 'default', 'fim_erro'],
    ['e5_dados_{v}', 'default', 'espera_f0'],
    ['pixel_compra_{v}', 'default', 'uma_vez_compra'],
    ['uma_vez_compra', 'first', 'acoes_cliente'],
    ['uma_vez_compra', 'repeat', 'fim_pos'],
  );
  s.nodes = nodes;
  s.edges = edges;
  return s;
}

// Upsell (regras 46 e 50): o mesmo para um nível de upsell (templates/flow-spec-upsell-tmpl.json, com {v}
// e {p}). Pague primeiro continua: nada sai antes do "pago".
//   acoes_preco_{p}_{v} → pag_{p}_{v} (valor {VALOR} do preço sorteado)
//     gerada   → u4_dados_{p}_{v} (áudio A05 + os balões de opts.itensDados) → espera_r0_{v} → R1 a R4 (esperas)
//     pago     → pixel_compra_{p}_{v} (Purchase com o valor pago) → uma_vez_compra → acoes_compra → entrega
//     nao_pago → fim_nao_pagou · erro → aviso_humano_{v} → fim_erro
// Sem leitor, sem gatilho de mídia e sem reenviar chave na cobrança.
export function paraXpagUpsell(spec, { moeda = 'MXN', metodos = ['SPEI', 'OXXO'], conta = '{CONTA_XPAG}', descricao, itensDados, escutaDias = 2 } = {}) {
  if (!Array.isArray(itensDados) || !itensDados.length) throw new Error('paraXpagUpsell: passe itensDados (os balões com os dados da cobrança, no idioma do lead)');
  const s = JSON.parse(JSON.stringify(spec));
  const produto = String(s.nome || '').replace(/ - Upsell \d+$/, '');
  s.gatilho = { ...s.gatilho, midia: false };
  s.moeda = { codigo: moeda };
  s.pagamento = { bloco: 'pagamento (XPAG)', conta, moeda, metodos, escuta_dias: escutaDias };
  const DROP_U = /^(analise_|pixel_r|pixel_midia$|fim_midia_negativa$)/;
  const nodes = [];
  for (const n of s.nodes) {
    if (DROP_U.test(n.ref)) continue;
    if (n.ref === 'u4_pix') {
      nodes.push({ ref: 'pag', kind: 'pagamento', por_variante: true, por_preco: true, conta, moeda, metodos, valor: '{VALOR}',
        descricao: descricao || produto, escuta_dias: escutaDias, mensagem: false, ao_falhar: { repetir: { vezes: 2, intervalo_s: 60 }, saida_de_erro: true } });
      nodes.push({ ref: 'u4_dados', kind: 'message', por_variante: true, por_preco: true, items: [{ type: 'audio', midia_id: 'A05' }, ...JSON.parse(JSON.stringify(itensDados))] });
      nodes.push({ ref: 'pixel_compra', kind: 'meta_pixel', por_variante: true, por_preco: true, evento: 'Purchase', valor: '{{pag_{p}_{v}.valor_pago}}', moeda });
      continue;
    }
    if (/^resposta_r\d$/.test(n.ref)) {
      nodes.push({ ref: n.ref.replace('resposta_', 'espera_'), kind: 'delay', por_variante: true, amount: n.timeout_amount, unit: n.timeout_unit });
      continue;
    }
    if (/^cobranca_r/.test(n.ref)) n.items = (n.items || []).filter((i) => !(i.type === 'text' && i.text === '{CHAVE_SO_NUMEROS}'));
    nodes.push(n);
  }
  nodes.push({ ref: 'aviso_humano', kind: 'action', por_variante: true, actions: [{ type: 'notify_human', pause_bot: true, note: AVISO }] });
  nodes.push({ ref: 'fim_cobranca', kind: 'end' }, { ref: 'fim_erro', kind: 'end' });

  const edges = [];
  for (const [from, out, to] of s.edges) {
    if (DROP_U.test(from) || DROP_U.test(to)) continue;
    if (from === 'gatilho' && out === 'midia') continue;
    if (/^resposta_r\d_\{v\}$/.test(from) && out === 'replied') continue;
    if (from === 'u4_pix_{p}_{v}' || from === 'resposta_r4_{v}' || from === 'cobranca_r4_ultimo_{v}') continue;
    if (from === 'acoes_preco_{p}_{v}') { edges.push([from, out, 'pag_{p}_{v}']); continue; }
    const f = from.replace(/^resposta_(r\d)_/, 'espera_$1_');
    edges.push([f, f.startsWith('espera_') ? 'default' : out, to.replace(/^resposta_(r\d)_/, 'espera_$1_')]);
  }
  edges.push(
    ['pag_{p}_{v}', 'gerada', 'u4_dados_{p}_{v}'],
    ['u4_dados_{p}_{v}', 'default', 'espera_r0_{v}'],
    ['pag_{p}_{v}', 'pago', 'pixel_compra_{p}_{v}'],
    ['pixel_compra_{p}_{v}', 'default', 'uma_vez_compra'],
    ['pag_{p}_{v}', 'nao_pago', 'fim_nao_pagou'],
    ['pag_{p}_{v}', 'erro', 'aviso_humano_{v}'],
    ['aviso_humano_{v}', 'default', 'fim_erro'],
    ['cobranca_r4_ultimo_{v}', 'default', 'fim_cobranca'],
  );
  // A espera depois do último toque (resposta_r4) não tem mais saída nem entrada: sai do mapa.
  const alvos = new Set(edges.map(([, , to]) => to));
  s.nodes = nodes.filter((n) => !/^espera_r\d$/.test(n.ref) || alvos.has(`${n.ref}_{v}`));
  s.edges = edges;
  return s;
}

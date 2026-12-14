# Workflow de WhatsApp · {NOME DO MECANISMO} · Upsell {N} · v{K}

Aguardando aprovação.
Idioma · {o mesmo do front} · país {o mesmo do front} ({codigo})

Falas e balões no idioma do lead; fora do português, cada um com a linha `> _pt-BR: …_` logo abaixo, só para o dono ler (regra 48).
Gerado pelo squad macawchat-funnels em {aaaa-mm-dd}. Upsell {N} do front {NOME DO MECANISMO}. Pague primeiro (regra 46): a lead paga, recebe na hora e só então vem o próximo nível.

- Recebe · {U1: quem pagou o front | U2: só quem comprou o Upsell 1}
- Começa · 15 min depois da entrega do {front | Upsell 1}
- Narrador · {o mesmo do front}
- Escada aprovada em · `output/{slug}/upsell/ESCADA.json` ({data do checkpoint 0})

## 1 · As 5 ofertas deste nível

| Oferta | Nome | Benefício agressivo | Promessa vs front | Por que complementa |
|---|---|---|---|---|
| A | {nome} | {benefício} | {mais forte porque...} | {...} |
| B..E | ... | ... | ... | ... |

## 2 · Teste oferta × preço

Fatorial, 5 ofertas × 5 preços = 25 combinações (regra 46). O fluxo 00 sorteia a oferta (tag `AB U{N} {Produto} {V}`) e cada oferta sorteia o preço (tag `Preço U{N} {Produto} {P}`).

| Preço | R$ 19,90 | R$ 29,90 | R$ 47 | R$ 67 | R$ 97 |
|---|---|---|---|---|---|
| Peso | 20% | 20% | 20% | 20% | 20% |

O preço sai só no texto do U4. Nenhum áudio fala valor.

## 3 · Mapa do fluxo

`{I}` `{Produto} - Upsell {N}` → `{I+1}` `· Oferta A a E` → `{I+2}` `· Comprovante` → `{I+3}` `· Entrega`, com `{I}` = último nível do funil anterior + 1 (front 00 a 06 → U1 07 a 10 → U2 11 a 14). Tempos da `data/espinha-upsell.yaml`. Última mensagem dentro de 24 h do último comprovante (regra 40).

## 4 · Roteiro bloco a bloco (uma seção por oferta)

### Oferta {V} · {nome} · {benefício}

💬 **U1 Ponte** · {agradecimento pela compra anterior, com nome + benefício dela} · {gancho "tem mais uma coisa"}
🎙️ A01-{V} · {até 40 s}

💬 **U2 Dor nova** · {a dor que a compra anterior não resolve sozinha}
🎙️ A02-{V}, A03-{V} · {até 45 s cada} · pergunta simples · espera 30 min

💬 **U3 Oferta** · {nome + benefício, promessa mais forte que a do front, "você paga e recebe na hora"}
🎙️ A04-{V} · {sem preço} · pergunta de decisão · espera 30 min, lembrete, mais 30 min

💬 **U4 Pix** (uma versão por preço)
> {valor da versão} · chave +55 {celular} · nome no banco {NOME} · chave sozinha · mensagem para encaminhar com nome + benefício

💬 **R1 a R4** · 30 min · 90 min · 4 h · 4 h · sem valor, com nome + benefício, sem ameaça · o R4 avisa que é o último

💬 **U5 Entrega** (só depois do comprovante) · 📄 {PDF do produto} · 🎙️ A05-{V} como usar hoje · agradecimento

💬 **U6 Ponte** · {U1: "daqui a pouco eu te conto mais uma coisa" | U2: fecha com carinho}

## 5 · Lista de produção

| Item | Quantidade |
|---|---|
| Áudios | {N por oferta} × 5 = {total}, ~{caracteres} caracteres |
| Ebooks | 5 (1 por produto, até 20 páginas, design system do front) |

## 6 · Analisador, Pixel e CRM

Colunas `Oferta Upsell {N}` e `Upsell {N}`. Tags `AB U{N} {Produto} A..E`, `Preço U{N} {Produto} {P}` e `Upsell {N} {Produto}` (aplicada pelo leitor). Piso do leitor abaixo do menor preço (religioso, R$ 1,00, regra 43).

## 7 · Relatório do auditor

Gates WZ-QG do front que se aplicam, mais WZ-QG-33 a 36.

## 8 · Para aprovar

- [ ] As 5 ofertas e a promessa de cada uma
- [ ] O roteiro de cada oferta
- [ ] O custo de áudio

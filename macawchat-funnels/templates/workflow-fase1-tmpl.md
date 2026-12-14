# Workflow de WhatsApp · {NOME DO MECANISMO} · v{N}

{Status, "Aguardando aprovação" ou "Aprovado por {usuário} em {aaaa-mm-dd}, versão v{N}"}
Idioma · {idioma do lead} · país {país principal do público} ({codigo BCP-47 com o país, ex. pt-BR, es-MX, en-US})
Gerado pelo squad macawchat-funnels em {aaaa-mm-dd}. Produto do front, do primeiro contato ao pós-pagamento. Sem upsell, sem grupo, sem downsell (o upsell é a modalidade separada `*novo-upsell`, regra 17).

**Idioma (regra 48).** Estrutura, títulos, direções e tabelas ficam em pt-BR. Toda fala e todo balão saem no idioma do lead. Fora do português, cada fala leva logo abaixo a tradução para o dono ler, numa linha própria, que nunca vai para o áudio nem para o fluxo:

```
🎙️ **A01 · Quem eu sou** (cerca de 40 s) · Direção · calma
> {fala no idioma do lead}
> _pt-BR: {tradução da fala}_
```

Ícones · 🎙️ áudio · 💬 texto · 🖼️ imagem · 📄 documento · 🎬 vídeo · **[PROPOSTA]** criado pelo squad, para aprovar

---

## 1 · Entrada respondida

{As 6 respostas, copiadas como o usuário mandou, sem editar.}

## 2 · O que o squad criou a partir da entrada (tudo proposta)

| Item | Proposta | De onde saiu |
|---|---|---|
| Narrador fictício | {nome, idade, papel, história em 2 linhas} | público e dor |
| Tom de voz | {regras do tom} | público |
| Jeito do país | {tratamento, 5 a 10 gírias e expressões do dia a dia, referências locais do país} | pergunta 6 (idioma e país) |
| Cenas da dor | {2 ou 3 cenas} | dor |
| Pedido de permissão do E1 | {a pergunta, ex. "posso te mandar aqui?"} | regra 26 |
| Detalhe secreto (abre no E1) | {o que fica no ar} | mecanismo |
| Revelação (fecha no E4) | {o que é revelado} | mecanismo e entregável |
| Dor funda do E1 | {o que a dor custa e por que o que ele já tentou não resolveu} | pergunta 2 (dor) |
| Escada de benefícios | funcional · emocional · social · identitário · transformacional | dor e entregável |
| Dose e sinal de parar (se o produto se ingere) | {dose e quando parar, vai no D01} | entregável |
| PDFs | {nome e escopo de cada um} | entregável e escada |
| Palavra-chave do gatilho | {palavra} (vale para a frase pronta do anúncio) | nome do mecanismo |
| Nome no banco explicado | {frase} | Pix |
| Âncora, números, prova de pagamento dos outros | {se houver, cada um marcado} | proposta para manter ou cortar |
| Motivo verdadeiro da cobrança | {se houver} | proposta para confirmar |
| Pausa noturna | {proposta de horário} | proposta |

## 3 · Mapa do fluxo

Nó a nó, na ordem. Ref é o nome do nó no JSON.

| # | Ref | Tipo | Conteúdo ou regra | Espera | respondeu → | não respondeu → |
|---|---|---|---|---|---|---|
| 1 | gatilho | trigger | mensagem contém "{palavra}" · qualquer mídia vai para analise_midia | | | |
| 2 | uma_vez_1 | once | primeira vez segue, repetição vai para o fim | | | |
| … | | | | | | |

Sorteio, CRM, analisador e pixel aparecem no mapa no lugar onde rodam.

## 4 · Roteiro bloco a bloco

Ordem de cada bloco. 💬 abertura para qualquer resposta → 🎙️ áudio(s) → 💬 versão escrita com outras palavras → 🖼️/📄/🎬 mídia → 💬 a pergunta do bloco, sozinha.

### E1 · {título} · ref e1_conexao

💬 **Abertura** ({15} s digitando)
> {balão}

🎙️ **A01 · {título}** (cerca de {N} s) · Direção · {ritmo, pausa, emoção}
> {fala}

🎙️ **A02 · {título}** (cerca de {N} s) · Direção · {…}
> {fala}

💬 **Versão escrita** ({N} s digitando)
> {balão curto, outras palavras, sem repetir frase do áudio}

💬 **Pergunta** ({N} s digitando)
> {a pergunta, sozinha}

**Lembrete · +{N} min** 💬
> {balão, sem valor}

**Toque do dia seguinte** 💬
> {balão, sem valor}

{repetir para E3 (uma versão por preço, ver seção 5), E4, E5, E6 (F1 a F16), E8}

## 5 · Teste A/B · 5 versões (ângulo do E1 + preço)

| Rótulo | Peso | Ângulo do E1 | Preço | E1 | Oferta | Pix |
|---|---|---|---|---|---|---|
| A | 20% | {ângulo A} | R$ 9,90 | e1_conexao_a | e3_oferta_a | e5_pix_a |
| B | 20% | {ângulo B} | R$ 19,90 | e1_conexao_b | e3_oferta_b | e5_pix_b |
| C | 20% | {ângulo C} | R$ 29,90 | e1_conexao_c | e3_oferta_c | e5_pix_c |
| D | 20% | {ângulo D} | R$ 39,90 | e1_conexao_d | e3_oferta_d | e5_pix_d |
| E | 20% | {ângulo E} | R$ 49,90 | e1_conexao_e | e3_oferta_e | e5_pix_e |

`medir_por: venda` · `random_every_time: false` · piso do analisador R$ {piso}
Áudio da oferta, uma gravação por preço (A04-A a A04-E), iguais fora o valor falado.
Conferência de que nenhum toque de cobrança, lembrete ou remarketing cita valor · {OK ou a lista do que foi corrigido}

## 6 · Lista de produção

| Item | Id | Bloco | Conteúdo | Responsável | Status |
|---|---|---|---|---|---|
| 🎙️ áudio | A01 | E1 | {texto da fala} · voz {voz no ElevenLabs} | {quem} | a gerar |
| 📄 PDF | D01 | E4 | {título como o lead vê} · {escopo} | {quem} | a produzir |
| 🎬 vídeo | V01 | E4 | {o que mostra} · {duração} | {quem} | a produzir |
| 🖼️ imagem de autoridade | I01 | E3 | ver seção 7 | especialista parceiro | a pedir |
| bônus pós-Pix | B01 | E8 | {o que for} | {quem} | a produzir |
| link | L01 | E8 | {link do bônus} | {quem} | pedir na fase 2 |

## 7 · Pedidos de mídia de autoridade

Escrito como pedido ao especialista parceiro.

| Id | Bloco | Pedido | Objeção que quebra |
|---|---|---|---|
| I01 | E3 | {ex. foto do especialista dando entrevista, no consultório, no palco, print de matéria ou de livro, foto com o público} | {objeção} |

## 8 · Lista de troca do narrador

Todo lugar onde o nome fictício e cada fato pessoal aparecem, para regravar e confirmar com o especialista quando a parceria fechar.

| Onde (id) | Tipo | Trecho com o nome ou o fato | Fato pessoal usado | Confirmar com o especialista |
|---|---|---|---|---|---|---|
| A01 | 🎙️ | "{trecho}" | idade {N} | sim |

Total de áudios a regravar na troca · {N}

## 9 · Analisador, pixel e CRM

- Prompt do analisador · {prompt completo de `data/analisador-e-crm.md`, com chave, nome e piso preenchidos}
- Pixel · Purchase, BRL, valor lido do comprovante, um por analisador
- Colunas · Novos → Oferta → Entrega → Não pagou / Front → Oferta Upsell 1 → Upsell 1 → Oferta Upsell 2 → Upsell 2 (as do upsell nascem com o funil e são usadas pelos fluxos de upsell, regra 51) · Tags Front, Upsell 1 e Upsell 2 do produto
- Etiqueta · Comprou {NOME DO MECANISMO}
- Testes antes de ligar · {lista de `data/analisador-e-crm.md`}

## 10 · Base de dúvidas para o agente paralelo

Arquivo separado, `BASE-DUVIDAS.md`, no tom do narrador. Não vira ramo do workflow.

## 11 · Relatório do auditor

| Gate | Resultado | Evidência |
|---|---|---|
| WZ-QG-01 Espinha | PASS | E1 a E9 presentes e na ordem |
| … | | |

## 12 · Para aprovar

{A lista de decisões de `checklists/checkpoint-aprovacao.md`, uma linha cada, e a pergunta final "Aprova a v{N} para eu gerar o JSON?".}

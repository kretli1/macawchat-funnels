# Analisador de comprovante, pixel e CRM

Fonte, no repo Pessoal, `output/template-funil-x1/_TEMPLATE-COMPLETO-COM-CONFIGURACAO.md` (Parte 5 e Parte 12) e o briefing (seções 6, 7 e 9).

## Prompt do analisador (o mesmo em todos os `media_analyzer` do fluxo)

```
Sua única função é verificar se existe um comprovante de pagamento PIX válido.
Não responda ao cliente e não produza explicações. Não presuma informações ausentes.
Uma mensagem dizendo que pagou não substitui o comprovante.
Nunca aprove pagamentos apenas pela aparência da imagem.

Retorne exatamente uma destas saídas.

positivo, somente quando o documento estiver legível e confirmar todos os requisitos
1. é um comprovante de pagamento PIX;
2. o pagamento está concluído, efetivado ou aprovado;
3. o valor pago é acima de R$ {PISO};
4. o destinatário ou a chave PIX corresponde a {CHAVE_FORMATADA} ({CHAVE_SO_NUMEROS}) ou a {NOME_NO_BANCO};
5. a data do pagamento é de hoje ou dos últimos 3 dias.

negativo, quando qualquer requisito estiver ausente, ilegível, divergente ou quando
a mensagem não contiver um comprovante válido.
Extraia o valor pago em dados.valor.
```

- `{PISO}` fica abaixo do menor preço em teste. Com o padrão de R$ 9,90, o piso é R$ 9,00. Em workflow religioso (contribuição livre, regra 43), o piso é R$ 1,00.
- Chave de celular (regra 42): `{CHAVE_FORMATADA}` = `+55 (DDD) NNNNN-NNNN` e `{CHAVE_SO_NUMEROS}` = `+55DDDNÚMERO ou DDDNÚMERO` (o comprovante pode mostrar dos dois jeitos). Se o recebedor tem CNPJ, acrescentar "ou o CNPJ {CNPJ}", porque muito comprovante mostra o CNPJ em vez da chave.
- `{CHAVE_*}` e `{NOME_NO_BANCO}` saem da pergunta 5 e são **os mesmos** do áudio do Pix e do balão. O gate WZ-QG-15 reprova se divergirem.
- `confianca: 0.8`, `tipos: [imagem, pdf]`, `preset: pagamento`.

## Pixel

- `meta_pixel` com `evento: Purchase`, `moeda: BRL`, `valor: {{<ref do analisador>.dados.valor}}`.
- Um pixel por analisador, ligado na saída `sim`. Cada ramo do teste chega no Meta com o valor lido.
- `pixel_id` e `pixel_nome` são pedidos na fase 2.

## CRM

Um funil por produto, com o nome do produto, e **uma coluna por etapa** (decisão do dono de 14/11/2026, no padrão do funil que já roda em produção). O macaw-publisher cria pelo `criar_funil`, na ordem abaixo, com a descrição de cada coluna. A primeira é a de entrada.

| Coluna | Quando o lead entra | Descrição para o `criar_funil` |
|---|---|---|
| Novos | No primeiro contato (ação logo depois do `once`) | Chegou pela palavra-chave e recebeu o primeiro contato |
| Oferta | Na resposta ao E1, antes do sorteio de preço (`acoes_oferta`) | Respondeu o primeiro contato e vai receber a explicação e o valor |
| Entrega | Na resposta ao E3, depois de ouvir a oferta (`acoes_entrega`). Nunca antes (bug do fluxo de referência) | Aceitou o combinado e recebeu o material e a chave Pix |
| Não pagou | Depois do F16 e da espera final, sem comprovante | Recebeu tudo, passou pela cobrança inteira e não mandou comprovante |
| Front | No comprovante positivo (`acoes_cliente`) | Mandou comprovante válido do produto principal |
| Oferta Upsell 1 | No fluxo 00 do Upsell 1, 15 min depois da entrega do front | Pagou o front e está recebendo a oferta do Upsell 1 (regra 46) |
| Upsell 1 | No comprovante positivo do Upsell 1 | Comprou uma das 5 ofertas do Upsell 1 |
| Oferta Upsell 2 | No fluxo 00 do Upsell 2, 15 min depois da entrega do Upsell 1 | Comprou o Upsell 1 e está recebendo a oferta do Upsell 2 |
| Upsell 2 | No comprovante positivo do Upsell 2 | Comprou uma das 5 ofertas do Upsell 2 |

**Regra 51 (16/11/2026).** O funil nasce com as 9 colunas acima, já na criação do front, mesmo que o upsell ainda não exista. Nunca uma coluna "Upsell" só. Quem compra só o Upsell 1 fica em Upsell 1. Quem compra os dois termina em Upsell 2. As tags "Upsell 1 {Produto}" e "Upsell 2 {Produto}" nascem junto com o funil.

### Nomes no MacawChat (padrão do dono, 14/11/2026, igual ao funil de referência que já roda em produção)

`{Produto}` é o nome chiclete do mecanismo (pergunta 3 da entrada), escrito exatamente igual em tudo.

| O quê | Nome | Exemplo (produto "Método Exemplo") |
|---|---|---|
| Funil do Kanban | `{Produto}` | Método Exemplo |
| Tag do comprador do front | `Front {Produto}` | Front Método Exemplo |
| Tag do comprador do Upsell 1 | `Upsell 1 {Produto}` (era `Upsell {Produto}` até 15/11/2026) | Upsell 1 Método Exemplo |
| Tag do comprador do Upsell 2 | `Upsell 2 {Produto}` | Upsell 2 Método Exemplo |
| Tag da oferta sorteada no upsell | `AB U{N} {Produto} {V}` | AB U1 Método Exemplo A |
| Tag do preço sorteado no upsell | `Preço U{N} {Produto} {P}` | Preço U1 Método Exemplo 19,90 |
| Fluxo do front | `{Produto} - Front` | Método Exemplo - Front |
| Fluxos do upsell | `NN · {Produto} - Upsell {N}` e `NN · {Produto} - Upsell {N} · Oferta {V}`, `· Comprovante`, `· Entrega` | 00 · Método Exemplo - Upsell 1 |

Se o funil ou a tag já existe com esse nome, o squad reusa e não cria outro.

Tags, criadas com descrição pelo `criar_tag`:
- `Front {NOME DO MECANISMO}` · aplicada no comprovante positivo do front.
- `Upsell 1 {NOME DO MECANISMO}` e `Upsell 2 {NOME DO MECANISMO}` · aplicadas pelo leitor de comprovante de cada nível do upsell. O front não reserva bloco para o upsell (regra 17); o 00 do Upsell 1 dispara pela tag `Front {Produto}` e o 00 do Upsell 2 pela tag `Upsell 1 {Produto}` (regras 45 a 47).
- `AB U{N} {Produto} {V}` e `Preço U{N} {Produto} {P}` · técnicas do teste oferta × preço do upsell. Nunca em agente.

No `*gerar-json`, IDs de coluna e etiqueta que o dono não informar saem como `PREENCHER_NA_PLATAFORMA`.

## Testes que o usuário faz antes de ligar o fluxo (vão na lista de produção)

- Chave testada com um Pix real de outro banco, conferindo o nome que aparece.
- Analisador testado com comprovante bom, de outra chave, foto borrada e comprovante antigo.
- Reenviar o mesmo comprovante não pode disparar um segundo Purchase.
- Resposta em texto no meio da cobrança volta para a régua.
- Todo caminho termina em algo.

## Fora do Brasil · bloco pagamento XPAG (regra 50, 16/11/2026)

Workflow com país fora do Brasil não usa leitor de comprovante. O pagamento é o bloco `pagamento` do MacawChat, na conta XPAG do dono:

- Um bloco por fluxo de preço (`pag_{v}`), com `moeda` do país, `metodos` do país (México: SPEI e OXXO), `valor` da versão, `descricao` com o nome do produto, `escuta_dias: 2` e `mensagem: false`.
- `gerada` → os balões com os dados da cobrança, pelas variáveis do bloco (`{{pag_{v}.valor_formatado}}`, `{{pag_{v}.beneficiario}}`, `{{pag_{v}.validade}}`, `{{pag_{v}.clabe}}`, `{{pag_{v}.oxxo.referencia}}`, `{{pag_{v}.oxxo.codigo_barras}}` como link) → coluna Entrega → cobrança.
- `pago` → Pixel Purchase com `{{pag_{v}.valor_pago}}` e a moeda do país → `uma_vez_compra` → coluna Front e tag Front {Produto} → pós-venda.
- `nao_pago` → coluna Não pagou → fim. `erro` → `notify_human` com o bot pausado.
- Sem gatilho de mídia, sem fluxo Comprovante e sem integração "Análise de mídia" (a XPAG registra a venda). O agente de dúvidas nunca pede comprovante.
- Montagem · `scripts/lib/xpag.mjs` (`paraXpag`) converte o mapa padrão; `build-flowspec.mjs --xpag "<Conta XPAG>"` monta. A conta XPAG nem sempre aparece no `catalogo` do MCP: confirmar o nome com o dono ou escolher no bloco, no app.

# Esquema do export macawchat (macawchat_flow: 1)

Fonte, briefing Anexo C, conferido contra o export ao vivo de referência em `macawchat-funnels/tests/fixtures/` (46 nós, 60 conexões).

```
{ "macawchat_flow": 1, "nome": "...",
  "fluxo": { "nodes": [ { id, type: "custom", position: {x, y}, data: {...} } ],
             "edges": [ { id, source, target, sourceHandle, targetHandle: null } ] },
  "dependencias": [ { tipo: "tag"|"etapa"|"pixel"|"integracao", id, nome, funil? } ] }
```

## Tipos de nó (`data.kind`)

| kind | Campos | Saídas (`sourceHandle`) |
|---|---|---|
| `trigger` | `triggers[]` com `id`, `type` (`dm`, `media_message`), `canais`, `keyword`, `operator: contains`, `match_mode: keywords`. Também `apelidos_usados[]` e `entry_column_id` | o `id` de cada gatilho (o de palavra-chave é `t1`) |
| `once` | `period` (vazio) | `first`, `repeat` |
| `message` | `items[]`, `quickReplies: []`, `previa_recolhida: false` | `default` |
| `wait_reply` | `timeout_amount`, `timeout_unit` (`minutes`, `hours`, `days`) | `replied`, `timeout` |
| `random` | `branches[]` (`id`, `label`, `weight`), `medir_por`, `random_every_time` | o `id` de cada ramo |
| `action` | `actions[]` · `move_column` (`column_id`, `column_name`), `add_tag` (`tag_id`, `tag_name`) | `default` |
| `media_analyzer` | `tipos` (`imagem`, `pdf`), `modelo`, `preset: pagamento`, `confianca`, `instrucao`, `webhook_url`, `webhook_quando`, `rastreio_integration_id` | `sim`, `nao` |
| `meta_pixel` | `evento`, `valor` (`{{analise_N.dados.valor}}`), `moeda`, `pixel_id`, `pixel_nome` | nenhuma |
| `end` | sem `ref` | nenhuma |

## Itens de `message`

| type | Campos |
|---|---|
| `text` | `id`, `text`, `buttons: []`, `digitando_segundos` |
| `audio` | `id`, `url` (.ogg), `url_alternativa` (.m4a), `gravado: true` |
| `image` | `id`, `url` |
| `document` | `id`, `url`, `filename` (o nome que o lead vê) |
| `video` | não aparece no export de referência. O montador gera `id`, `url`. [Confirmar na plataforma] |

## Distribuição padrão dos fluxos (regra 44, 14/11/2026)

O MCP usa só os primeiros 60 blocos de um fluxo, e o workflow com teste A/B de 5 versões passa de 190. Todo workflow sobe dividido assim (`scripts/split-flowspec.mjs`):

Cada nome começa pelo nível (`NN · `), e o mesmo grupo fica no mesmo nível. Com 2 cobranças, os níveis vão de 00 a 06. O teste é fatorial (5 ângulos × 5 preços, regra 37).

| Fluxo | Dispara | O que tem |
|---|---|---|
| `00 · {Produto} - Front` | palavra-chave (`etapa_de_entrada` Novos) | uma vez, Novos, sorteio, tag `AB {Produto} {V}` |
| `01 · {Produto} - Front · Ângulo {V}` (5) | tag `AB {Produto} {V}` adicionada | E1 do ângulo, lembrete e toque, Oferta, sorteio do preço, tag `Preço {Produto} {P}` |
| `02 · {Produto} - Front · Preço R$ {P}` (5) | tag `Preço {Produto} {P}` adicionada | E3 com o preço, lembrete e toque, entrega (E4), Pix (E5) e só então a etapa Entrega |
| `{02+N} · {Produto} - Front · Cobrança {N}` | etapa Entrega (N=1) ou tag técnica `Cobrança {N} {Produto}` | F0 a F16 em partes de até 55 blocos, leitor e Pixel em cada toque, Não pagou no fim |
| `{próximo} · {Produto} - Front · Comprovante` | mídia de quem está em Entrega ou Não pagou | leitor, Pixel, Front |
| `{último} · {Produto} - Front · Pós-venda` | tag `Front {Produto}` adicionada | E8 com os presentes |

- O sorteio do ângulo fica no Front e o do preço em cada fluxo de ângulo. A conversão por ângulo, por preço e por combinação vem das tags `AB` e `Preço` (`*ler-resultado`), porque a medição por venda do sorteio não atravessa fluxos.
- Ordem de publicar · os 9 de apoio primeiro, o Front por último. Assim nenhum lead cai num fluxo em rascunho.
- Criação pela chave `MACAWCHAT_API_KEY` com `scripts/macaw-mcp.mjs` (o FlowSpec inteiro, ~95 KB, não cabe numa chamada do chat). O script recusa publicar, confirmar e colocar agente na etapa.

## Distribuição do upsell (regras 45 a 47, 15/11/2026)

O Upsell 1 e o Upsell 2 sobem cada um em 4 níveis de fluxo (`split-flowspec.mjs --modo upsell --depois <partes.json do funil anterior>`), no padrão numerado da regra 44. A numeração **continua a do funil anterior**, porque o upsell só entra depois que ele termina · front 00 a 06 → Upsell 1 de 07 a 10 → Upsell 2 de 11 a 14. Na tabela, `{I}` é o primeiro nível do upsell (último nível do funil anterior + 1). É pague primeiro: nenhum documento antes do leitor positivo.

| Fluxo | Dispara | O que tem |
|---|---|---|
| `{I} · {Produto} - Upsell {N}` (U1 07, U2 11) | U1 · tag `Front {Produto}` adicionada. U2 · tag `Upsell 1 {Produto}` adicionada | uma vez só, espera 15 min, move para `Oferta Upsell {N}`, sorteia a oferta (tag `AB U{N} {Produto} {V}`) |
| `{I+1} · {Produto} - Upsell {N} · Oferta {V}` (5) | tag `AB U{N} {Produto} {V}` adicionada | U1 a U3, sorteio do preço (tag `Preço U{N} {Produto} {P}`), U4 Pix, R1 a R4 com leitor e Pixel; no positivo, tag `Upsell {N} {Produto}` e coluna `Upsell {N}` |
| `{I+2} · {Produto} - Upsell {N} · Comprovante` | mídia de quem está em `Oferta Upsell {N}` | leitor, Pixel e a mesma tag |
| `{I+3} · {Produto} - Upsell {N} · Entrega` | tag `Upsell {N} {Produto}` adicionada | condição pela tag AB → o ebook da oferta comprada, áudio de como usar, agradecimento e a ponte U6 |

- Preços · R$ 19,90 · 29,90 · 47 · 67 · 97 em cada oferta (fatorial 5 × 5).
- Front com upsell · `split-flowspec.mjs ... --com-upsell` tira o retorno de 20 h (`resposta_retorno` e `e8_retorno`) do Pós-venda do front, para o Upsell 1 conversar sozinho.
- Ordem de publicar · em cada upsell, do maior nível para o menor (U1 · 10, 09, 08 e por último o 07), primeiro o Upsell 2 e depois o Upsell 1.

## Dois caminhos até o app (14/11/2026)

1. **Rascunho pelo MCP (padrão).** `build-flowspec.mjs` converte o `flow-spec.json` aprovado no FlowSpec do MCP (`como_montar_fluxo`), e o `macaw-publisher` cria com `criar_fluxo`. Desde a ampliação do MCP (14/11/2026, resposta ao `docs/PEDIDO-MCP-MACAWCHAT.md`) o FlowSpec cobre tudo o que o mapa padrão usa, conferido com `validar_fluxo` nos nomes reais da conta:
   - `media_analyzer` (preset `pix`, `instrucao`, `confianca`, `rastreio` = integração "Análise de mídia" do produto) e `meta_pixel` (`pixel`, `evento: Purchase`, `valor: {{analise_fN.dados.valor}}`). Não existe mais fluxo-modelo nem bloco `manter`.
   - Áudio gravado: `url` .ogg (opus) + `url_alternativa` .m4a + `gravado: true` (regra 35). PDF com `filename`.
   - Gatilho: `dm` com palavra-chave, `media_message` com `filtro: { etapas: ["Funil: Entrega", "Funil: Não pagou"] }`, `contas_fora` (as contas de WhatsApp que não são do produto) e `etapa_de_entrada` ("Funil: Novos"). Também existem os gatilhos `tag` (adicionada/removida, usado no upsell) e `etapa` (entrou na etapa).
   - Sorteio com `medir_por: venda` e `random_every_time: false`.
   - Sem ciclos: a volta "analisador não → espera" vira `goto_node`. "Analisador sim → pixel e → uma_vez_compra" vira a corrente analisador → pixel → uma_vez_compra.
   - Etapa como "Funil: Etapa" (ou id). Tag e etapa precisam existir antes.
   - Nunca ligar a "Entrada de leads" (`entrada_padrao`) de um funil: ela joga todo lead novo da conta nesse funil.
2. **Arquivo de importação (`*gerar-json`).** O formato abaixo. Com `--manifest`, as URLs entram do `midias-manifest.json`; sem ele, saem vazias.

## O que o *gerar-json faz

- `url` e `url_alternativa` vêm do `midias-manifest.json` (`--manifest`) ou ficam vazios. Áudio vai com o mesmo `.m4a` nos dois campos.
- Cada item de mídia leva `midia_id` (o id do roteiro, A01, D01, I01, V01) e a mesma informação sai em `MIDIAS.md` (nó, posição, tipo). [Confirmar na primeira importação se a plataforma aceita o campo extra sem quebrar. Se não aceitar, o `MIDIAS.md` sozinho resolve, e o campo é tirado do build.]
- IDs que dependem da conta (`column_id`, `tag_id`, `pixel_id`, `rastreio_integration_id`, `entry_column_id`) saem como `PREENCHER_NA_PLATAFORMA` quando o usuário não os informou.

## Pendências de plataforma (perguntar ao usuário, não presumir)

1. O `apelidos_usados` do export lista `escolha_1`, `horario_1`, `espera_1..3`, que não estão no fluxo. Sugere nó de botões e nó de horário. O de horário pode resolver a pausa noturna.
2. Se um segundo `random` com os mesmos ramos mantém o contato no mesmo ramo (`data/teste-preco.yaml`).
3. Se a plataforma deduplica o Purchase por contato quando o mesmo comprovante chega duas vezes. Cada analisador dispara o próprio pixel, porque o `valor` precisa citar o analisador que leu o comprovante.
4. Se o gatilho de mídia aceita filtro por etiqueta ou coluna, para não mandar imagem de quem nunca entrou no fluxo para o analisador.

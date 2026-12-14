# Desenhar Mapa

**Task ID:** `desenhar-mapa`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Desenhar Mapa |
| **status** | `pending` |
| **responsible_executor** | flow-architect |
| **execution_type** | `Agent` |
| **input** | propostas do intake, `templates/flow-spec-tmpl.json`, `data/cadencias.yaml`, `data/teste-preco.yaml` |
| **output** | seção 3 (mapa) e seção 9 do workflow, `macawchat-funnels/output/{slug}/flow-spec.json` com `aprovacao.aprovado: false` |
| **action_items** | 7 passos |
| **acceptance_criteria** | todo nó com saída, toda espera com respondeu e não respondeu, raias de preço completas |

## Passos

1. **Partir do mapa padrão.** Copiar `templates/flow-spec-tmpl.json` para `flow-spec.json`. O mapa padrão já tem E1 a E9, as 5 raias de preço, a cobrança F1 a F7 com um analisador por espera, o gatilho de mídia e o pós.
2. **Ajustar só o que o produto pede.** Mais ou menos áudios por bloco, documentos do E4, vídeo, bônus do E8. A ordem das etapas não muda.
3. **Tempos.** Aplicar `data/cadencias.yaml`. A espera de cada bloco só define quando sai o lembrete (20 min no E1, 30 no E3), e nunca é menor que a duração dos áudios mais 3 min. O toque sai 1 dia depois do lembrete. Pausa noturna entra como proposta, com o nó de horário marcado "[confirmar na plataforma]".
4. **Preço.** Se a pergunta 5 mudou os valores, trocar `variantes`. Rótulos na ordem crescente, pesos somando 100.
5. **CRM e analisador.** Colunas e tags de `data/analisador-e-crm.md` (uma coluna por etapa). Entrega só depois da resposta ao E3. Prompt do analisador com a chave e o nome da pergunta 5 e o piso abaixo do menor preço.
6. **Escrever a seção 3** como tabela nó a nó, na ordem em que o lead vive, com tipo, conteúdo, espera e para onde vai em respondeu e não respondeu.
7. **Conferir o grafo.** Rodar o build em modo de teste sobre uma cópia com `aprovacao` preenchida e textos neutros e auditar a saída. Só a checagem estrutural importa aqui. Nenhum arquivo de saída fica gravado.

## Regras do mapa

- `replied` de toda espera vai para **um** lugar só. Nada de ramo por sim, não ou dúvida (WZ-QG-20).
- Na cobrança, toda resposta vai para o analisador da própria espera e o negativo volta para a mesma espera, para a régua seguir (corrige o beco do fluxo de referência).
- Depois do F16 só espera final, coluna Não pagou e fim. F8 a F16 com o bloco de horário antes (WZ-QG-17).
- O gatilho de mídia vai para `analise_midia`, cujo negativo termina em silêncio. Quem nunca entrou no fluxo não recebe mensagem.
- Nada depois do E8. Sem grupo, sem upsell (WZ-QG-19) (o upsell é a modalidade separada `*novo-upsell`, regra 17).

## Pagamento fora do Brasil (regra 50)

País fora do Brasil · depois de preencher o mapa padrão, converter com `paraXpag` (`scripts/lib/xpag.mjs`), passando a moeda, os métodos do país e os balões com os dados da cobrança no idioma do lead (`itensDados`, com as variáveis `{{pag_{v}.…}}`). Sai o leitor, o gatilho de mídia e o Pixel por toque. Entra o bloco `pag_{v}` com o preço da versão e o Pixel no `pago`.

## Idioma (regra 48)

Copiar o `idioma` do topo do workflow para a raiz do `flow-spec.json`. Tags, colunas e nome dos fluxos continuam em pt-BR (são internos).

## Veto conditions

- Nó sem saída, espera sem timeout, nó solto → conserta antes de passar.
- Sorteio fora da posição (logo depois do Novos, antes do E1) ou ramo sem E1 próprio → move (WZ-QG-28).
- Coluna Entrega antes da resposta à oferta → move.
- `flow-spec.json` com `aprovacao.aprovado: true` nesta fase → volta para false.

## Output example

```
| 7 | resposta_e2 | wait_reply | 30 min | sorteio_preco | lembrete_e2 |
| 8 | sorteio_preco | random | A 9,90 · B 19,90 · C 29,90 · D 39,90 · E 49,90, 20% cada, por venda, fixo por contato | | | |
| 9 | e3_oferta_{a..e} | message | oferta da variante | | resposta_e3_{v} | |
```

## Completion criteria

- [ ] Seção 3 completa, na ordem do lead
- [ ] `flow-spec.json` válido no `build-macawchat.mjs` quando `aprovacao` é preenchida (sem erro de conexão)
- [ ] Seção 9 com prompt do analisador preenchido

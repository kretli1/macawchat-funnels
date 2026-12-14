# Subir para o MacawChat (rascunho para aprovação)

**Task ID:** `subir-macawchat`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Subir para o MacawChat |
| **status** | `pending` |
| **responsible_executor** | macaw-publisher |
| **execution_type** | `Hybrid` (`scripts/build-flowspec.mjs` + MCP do MacawChat) |
| **input** | `flow-spec.json` aprovado, `midias-manifest.json`, `BASE-DUVIDAS.md`, a conta de WhatsApp, o pixel e a integração do produto (decididos no checkpoint) |
| **output** | os 10 fluxos em rascunho no app (distribuição padrão, regra 44), `output/{slug}/flowspec.json`, `output/{slug}/fluxos/`, `MACAW.md` |
| **action_items** | 8 passos |
| **acceptance_criteria** | rascunho com o teste de 5 versões, leitor e Pixel, mídia toda com URL, `falta_para_publicar` vazio ou explicado, nada publicado |

Desde a ampliação do MCP (14/11/2026) o FlowSpec cria tudo: leitor de comprovante, Pixel, áudio gravado, nome do PDF, filtro do gatilho de mídia, etapa de entrada e sorteio medido por venda. O fluxo nasce direto pelo `criar_fluxo`, sem fluxo-modelo.

## Passos

1. **Conta.** `minha_conta` (plano, permissões) e `catalogo` (funis, etapas, tags, fluxos, **pixels, integrações de pagamento e contas** com id e nome).
2. **Recursos do produto.** Confirmar pelo catálogo os três nomes decididos no checkpoint: a **conta** de WhatsApp do narrador, o **pixel** e a **integração** "Análise de mídia" que registra a venda. Se a conta ou o pixel não existem, parar e pedir ao dono (são criados no app). A **integração** é só do produto (regra 49): `criar_integracao_de_pagamento` com o nome "Análise de mídia: {Produto}" (front e upsell usam a mesma; rodar de novo não duplica). Se a do produto já existe com outro nome, renomear com `editar_integracao_de_pagamento`. O nome devolvido vai no `--rastreio` do passo 4.
3. **Funil e tags do produto.** Se não existem, `criar_funil` com o **nome exato do produto** (padrão em `data/analisador-e-crm.md → Nomes no MacawChat`) e as 9 colunas, uma por etapa, na ordem e com a descrição de `data/analisador-e-crm.md` (Novos, Oferta, Entrega, Não pagou, Front, Oferta Upsell 1, Upsell 1, Oferta Upsell 2, Upsell 2; regra 51, uma coluna para cada upsell, nunca "Upsell" só). `criar_tag` "Front {Produto}", "Upsell 1 {Produto}" e "Upsell 2 {Produto}", cada uma com descrição, e as 5 tags técnicas do teste A/B "AB {Produto} A" a "AB {Produto} E" (descrição: "Entrou na versão X do teste A/B do front. Não usar em agente."). Se já existem com esse nome, reusar. **Nunca ligar a "Entrada de leads"** do funil (`editar_etapa → entrada_padrao`): isso joga todo lead novo da conta nesse funil. O lead entra pela `etapa_de_entrada` do gatilho.
4. **Montar.** `node macawchat-funnels/scripts/build-flowspec.mjs macawchat-funnels/output/{slug}/flow-spec.json --manifest macawchat-funnels/output/{slug}/midias-manifest.json --out macawchat-funnels/output/{slug}/flowspec.json --funil "{Funil}" --pixel "{Pixel}" --rastreio "{Integração}" --conta "{Conta}" --contas "{todas as contas do catalogo, separadas por |}"`
   O gatilho sai com a palavra-chave, `etapa_de_entrada` em "{Funil}: Novos", `contas_fora` com as outras contas, e o gatilho de mídia filtrado para quem está em Entrega ou Não pagou.
5. **Dividir.** O MCP usa só os **primeiros 60 blocos** de um fluxo (14/11/2026, fora do manual), e o workflow com A/B de 5 versões passa de 190. `node scripts/split-flowspec.mjs output/{slug}/flowspec.json --out output/{slug}/fluxos` gera os fluxos encadeados pelos gatilhos de tag e de etapa: Front (sorteio do ângulo), Ângulo A a E (E1 e sorteio do preço), Preço R$ 9,90 a 49,90 (oferta, entrega e Pix), Cobrança 1..N, Comprovante e Pós-venda, cada um com o número do nível na frente do nome (00 Front, 01 Ângulos, 02 Preços, 03 em diante uma Cobrança por nível, depois Comprovante e Pós-venda). O teste é fatorial, 5 ângulos × 5 preços (regra 37). Texto, tempo e ordem não mudam. Só a etapa Entrega passa a ser aplicada depois do Pix. Crie antes as tags técnicas de `fluxos/partes.json` (`Preço {Produto} {P}` e `Cobrança {N} {Produto}`).
6. **Validar e criar.** Com a chave `MACAWCHAT_API_KEY` (na conta de outro usuário, `--conta <slug>` em todo comando, que usa `MACAWCHAT_API_KEY__<SLUG>`; ver "Contas de outros usuários" no CLAUDE.md do squad), `node scripts/macaw-mcp.mjs criar-fluxo <arquivo> --validar` em cada parte e depois `criar-fluxo <arquivo> --pasta <id>` (rascunho). O FlowSpec inteiro não cabe numa chamada do chat. O script nunca publica nem confirma.
7. **Conferir.** `ler_fluxo` → nenhum bloco `manter` e `falta_para_publicar`.
7b. **Agentes.** `tasks/criar-agentes.md`: agente `{Produto} - Dúvidas` com a `BASE-DUVIDAS.md` na base, e `{Produto} - Cobrança` se aprovado no checkpoint, os dois em rascunho.
8. **Entregar.** `MACAW.md` com a tabela dos fluxos (nome, gatilho, link) e a ordem de publicar (apoio antes do Front), o link, a contagem de blocos e mídias, os 5 ramos do teste (ângulo e preço), conta, pixel e integração usados, `falta_para_publicar`, as notas do build e os testes que o dono faz antes de ligar (chave, leitor, duplicidade, régua). Mostrar o link ao dono e parar.

Para mudar um rascunho que já existe: `ler_fluxo` (guarda a `versao`), remontar no passo 4 e `editar_fluxo` com a mesma `versao`. Recusa por versão → ler de novo.

## Upsell

O front aplica a tag "Front {Nome do Mecanismo}". O fluxo de upsell (fora do escopo do front, regra 17) começa pelo gatilho `tag` com essa tag (`evento: adicionada`), e aplica "Upsell 1 {Nome do Mecanismo}" + coluna Upsell 1 no comprovante dele. O Upsell 2 aplica "Upsell 2 {Nome do Mecanismo}" + coluna Upsell 2, então quem compra os dois termina em Upsell 2 (regra 51).

## Idioma (regra 48)

Antes de criar o rascunho, `build-flowspec.mjs` precisa passar sem erro de idioma (texto fixo em pt num workflow em outro idioma, ou linha `_pt-BR:`).

**Fora do Brasil (regra 50).** O `flow-spec.json` já vem no modelo XPAG (`moeda.codigo` e blocos `pag_{v}`). No passo de montar, troque `--rastreio` por `--xpag "<Conta XPAG>"` (a conta conectada em Integrações > Cobranças; se o `catalogo` não listar, confirme o nome com o dono). Não existe fluxo Comprovante nem integração "Análise de mídia" para criar. No checkpoint 2, o dono faz um pagamento real de valor baixo por cada método (no México, SPEI e OXXO), com a lead parada também na cobrança, para confirmar que a saída `pago` leva ao pós-venda.

## Veto conditions

- `publicar_fluxo`, `confirmar_acao` ou qualquer ação que pede confirmação sem o "sim" do dono no momento → VETO.
- Ligar a "Entrada de leads" de um funil → VETO.
- FlowSpec recusado pelo build → não envia, corrige a causa.

## Output example

```
Rascunho · https://app.macawchat.com/automacoes/{id}
130 blocos · 5 versões (A a E) · 38 áudios gravados, 5 PDFs, 6 imagens
Conta {narrador} · pixel {pixel} · leitor registra venda em {integração}
Falta para publicar · nada
Antes de ligar · Pix de teste, comprovante bom e ruim no leitor, reenvio do mesmo comprovante
```

## Completion criteria

- [ ] Fluxos na distribuição padrão (regra 44, WZ-MU-12), cada um com `compila: true`
- [ ] Rascunho no app com o link no `MACAW.md`
- [ ] Nada publicado

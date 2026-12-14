# Novo Upsell (Upsell 1 e Upsell 2)

**Task ID:** `novo-upsell`
**Pattern:** WZ-TP-001 (Task Anatomy)
**Version:** 1.0.0
**Governance Protocol:** `squad-creator/protocols/ai-first-governance.md`

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Novo Upsell |
| **status** | `pending` |
| **responsible_executor** | funnels-chief |
| **execution_type** | `Hybrid` (agentes escrevem e produzem, o dono aprova em 4 checkpoints) |
| **input** | `{slug}` de um front **aprovado** (`output/{slug}/flow-spec.json` com `aprovacao.aprovado: true`), o workflow do front, o `producao.json` e o `BASE-DUVIDAS.md` dele |
| **output** | `output/{slug}/upsell/ESCADA.json`, `output/{slug}/upsell-1/` e `output/{slug}/upsell-2/` (cada um com `WORKFLOW-ZAP-{SLUG}-U{N}-v{K}.md`, `flow-spec.json`, `producao.json`, `ebooks/`, `audios/`, `fluxos/`, `MACAW.md`) |
| **action_items** | 12 passos em 4 checkpoints |
| **acceptance_criteria** | gates WZ-QG em PASS (com os do upsell, WZ-QG-33 a 36), WZ-EB e WZ-MU em PASS, os fluxos em rascunho no app |

## Overview

Monta os dois níveis de upsell de uma vez, a partir do front aprovado (regras 17, 45, 46 e 47). É **pague primeiro**: oferta, Pix, cobrança, comprovante, entrega na hora, agradecimento e ponte. Espinha em `data/espinha-upsell.yaml`, escada em `data/escada-upsell.md`.

| Nível | Recebe | Começa |
|---|---|---|
| Upsell 1 | quem pagou o front | 15 min depois da entrega do front (tag `Front {Produto}`) |
| Upsell 2 | só quem comprou o U1 | 15 min depois da entrega do U1 (tag `Upsell 1 {Produto}`) |

Cada nível · 5 ofertas (produtos diferentes) × 5 preços (R$ 19,90 · 29,90 · 47 · 67 · 97), fatorial como a regra 37.

## Passos

### Checkpoint 0 · Escada

1. **Escada** · `intake-strategist` roda `tasks/propor-escada-upsell.md`. Lê o front aprovado, `docs/aprendizados.md` e `docs/biblioteca-funis/`. Saída, `output/{slug}/upsell/ESCADA.json` com o front e os 10 produtos (nome, benefício, promessa, por que complementa).
2. **Conferir** · `node macawchat-funnels/scripts/check-escada.mjs output/{slug}/upsell/ESCADA.json` (WZ-QG-33). O `diamand-reviewer` confere se cada promessa está acima da do front (WZ-QG-35).
3. **Parar** · o chief mostra a tabela dos 10 ao dono. Só segue com o "sim", que vira `aprovacao.aprovado: true` no `ESCADA.json`.

### Checkpoint 1 · Copy

4. **Mapa** · `flow-architect` monta o `flow-spec.json` de cada nível a partir de `templates/flow-spec-upsell-tmpl.json` (5 ofertas, sorteio do preço dentro de cada uma, R1 a R4, leitor e Pixel em cada toque, entrega só depois do comprovante).
5. **Roteiro** · `audio-scriptwriter` (U1, U2, U3, U5), `pix-closer` (U4, R1 a R4) e `text-writer` (balões), no `templates/workflow-upsell-tmpl.md`. Nome + benefício em toda menção ao produto. Preço só no texto.
6. **Auditoria** · `workflow-auditor` roda os gates, com WZ-QG-34 (pague primeiro) e WZ-QG-36 (24 h).
7. **Revisão Diamand** · `diamand-reviewer` roda `tasks/revisar-diamand.md` em cada nível: Power Combo por oferta, promessa acima da do front, nome + benefício. Sai a v{K+1}.
8. **Parar** · checkpoint 1 com `checklists/checkpoint-aprovacao.md`, U1 e U2 lado a lado, com a estimativa de custo de áudio.

### Checkpoint 2 · Mídia

9. **Produção** · `*produzir-tudo` em cada nível: `gen-audios.mjs` (.ogg gravado, regra 35) e `revisar-audios.mjs`; `ebook-author` + `ebook-designer` fazem **1 ebook por produto** (10 no total, até 20 páginas, design system do front); `upload-supabase.mjs`. Parar para o dono ouvir uma amostra e ver os PDFs.

### Checkpoint 3 · App

10. **Montar** · `node macawchat-funnels/scripts/build-flowspec.mjs output/{slug}/upsell-{N}/flow-spec.json --tipo upsell --nivel {N} --manifest ... --pixel ... --rastreio ... --conta ...`.
11. **Dividir e subir** · `split-flowspec.mjs output/{slug}/upsell-{N}/flowspec.json --modo upsell --depois <partes.json do funil anterior> --out output/{slug}/upsell-{N}/fluxos` (U1 com `--depois output/{slug}/fluxos/partes.json`, U2 com `--depois output/{slug}/upsell-1/fluxos/partes.json`). A numeração continua a do funil anterior · com o front em 00 a 06, o Upsell 1 sai 07 `{Produto} - Upsell 1`, 08 `· Oferta A a E`, 09 `· Comprovante`, 10 `· Entrega`, e o Upsell 2 de 11 a 14. No front, refazer com `split-flowspec.mjs ... --com-upsell` (tira o retorno de 20 h do pós-venda) e editar o rascunho do Pós-venda. Criar antes as colunas `Oferta Upsell N` e `Upsell N` e as tags de `fluxos/partes.json`. `macaw-mcp.mjs criar-fluxo --validar` em cada parte e depois `criar-fluxo --pasta <id>`.
12. **Entregar** · `MACAW.md` de cada nível com a tabela dos fluxos e a ordem de publicar (03, 02, 01 e por último o 00; o U2 antes do U1). Parar. Publicar é do dono.

## Idioma (regra 48)

O upsell herda o `idioma` do flow-spec do front e não pergunta de novo. Tudo o que o lead vê, ouve ou lê sai nesse idioma, com a tradução `_pt-BR:` no workflow do upsell.

## Veto conditions

- Front sem aprovação → não começa.
- `ESCADA.json` sem `aprovacao.aprovado: true` → nenhuma copy é escrita.
- Produto ou promessa repetida entre front, U1 e U2 → volta ao passo 1 (WZ-QG-33).
- Qualquer material antes do comprovante, ou preço dentro de áudio → volta ao bloco (WZ-QG-34).
- Produto citado sem nome + benefício, ou promessa igual ou mais fraca que a do front → volta à revisão Diamand (WZ-QG-35).
- Cobrança passando de 24 h desde o último comprovante → volta ao `pix-closer` (WZ-QG-36).
- O squad nunca publica nem confirma ação no MacawChat.

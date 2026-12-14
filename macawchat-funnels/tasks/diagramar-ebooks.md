# Diagramar Ebooks

**Task ID:** `diagramar-ebooks`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Diagramar Ebooks |
| **status** | `pending` |
| **responsible_executor** | ebook-designer |
| **execution_type** | `Worker` (`scripts/build-ebooks.mjs`) com conferência do agente |
| **input** | `ebooks/md/*.md`, `design-system/`, `producao.json` e `imagens/CAPA-{id}.png` (capa de revista, regra 53) |
| **output** | `output/{slug}/ebooks/pdf/{Titulo}.pdf` e `ebooks/pdf/ebooks.json` |
| **action_items** | 4 passos |
| **acceptance_criteria** | 5 PDFs A5 com capa, sumário e página numerada, `checklists/ebooks.md` em PASS |

## Passos

1. **Dependências** (uma vez por máquina): `npm install --prefix macawchat-funnels`. Usa o Chrome ou o Edge já instalados, não baixa navegador.
2. **Capas (regra 53).** Foto da expert com o produto por livro em `capas/{id}.jpg` (Google Flow, referência na foto de perfil do WhatsApp do funil), campos `capa_revista`, `capa_foto`, `capa_chamadas` e `capa_tema` no `producao.json`, e `node macawchat-funnels/scripts/build-capas.mjs macawchat-funnels/output/{slug}/producao.json --previa <pasta>`. Mostrar a prévia ao dono.
3. **Diagramar.** `node macawchat-funnels/scripts/build-ebooks.mjs macawchat-funnels/output/{slug}/producao.json --out macawchat-funnels/output/{slug}/ebooks/pdf --html`
4. **Conferir** cada `.html` no navegador (é o mesmo layout do PDF): capa com título legível sobre a imagem, sumário, capítulo abrindo página, tabela e caixa sem quebrar no meio, imagem no lugar. Ajuste no markdown (`<!-- quebra -->`) ou em `design-system/ebook.css`, e rodar de novo. Apagar os `.html` no fim (ou rodar sem `--html`).

## Idioma (regra 48)

build-ebooks.mjs usa `producao.json → idioma.codigo` no `<html lang>` (hifenização e aspas) e `rotulos.sumario` no sumário. Fora do português, sem `rotulos.sumario` ele para com erro (WZ-EB-13).

## Veto conditions

- Ebook sem capa → pedir a capa ao media-producer.
- Nome do PDF diferente do título aprovado → corrige o título em `producao.json`.

## Completion criteria

- [ ] 5 PDFs em `ebooks/pdf/` e `ebooks.json` com o id de cada um

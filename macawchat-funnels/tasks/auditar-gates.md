# Auditar Gates

**Task ID:** `auditar-gates`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Auditar Gates |
| **status** | `pending` |
| **responsible_executor** | workflow-auditor |
| **execution_type** | `Hybrid` (scripts + leitura) |
| **input** | o workflow da fase 1 completo, `flow-spec.json`, `lexicos/{slug}.json` |
| **output** | seção 11 do workflow (tabela dos 37 gates com PASS ou FAIL e evidência) |
| **action_items** | 4 passos |
| **acceptance_criteria** | os 37 gates de `checklists/gates-workflow.md` avaliados, nenhum em FAIL na entrega |

## Passos

1. **Scripts.**
   - `node macawchat-funnels/scripts/check-agnostico.mjs macawchat-funnels/output/{slug}/ --atual {slug}` (WZ-QG-11 e a parte automática do 24)
   - Montar o `flow-spec.json` numa cópia temporária com `aprovacao` preenchida e auditar a saída com `audit-macawchat.mjs --genero {público}`, para pegar as checagens estruturais (WZ-QG-06, 07, 10, 15 a 19, 23) antes da aprovação. A cópia não é entregue.
2. **Leitura.** Os gates `manual` da tabela, bloco a bloco, com o trecho como evidência.
3. **Devolver.** Cada FAIL vai ao dono da coluna "Dono do conserto", com o bloco e o trecho. Depois do conserto, roda de novo só os gates afetados e os que dependem deles.
4. **Registrar** a tabela final na seção 11.

## Idioma (regra 48)

Rodar o WZ-QG-37: linha "Idioma ·", toda fala no idioma, tradução `_pt-BR:` abaixo de cada fala fora do português, nada de texto fixo do template em português e, fora do português, cobrança e lembretes sem valor falado (lido pela tradução).

## Veto conditions

- Entregar com gate em FAIL → proibido.
- Marcar PASS sem evidência → proibido. Toda linha tem bloco e trecho, ou o resultado do script.
- Rodar só os scripts e pular a leitura → proibido. Loop, dor funda do E1, linha de segurança e tom só se veem lendo.

## Output example

```
| WZ-QG-02 Loop | PASS | abre no A02 ("o que ninguém explica é a hora em que se faz"), fecha no A05 ("lembra do detalhe...") |
| WZ-QG-10 Valor fora do lugar | FAIL → PASS | F4 dizia "um minuto e o valor tá pago", trocado por "um minuto e tá tudo certo" |
| WZ-QG-11 Agnóstico | PASS | check-agnostico.mjs LIMPO, 3 arquivos contra 2 nichos |
```

## Completion criteria

- [ ] 24 linhas na seção 11
- [ ] Nenhum FAIL em aberto
- [ ] Saída dos scripts citada

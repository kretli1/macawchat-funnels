# Refazer Bloco

**Task ID:** `refazer-bloco`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Refazer Bloco |
| **status** | `pending` |
| **responsible_executor** | funnels-chief (delega ao dono do bloco) |
| **execution_type** | `Hybrid` |
| **input** | `{id}` do bloco (ex. E3, F6, A04), o pedido de ajuste do usuário e o workflow v{N} |
| **output** | `WORKFLOW-ZAP-{SLUG}-v{N+1}.md` com o bloco reescrito e o resto igual |
| **action_items** | 5 passos |
| **acceptance_criteria** | só o bloco pedido mudou, gates afetados em PASS, nova versão gravada |

## Passos

1. **Identificar o bloco** e o dono (áudio → audio-scriptwriter, texto → text-writer, Pix e cobrança → pix-closer, mapa → flow-architect, entregáveis → deliverables-producer).
2. **Reescrever** só o bloco, mantendo a função da etapa e o que os blocos vizinhos esperam (loop, pergunta, valor).
3. **Propagar o que é obrigatório.** Se mudou o E3, as 5 variantes mudam juntas. Se mudou o nome ou um fato do narrador, a lista de troca muda. Se entrou mídia nova, a lista de produção e o `flow-spec.json` mudam.
4. **Auditar** os gates do bloco e os que dependem dele (`tasks/auditar-gates.md`, passo 3).
5. **Gravar v{N+1}** com uma linha no topo dizendo o que mudou. A v{N} fica. A aprovação anterior, se havia, cai.

## Idioma (regra 48)

O bloco refeito sai no idioma do workflow, com a tradução `_pt-BR:` abaixo de cada fala fora do português.

## Veto conditions

- Mexer em bloco que não foi pedido → desfaz.
- Pedido que quebra regra inegociável (ex. desconto na cobrança, grupo no pós) → o chief explica a regra e oferece a alternativa, não aplica.
- Sobrescrever a versão anterior → proibido.

## Output example

```
v3 · refeito o E1 a pedido do usuário (dor funda mais curta). E3 a E9 iguais à v2.
Gates rodados de novo · WZ-QG-04, 06, 07, 08, 24 · PASS
```

## Completion criteria

- [ ] Nova versão gravada, anterior preservada
- [ ] Linha de mudança no topo
- [ ] Gates afetados em PASS

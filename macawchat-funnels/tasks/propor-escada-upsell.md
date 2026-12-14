# Propor Escada de Upsell

**Task ID:** `propor-escada-upsell`
**Pattern:** WZ-TP-001 (Task Anatomy)
**Version:** 1.0.0

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Propor Escada de Upsell |
| **status** | `pending` |
| **responsible_executor** | intake-strategist (com o diamand-reviewer conferindo a promessa) |
| **execution_type** | `Agent` |
| **input** | o workflow aprovado do front (`output/{slug}/WORKFLOW-ZAP-{SLUG}-v{N}.md`), o `producao.json` (ebooks do front), `docs/aprendizados.md`, `docs/biblioteca-funis/` |
| **output** | `output/{slug}/upsell/ESCADA.json` e a tabela do checkpoint 0 |
| **action_items** | 6 passos |
| **acceptance_criteria** | `check-escada.mjs` sem erro e WZ-QG-33 e WZ-QG-35 em PASS |

## Passos

1. **Ler o front.** Público, dor, mecanismo, promessa principal, o que os 5 ebooks do front já entregam e o tom do público (`data/tom-por-publico.yaml`).
2. **Listar o que fica em aberto** depois do front (`data/escada-upsell.md` · "Como achar um produto complementar"). No mínimo 15 candidatos.
3. **Escolher o Upsell 1** · 5 produtos que complementam o front, cada um com uma dor ou uma porta diferente.
4. **Escolher o Upsell 2** · 5 produtos que complementam o front e o U1, um degrau acima.
5. **Escrever cada produto** com `nome`, `beneficio` (agressivo, regra 47), `promessa` (a principal, em uma frase, para o check de repetição) e `complementa` (por que esse produto faz sentido depois do anterior). A promessa sempre mais forte que a do front.
6. **Conferir e gravar** · `node macawchat-funnels/scripts/check-escada.mjs output/{slug}/upsell/ESCADA.json`. Repetição → troca o produto e roda de novo. `aprovacao.aprovado` fica `false` até o dono dizer sim.

## Idioma (regra 48)

Nome e benefício de cada produto da escada no idioma do lead, com a tradução em pt-BR ao lado para o dono aprovar no checkpoint 0.

## Veto conditions

- Produto igual ou quase igual ao front ou a outro da escada.
- Promessa mais fraca ou igual à do front.
- Produto que não cabe num ebook de até 20 páginas com um primeiro passo para hoje.
- Promessa que fere as 4 linhas de segurança (regras 11, 13 e 14).

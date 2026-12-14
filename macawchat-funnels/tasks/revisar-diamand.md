# Revisar Diamand (versão agressiva antes do checkpoint)

**Task ID:** `revisar-diamand`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Revisar Diamand |
| **status** | `pending` |
| **responsible_executor** | diamand-reviewer |
| **execution_type** | `Agent` |
| **input** | `WORKFLOW-ZAP-{SLUG}-v{N}.md` auditado, `flow-spec.json`, `aiox-ad-writer/agents/sexy-canvas-writer.md`, `aiox-ad-writer/data/sexy-canvas-kb.md`, `docs/aprendizados.md`, `data/guia-voz-v4.md` |
| **output** | `WORKFLOW-ZAP-{SLUG}-v{N+1}.md` com a seção "Revisão Diamand", o Mapa Sexy Canvas por bloco e a lista do que mudou; `flow-spec.json` com os textos novos |
| **action_items** | 7 passos |
| **acceptance_criteria** | 5 combos diferentes nos 5 ângulos, todo bloco de venda com mapa, nenhum item da linha de segurança, gates estruturais em PASS de novo |

Regras 38 e 39 (14/11/2026). Roda no passo 1.9 do `*novo-workflow`, depois do auditor e antes do checkpoint, para o dono aprovar já a versão agressiva. Também roda avulsa (`*revisar-diamand`) sobre qualquer versão.

## Passos

1. **Carregar a lente.** Ler inteiros o `sexy-canvas-writer.md` e o `sexy-canvas-kb.md` do `aiox-ad-writer`, e o `docs/aprendizados.md` deste squad.
2. **Arquétipo do narrador.** Um só, pelo público e pelo narrador da entrada.
3. **5 combos.** Um Power Combo por ângulo (A a E), cada um dividindo no máximo 1 gatilho com outro. Se houver combo vencedor com esse público em `docs/aprendizados.md`, ele entra numa versão. Registrar na tabela "Revisão Diamand".
4. **Reescrever, bloco a bloco.**
   - **E1 (5 versões):** o gancho pelo gatilho do combo, a dor funda com o inimigo nomeado, o troféu, e o "posso te mandar aqui?" carregado de desejo.
   - **E3:** a promessa no máximo antes do preço, com a segurança vinda de "você recebe tudo antes".
   - **E4:** a revelação como prêmio.
   - **E5:** o Pix como o passo do troféu.
   - **Cobrança F1 a F16:** um gatilho dominante por toque (DIA-H03).

   Falas no padrão do v4 (tags, reticências, MAIÚSCULA de ênfase, valor por extenso).
5. **Mapa Sexy Canvas.** No fim de cada bloco reescrito, os gatilhos ativados com o trecho que ativa cada um e as camadas cobertas.
6. **Linha de segurança.** Reler tudo atrás dos 4 itens (gate WZ-QG-22). Achou, reescreve mantendo o gatilho (ver o `diamand-reviewer → linha_de_seguranca`). O resto fica como está, sem amaciar.
7. **Devolver ao auditor.** O workflow-auditor roda de novo os gates estruturais (valor fora do lugar, uma pergunta, par áudio e texto, último é último, v4) e o `check-agnostico`. FAIL estrutural volta para o diamand-reviewer, que conserta sem perder o gatilho.

## Idioma (regra 48)

Os gatilhos entram no idioma do lead, com expressões nativas. Nada de traduzir frase de efeito do português. Ao reescrever uma fala, atualizar a tradução `_pt-BR:` de baixo.

## Veto conditions

- Item da linha de segurança → reescreve.
- Dois ângulos com o mesmo combo → refaz o passo 3.
- Estrutura mudada → desfaz.

## Output example

```
## Revisão Diamand
Arquétipo · The Caregiver (narradora de 66 anos, voz de quem já passou por isso)
| Versão | Ângulo | Power Combo | Gatilho do gancho |
| A | a cena da dor no dia a dia | Wrath + Love (The Avenger) | WRATH · "o que te venderam" |
| B | o que já tentou e não resolveu | Greed + Curiosity (The Hunter) | GREED · o dinheiro jogado fora |
...
E1-A · Mapa · WRATH ("o que te venderam por anos"), LOVE ("pela sua neta") · camadas: inimigo, troféu
```

## Completion criteria

- [ ] v{N+1} com a tabela de combos e o mapa por bloco
- [ ] Linha de segurança conferida
- [ ] Auditor estrutural em PASS

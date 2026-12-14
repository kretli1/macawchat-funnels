# Gerar JSON (fase 2)

**Task ID:** `gerar-json`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Gerar JSON |
| **status** | `pending` |
| **responsible_executor** | json-assembler |
| **execution_type** | `Worker` (script) com conferência do agente |
| **input** | workflow aprovado (v{N}), `flow-spec.json`, IDs da conta (pixel, colunas, etiqueta, integração do analisador) e link do bônus |
| **output** | `macawchat-funnels/output/{slug}/{slug}.macawchat.json`, `MIDIAS.md`, `AUDITORIA-{slug}-{aaaa-mm-dd}.md` |
| **action_items** | 6 passos |
| **acceptance_criteria** | build sem erro, mídia vazia, auditoria sem ALTO |

## Pré-condição (bloqueante)

Aprovação explícita registrada no topo do workflow **e** em `flow-spec.json` (`aprovacao.aprovado: true`, `por`, `em`, `versao_workflow`), conforme `checklists/checkpoint-aprovacao.md`. O script recusa o spec sem isso.

## Passos

1. **Pedir só o que é da conta** e ainda não veio. Pixel, IDs das colunas Novos, Em conversa, Oferta, Entrega, Não pagou e Front, ID da tag Front, integração do analisador e link do bônus. O que o usuário não tiver agora sai como `PREENCHER_NA_PLATAFORMA`.
2. **Transpor o texto aprovado** para o `flow-spec.json`, campo a campo, sem reescrever nada. Cada `{CAMPO}` do template vira o texto da versão aprovada.
3. **Montar.**
   `node macawchat-funnels/scripts/build-macawchat.mjs macawchat-funnels/output/{slug}/flow-spec.json --out macawchat-funnels/output/{slug}/{slug}.macawchat.json --midias macawchat-funnels/output/{slug}/MIDIAS.md`
4. **Auditar o que saiu.**
   `node macawchat-funnels/scripts/audit-macawchat.mjs macawchat-funnels/output/{slug}/{slug}.macawchat.json --genero {público} --out macawchat-funnels/output/{slug}/AUDITORIA-{slug}-{aaaa-mm-dd}.md`
   ALTO no relatório → corrige no `flow-spec.json` e monta de novo. O texto aprovado não muda sem `*refazer-bloco`.
5. **Conferir à mão** que toda mídia tem `midia_id` e linha no `MIDIAS.md`, que a contagem de nós por raia bate com o mapa, e que nenhum `url` ficou preenchido.
6. **Entregar** os três arquivos e a lista do que o usuário ainda preenche na plataforma.

## Idioma (regra 48)

O JSON de importação leva os textos no idioma do lead e nunca a linha `_pt-BR:`.

## Veto conditions

- Sem aprovação registrada → não roda (WZ-QG-14).
- URL de mídia preenchida → o script recusa (WZ-QG-14).
- Texto diferente do aprovado → volta ao passo 2.
- Auditoria com ALTO → não entrega.

## Output example

```
OK · 108 nós · 149 conexões · 28 campo(s) PREENCHER_NA_PLATAFORMA · macawchat-funnels/output/{slug}/{slug}.macawchat.json
(números do mapa padrão sem nenhum ID de conta informado. Cada ID informado tira um PREENCHER)
Auditoria · 0 ALTO · 1 MÉDIO (gatilho de mídia sem filtro, pendência de plataforma) · 0 BAIXO
```

## Completion criteria

- [ ] JSON, `MIDIAS.md` e relatório gravados
- [ ] Zero ALTO na auditoria
- [ ] Pendências de plataforma listadas para o usuário (`data/esquema-macawchat.md`)

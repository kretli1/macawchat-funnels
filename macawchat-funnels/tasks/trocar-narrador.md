# Trocar Narrador

**Task ID:** `trocar-narrador`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Trocar Narrador |
| **status** | `pending` |
| **responsible_executor** | deliverables-producer |
| **execution_type** | `Hybrid` (o especialista confirma os fatos) |
| **input** | `{nome}` do especialista parceiro, os fatos reais dele, a lista de troca do workflow |
| **output** | `WORKFLOW-ZAP-{SLUG}-v{N+1}.md` com o nome trocado e `TROCA-NARRADOR-{aaaa-mm-dd}.md` com os áudios a regravar |
| **action_items** | 5 passos |
| **acceptance_criteria** | nome fictício zerado, cada fato pessoal confirmado ou cortado |

## Passos

1. **Ler a lista de troca** (seção 8 do workflow).
2. **Pedir ao usuário** os fatos reais do especialista para cada fato pessoal da lista (idade, história, tempo de uso, números). Fato sem equivalente real é cortado, nunca mantido.
3. **Trocar** o nome em todo áudio, balão e PDF da lista. Reescrever as frases cujo fato mudou, mantendo a função do bloco.
4. **Listar a regravação.** Todo 🎙️ que mudou, com id, texto novo e a voz. A voz clonada do especialista entra no lugar da voz fictícia.
5. **Atualizar** a lista de produção, os pedidos de mídia de autoridade (agora com fotos dele) e o léxico (`lexicos/{slug}.json`). Rodar os gates WZ-QG-12, 21, 22 e 24. Se o JSON já existia, o usuário roda `*gerar-json` de novo depois de aprovar a nova versão.

## Idioma (regra 48)

O nome e os fatos do novo narrador entram no idioma do workflow; os áudios a regravar saem no mesmo idioma e com a mesma voz do idioma.

## Veto conditions

- Fato pessoal mantido sem confirmação do especialista → proibido.
- Credencial (médico, título) usada sem o especialista autorizar → proibido.
- Promessa que o especialista não faria → corta (WZ-QG-22).

## Output example

```
| A01 | "Oi, aqui é {nome fictício}..." → "Oi, aqui é Dr. {nome real}..." | regravar |
| A03 | "vinte anos fazendo isso" → cortado (sem equivalente confirmado) | regravar |
Total · 11 áudios a regravar, 4 balões e 2 PDFs alterados
```

## Completion criteria

- [ ] Nenhuma ocorrência do nome fictício
- [ ] Lista de regravação entregue
- [ ] Gates 12, 21, 22 e 24 em PASS

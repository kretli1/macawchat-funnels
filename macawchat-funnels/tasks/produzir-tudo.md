# Produzir Tudo (fases 2 a 4)

**Task ID:** `produzir-tudo`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Produzir Tudo |
| **status** | `pending` |
| **responsible_executor** | funnels-chief |
| **execution_type** | `Hybrid` (agentes + scripts + MCP) |
| **input** | workflow aprovado (v{N}) com custo aprovado, `flow-spec.json` com `aprovacao`, pasta opcional de ebooks prontos, fotos reais pedidas em `midia-extra/` |
| **output** | ebooks em md e PDF, design system, imagens, áudios, `midias-manifest.json`, rascunho no MacawChat, `MACAW.md` |
| **action_items** | 4 fases |
| **acceptance_criteria** | rascunho criado pelo MCP com o teste de 5 versões, `falta_para_publicar` vazio ou explicado, nada publicado |

## Pré-condição (bloqueante)

Checkpoint 1 aprovado conforme `checklists/checkpoint-aprovacao.md`, **incluindo a estimativa de custo** (caracteres ElevenLabs e número de imagens). Sem isso, nenhuma API paga é chamada.

## Fases

1. **`*produzir-midia`** (ebook-author, ebook-designer, media-producer)
   1. `extrair-producao.mjs` monta o `producao.json`. Áudio com `final: false` volta ao audio-scriptwriter antes de seguir.
   2. `tasks/criar-design-system.md` → `design-system/tokens.json` e o `estilo_imagem`.
   3. `tasks/escrever-ebooks.md` → os 5 ebooks em `ebooks/md/` (ou os prontos do dono).
   4. `tasks/gerar-imagens.md` → **só se o dono pedir imagem** (padrão desde 14/11/2026 é sem imagem: capa dos ebooks em cor sólida, sem Gemini).
   5. `tasks/gerar-audios.md` → `audios/*.m4a`.
   6. `tasks/diagramar-ebooks.md` → `ebooks/pdf/*.pdf`.
   7. `checklists/ebooks.md` em PASS.
2. **`*subir-midia`** (macaw-publisher) · `tasks/subir-midia.md` → `midias-manifest.json`, `checklists/midia-upload.md` em PASS.
3. **`*subir-macawchat`** (macaw-publisher) · `tasks/subir-macawchat.md` → rascunho no app e `MACAW.md`.
4. **Checkpoint 2** (dono) · revisa no app. Publicar só com o "sim" dele, pelo `publicar_fluxo` com confirmação.

Cada fase pode rodar sozinha pelo próprio comando. Os scripts são retomáveis: rodar de novo não regera nem sobe de novo o que já está pronto.

## Idioma (regra 48)

Toda a produção segue o `idioma` do workflow aprovado: ebooks, capas, sumário, áudios (voz e language_code) e o rascunho no MacawChat.

## Veto conditions

- Sem custo aprovado → não roda a fase 1.
- Gate de ebooks ou de upload em FAIL → não segue para a fase seguinte.
- Conta de WhatsApp, pixel ou integração do produto ausente no `catalogo` → para e pede ao dono.
- Qualquer `precisa_confirmar` do MCP → mostra ao dono e espera.

## Output example

```
Fase 2 · 5 ebooks (62 páginas), 12 imagens, 34 áudios (21.400 caracteres)
Fase 3 · 52 arquivos no ar, manifest conferido
Fase 4 · rascunho · https://app.macawchat.com/automacoes/{id} · falta para publicar · nada
Confira no app. Quando quiser, me diga "pode publicar".
```

## Completion criteria

- [ ] `MACAW.md` com link, contagens e pendências
- [ ] Nada publicado sem o "sim" do dono

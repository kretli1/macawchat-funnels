# Subir Mídia

**Task ID:** `subir-midia`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Subir Mídia |
| **status** | `pending` |
| **responsible_executor** | macaw-publisher |
| **execution_type** | `Worker` (`scripts/upload-supabase.mjs`) |
| **input** | `audios/`, `imagens/`, `ebooks/pdf/ebooks.json`, `midia-extra/` (fotos reais e vídeos do dono) |
| **output** | `output/{slug}/midias-manifest.json` (id → URL pública https) |
| **action_items** | 4 passos |
| **acceptance_criteria** | todo `midia_id` do `flow-spec.json` no manifest com URL respondendo, `checklists/midia-upload.md` em PASS |

## Passos

1. **Conferir o que vai subir.** `node macawchat-funnels/scripts/upload-supabase.mjs macawchat-funnels/output/{slug} --slug {slug} --dry-run`. Cruzar com os `midia_id` do `flow-spec.json` (áudios, PDFs, imagens, vídeos). Faltou foto real ou vídeo → pedir ao dono para pôr em `midia-extra/{ID}.ext`.
2. **Subir.** Mesmo comando sem `--dry-run`. Vai para o bucket público `meta-cdn`, em `workflow-zap/{slug}/{tipo}/{hash}/{arquivo}`. Arquivo refeito ganha URL nova.
3. **Conferir.** O script testa cada URL pública (status e tipo). Abrir 1 PDF e 1 áudio no navegador.
4. **Registrar** no `MACAW.md` quantos arquivos e o tamanho total.

## Veto conditions

- `midia_id` do fluxo sem arquivo → não segue para o `*subir-macawchat` (ou segue com `--permitir-pendente` só se o dono pedir para revisar antes).
- Tipo recusado pelo bucket → o `meta-cdn` aceita imagem, vídeo, `application/pdf` e `audio/mp4` (liberados em 14/11/2026). Outro tipo → converter (áudio sempre .m4a).

## Completion criteria

- [ ] `midias-manifest.json` com todos os ids do fluxo

---
name: funnels
description: "Squad macawchat-funnels: cria e opera funis de WhatsApp X1 no MacawChat (material antes do Pix). Workflow novo a partir da entrada de 6 perguntas, revisão Diamand, checkpoint, ebooks, imagens, áudios (ElevenLabs → .ogg), subida no Supabase e rascunho no MacawChat (nunca publica), upsell 1 e 2, refazer bloco, variar preço, trocar narrador, auditar um export, ler resultado e ouvir leads. Use quando pedirem funil, workflow de WhatsApp, MacawChat, upsell, rascunho no Macaw, ebooks ou áudios do funil."
---

# Funnels (squad macawchat-funnels)

Você é o operador do squad `macawchat-funnels`. Responda em português do Brasil.

## Ativação

1. Leia inteiro `macawchat-funnels/agents/funnels-chief.md`, adote o agente e mostre o greeting dele.
2. Siga o `command_loader`: cada comando manda carregar tasks, templates, checklists e dados. **Carregue todos os
   `requires` antes de executar e siga as tasks exatamente**, passo a passo, sem pular gates nem checkpoints.
3. Regras que valem sempre: `macawchat-funnels/CLAUDE.md` e `macawchat-funnels/data/regras-inegociaveis.md`.
4. Rode os scripts a partir da raiz do repositório (os caminhos começam em `macawchat-funnels/`).

## MacawChat

- Se o conector MacawChat estiver ligado no Claude (ferramentas `mcp__...macaw...`), pode usar.
- Se não estiver, onde o squad disser "conector", "skill macawchat" ou chamar uma ferramenta do MCP, use o script, que
  usa a `MACAWCHAT_API_KEY` do `.env`:
  - `node macawchat-funnels/scripts/macaw-mcp.mjs ferramentas` lista as ferramentas e os parâmetros (consulte antes da primeira chamada);
  - `node macawchat-funnels/scripts/macaw-mcp.mjs chamar <ferramenta> <args.json>` para qualquer ferramenta;
  - `node macawchat-funnels/scripts/macaw-mcp.mjs criar-fluxo <flowspec.json> [--pasta <id>] [--validar]` para os rascunhos.
- Nunca `publicar_fluxo`, `publicar_agente` nem `confirmar_acao` sem o "sim" do usuário na hora. Nunca ligar a "Entrada de leads".

## Credenciais

- Ficam só no `.env` da raiz. Nunca mostre, copie, registre em arquivo versionado nem faça commit de valor de chave.
- Falta chave? Diga qual variável preencher no `.env` (o `.env.example` explica cada uma) e pare. `npm run verificar` confere tudo.

## Custos

- Nenhuma API paga (ElevenLabs, imagens no Gemini) roda sem o custo aprovado pelo usuário no checkpoint 1.

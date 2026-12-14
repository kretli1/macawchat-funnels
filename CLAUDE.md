# MacawChat Funnels · instruções para o Claude Code

Este repositório tem o squad `macawchat-funnels` (pasta `macawchat-funnels/`), que cria funis de WhatsApp X1 para o
MacawChat, e alguns arquivos de apoio que ele lê (`aiox-ad-writer/`, `aiox-design/`, `aiox-copy/`).

- **Entrada:** `/funnels` (skill em `.claude/skills/funnels/SKILL.md`), que ativa o agente `funnels-chief`.
- **Regras do squad:** `macawchat-funnels/CLAUDE.md`. Valem inteiras aqui.
- **Instalação e chaves:** `README.md`. Para conferir o ambiente: `npm run verificar`.

## Credenciais

- Ficam só no `.env` da raiz (modelo em `.env.example`). O `.env` está no `.gitignore` e **nunca** vai para o git.
- Nunca mostrar, copiar para outro arquivo, colar em mensagem ou commitar o valor de uma chave.
- Nunca rodar `git add -f .env` nem tirar `.env` do `.gitignore`.

## Seus funis

- Tudo o que o squad produz fica em `macawchat-funnels/output/{slug}/`, que está fora do git. Áudios, imagens e PDFs
  sobem no bucket `meta-cdn` do seu Supabase.
- Os léxicos (`macawchat-funnels/lexicos/{slug}.json`) e as bases vivas (`macawchat-funnels/docs/aprendizados.md`,
  `docs/biblioteca-funis/`, `docs/funis-concorrentes/`) começam vazios e se enchem com os seus funis.
- Se você fizer fork e quiser versionar seus funis, use um repositório **privado**.

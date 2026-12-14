# Gerar Imagens

**Task ID:** `gerar-imagens`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Gerar Imagens |
| **status** | `pending` |
| **responsible_executor** | media-producer |
| **execution_type** | `Hybrid` (prompts pelo agente, geração pelo `scripts/gen-images.mjs`) |
| **input** | `producao.json → imagens[]`, `design-system/tokens.json → estilo_imagem`, `aiox-design/agents/nano-banana-generator.md` (padrão de prompt) |
| **output** | `output/{slug}/imagens/{ID}.png` e `imagens/geracao-log.json` |
| **action_items** | 4 passos |
| **acceptance_criteria** | toda imagem com `gerar: true` gerada e conferida; nenhuma de autoridade ou prova gerada |

## Passos

1. **Prompts.** Para cada capa `C-D0N` e ilustração `E-D0N-k`, prompt em inglês com cena, `estilo_imagem`, paleta do design system, proporção (`3:4` capa, `4:3` ou `1:1` ilustração) e "no text, no letters". Imagem do fluxo que não é prova (ex. explicativa no E4) também pode ser gerada (`uso: "explicativa"`).
2. **Autoridade e prova ficam de fora.** `uso: "autoridade" | "prova" | "depoimento"` ficam `gerar: false`. O dono põe a foto real em `output/{slug}/midia-extra/{ID}.jpg`. O script recusa esses usos mesmo se alguém marcar `gerar: true`.
3. **Gerar.** `node macawchat-funnels/scripts/gen-images.mjs macawchat-funnels/output/{slug}/producao.json --out macawchat-funnels/output/{slug}/imagens`
4. **Conferir cada imagem.** Abrir e olhar: sem texto torto, sem mão ou rosto deformado, coerente com o estilo. Ruim → ajustar o prompt e rodar com `--so {ID}` (só o que mudou é regerado).

## Idioma (regra 48)

Prompts em inglês e sem texto, como sempre, com pessoas, casas, comida e paisagens do país do público do idioma.

## Veto conditions

- "limite 0" → a `GEMINI_API_KEY` está no plano gratuito. Parar e pedir ao dono para ativar o faturamento do projeto da chave no Google AI Studio.
- Imagem que parece pessoa real dando depoimento ou especialista → descartar.

## Completion criteria

- [ ] Todas as capas e ilustrações geradas e olhadas
- [ ] Fotos reais pendentes listadas para o dono

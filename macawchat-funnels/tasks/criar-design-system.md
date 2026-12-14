# Criar Design System

**Task ID:** `criar-design-system`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Criar Design System |
| **status** | `pending` |
| **responsible_executor** | ebook-designer |
| **execution_type** | `Agent` |
| **input** | entrada do workflow (público, nicho, nome do mecanismo), `data/tom-por-publico.yaml`, `templates/design-system-tmpl.json`, `aiox-design/data/high-retention-reading-guide.md` |
| **output** | `output/{slug}/design-system/tokens.json` (e `ebook.css` opcional) |
| **action_items** | 4 passos |
| **acceptance_criteria** | contraste do texto ≥ 7:1, 2 fontes no máximo, `estilo_imagem` preenchido |

## Passos

1. **Ler o público e o tema.** Idade, fé, região, o clima do mecanismo (caseiro, natural, devocional, técnico). Uma frase de direção visual.
2. **Tokens.** Copiar `templates/design-system-tmpl.json` e preencher fontes (Google Fonts, título e texto), cores (fundo, texto, suave, primária, secundária, destaque, borda), corpo e entrelinha. Conferir contraste texto/fundo (≥ 7:1) e primária/fundo nos títulos (≥ 4.5:1).
3. **Estilo de imagem.** Uma linha em inglês (técnica, luz, clima, paleta) que entra em todo prompt de capa e ilustração, sempre com "no text, no letters".
4. **Prova.** Diagramar um ebook curto de amostra (`build-ebooks.mjs ... --so D01 --html`) assim que o D01 existir e olhar no navegador. Ajuste fino em `design-system/ebook.css`, nunca em `templates/ebook-base.css`.

## Idioma (regra 48)

Fontes com os glifos do idioma (acentos, ñ, alfabetos não latinos). Gravar `rotulos.sumario` no producao.json com o título do sumário no idioma (obrigatório fora do português).

## Veto conditions

- Contraste abaixo do mínimo → troca a cor.
- Fonte paga ou de fora do Google Fonts → troca.

## Completion criteria

- [ ] `tokens.json` válido, com `estilo_imagem`
- [ ] Amostra diagramada conferida

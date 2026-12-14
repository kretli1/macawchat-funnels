# Produzir Entregáveis

**Task ID:** `produzir-entregaveis`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Produzir Entregáveis |
| **status** | `pending` |
| **responsible_executor** | deliverables-producer |
| **execution_type** | `Agent` |
| **input** | pergunta 4, escada de benefícios, roteiro completo da seção 4 |
| **output** | seções 6 (lista de produção), 7 (mídia de autoridade), 8 (troca do narrador) e 10 do workflow, e `BASE-DUVIDAS.md` |
| **action_items** | 5 passos |
| **acceptance_criteria** | todo item de mídia do mapa na lista de produção, todo fato do narrador na lista de troca |

## Passos

1. **PDFs.** Se a pergunta 4 trouxe os arquivos, usar. Se veio só como ideia, propor **5 ebooks D01 a D05** pelo `data/guia-ebooks.md` (um degrau da escada cada, D01 é o método, regra 31). Título como o lead vê, escopo em 3 a 5 linhas. Bônus do pós-Pix como a entrada listar, com roteiro curto se for vídeo. O texto inteiro é escrito depois do checkpoint, pelo ebook-author.
2. **Lista de produção.** Todo 🎙️ (id, texto, voz), 📄, 🎬, 🖼️, bônus e link, com responsável e status. Os ids batem com os `midia_id` do `flow-spec.json`. Cada 🖼️ diz se é **gerada por IA** (capa, ilustração, explicativa · Nano Banana) ou **foto real** (autoridade, prova · o dono manda, regra 33). Vídeo fica com o dono.
2b. **Estimativa de custo** (regra 32). Com o roteiro pronto, rodar `node macawchat-funnels/scripts/extrair-producao.mjs output/{slug}/WORKFLOW-ZAP-{SLUG}-v{N}.md --out output/{slug}/producao.json` e `gen-audios.mjs ... --estimar`. Pôr na seção 12 os caracteres no ElevenLabs, o número de imagens (5 capas + ilustrações previstas) e as fotos reais a pedir.
3. **Pedidos de mídia de autoridade.** Toda 🖼️ de prova vira pedido ao especialista parceiro, dizendo o bloco, o que a imagem mostra e a objeção que ela quebra. Qualquer imagem serve se gerar autoridade e prova social (entrevista, consultório, palco, matéria, livro, foto com o público). Nunca antes e depois inventado, nunca roteiro de depoimento.
4. **Lista de troca do narrador.** Varrer o roteiro e listar cada lugar com o nome fictício e cada fato pessoal (idade, história, tempo de uso, números), em áudio, balão e PDF. Contar os áudios a regravar.
5. **Base de dúvidas.** Escrever `BASE-DUVIDAS.md` a partir de `data/duvidas-por-momento.md`, com as dúvidas do nicho que a entrada sugere, cada uma com o jeito que o lead escreve, a resposta curta no tom do narrador e o que fazer depois. Ela não vira ramo do workflow.

## Idioma (regra 48)

Nome e escopo dos PDFs e a BASE-DUVIDAS.md no idioma do lead.

## Veto conditions

- Mídia no mapa sem linha na lista de produção → acrescenta.
- Nome fictício ou fato pessoal fora da lista de troca → acrescenta (WZ-QG-12).
- Bloco de prova sem pedido de mídia → acrescenta (WZ-QG-13).
- Roteiro para alguém gravar fingindo ser cliente → corta (WZ-QG-21).

## Output example

```
| I01 | E3 | Foto sua dando entrevista ou falando para um público, de frente, sem filtro | "quem é essa pessoa pra me ensinar isso?" |
| A01 | 🎙️ | "Meu nome é {nome fictício}, tenho sessenta e quatro anos" | nome, idade | sim |
```

## Completion criteria

- [ ] Seções 6, 7, 8 e 10 preenchidas
- [ ] `BASE-DUVIDAS.md` gravado
- [ ] Total de áudios a regravar na troca informado

# Escrever Textos

**Task ID:** `escrever-textos`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Escrever Textos |
| **status** | `pending` |
| **responsible_executor** | text-writer |
| **execution_type** | `Agent` |
| **input** | os 🎙️ já escritos de todos os blocos |
| **output** | todos os 💬 da seção 4 (abertura, versão escrita, pergunta, lembretes) com segundos de digitando |
| **action_items** | 4 passos |
| **acceptance_criteria** | todo bloco com versão escrita curta, outras palavras, uma pergunta como último balão |

## Passos

1. **Ler o áudio do bloco** e achar a ideia central e o pedido.
2. **Escrever a versão escrita.** 1 a 3 balões curtos, a mesma ideia em segundos, sem história. Nunca a transcrição. Oito palavras seguidas iguais às do áudio reprova (WZ-QG-06).
3. **Escrever a pergunta**, sozinha, como último balão. É a mesma pergunta do fim do áudio, com outras palavras.
4. **Digitando.** 15 s na abertura do E1, 2 a 4 s nos outros, 2 s na chave sozinha.

## Regras

- Sem travessão e sem dois-pontos (WZ-QG-23).
- `{{primeiro_nome}}` pode entrar em balão, nunca em áudio.
- Emoji só se o público pedir (`data/tom-por-publico.yaml`).
- Mantém o loop aberto, não entrega no texto o que o áudio guardou para o E4.
- Exceções sem par de áudio, a chave sozinha, links, mensagem para encaminhar, documentos, imagens e vídeos.

## Idioma (regra 48)

Balões no idioma do lead, com as gírias, o tratamento e as referências do país principal (linha "Idioma ·" e "Jeito do país" da seção 2), do jeito que uma pessoa da idade do público escreve no WhatsApp daquele país (regra 27 adaptada, sem caricatura). Fora do português, a tradução `> _pt-BR: …_` abaixo de cada balão.

## Veto conditions

- Mais de uma pergunta no bloco → corta para uma (WZ-QG-07).
- Balão com valor fora do E3 e do Pix → tira (WZ-QG-10).
- Balão que repete frase inteira do áudio → reescreve.

## Output example

```
🎙️ (áudio) "...tem um detalhe no jeito de fazer que quase ninguém conta, e é ele que separa quem vê resultado de quem desiste na primeira semana..."
💬 versão escrita (4 s) > Quase todo mundo faz do jeito comum. E é por isso que não funciona.
💬 pergunta (3 s) > Posso te contar o detalhe?
```

## Completion criteria

- [ ] Todo bloco de áudio com versão escrita
- [ ] Uma pergunta por bloco
- [ ] Segundos de digitando em todo balão

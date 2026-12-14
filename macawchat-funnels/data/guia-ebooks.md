# Guia dos 5 ebooks do workflow

Decisão do dono de 14/11/2026. Todo workflow tem **5 ebooks: 1 principal e 4 bônus**, cada um com **no máximo 20 páginas** (A5, contando capa e sumário), escritos pelo squad em markdown e diagramados com o design system do workflow. **Sem imagem**: capa na cor do design system, sem ilustração.

| Ebook | Papel | Quando o lead recebe |
|---|---|---|
| D01 | principal, o método | E4, antes do Pix |
| D02 | bônus 1 | E4, antes do Pix, junto do principal |
| D03 | bônus 2 | E4, antes do Pix, junto do principal |
| D04 | bônus 3 | E8, presente liberado com o comprovante aprovado |
| D05 | bônus 4 | E8, presente liberado com o comprovante aprovado |

A divisão 3 antes e 2 depois vale sempre, mesmo que a entrada traga outra (decisão do dono, 14/11/2026): o principal e os 2 bônus que mais ajudam a começar vão antes; os 2 que aprofundam ou acompanham vão de presente. Os 2 bônus de depois do Pix são citados no E5 e na cobrança como o presente que chega com o comprovante (sem valor, regra 6). Se o dono apontar ebooks prontos (md ou PDF), eles entram no lugar dos que o squad escreveria (`producao.json → ebooks[].arquivo`), e o squad só normaliza e diagrama.

## A coleção pela escada de benefícios

Os 5 ebooks cobrem a escada inteira (`data/escada-beneficios.md`), um degrau principal por ebook, na ordem. O D01 é sempre o método.

| Id | Degrau | Pergunta que o ebook responde | Conteúdo típico |
|---|---|---|---|
| D01 · principal | funcional | "Como eu faço?" | o método completo, o que precisa, passo a passo, tempos e, se o produto se ingere, dose e sinal de parar |
| D02 · bônus 1 (antes) | emocional | "Como eu vou me sentir e como eu não desisto?" | rotina, calendário ou diário, o que esperar em cada fase, o que fazer quando der vontade de largar |
| D03 · bônus 2 (antes) | social | "E os outros, o que eu falo?" | como explicar para a família, perguntas que vão fazer, como envolver quem mora junto |
| D04 · bônus 3 (presente) | identitário | "Quem eu passo a ser fazendo isso?" | erros comuns, ajustes finos, como saber que está fazendo certo, o jeito de quem já faz |
| D05 · bônus 4 (presente) | transformacional | "E depois, como fica a minha vida?" | manutenção, próximo passo, como fica daqui a meses, receitas ou variações para continuar |

Os títulos e escopos vêm da seção 6 do workflow aprovado. O `ebook-author` não inventa promessa que o workflow não fez.

## Formato do markdown (o que o `build-ebooks.mjs` entende)

- `# Título` na primeira linha (vira a capa, não repete no corpo).
- `## Capítulo` abre página nova e entra no sumário. De 4 a 7 capítulos por ebook.
- `### Subtítulo` dentro do capítulo.
- `> Dica · ...` vira caixa de destaque. `> ⚠️ Cuidado · ...` vira caixa vermelha de cuidado.
- Tabela markdown para doses, horários, calendário, lista de compras.
- `- [ ] item` vira checklist para marcar.
- `<!-- quebra -->` força página nova.

## Escrita

- **Voz do narrador**, a mesma do workflow, em primeira pessoa, no tom do público (`data/tom-por-publico.yaml`). Ele é uma pessoa comum com um segredo (regra 26), não uma empresa.
- **Leitura no celular por público que pode ter mais idade.** Frase curta, parágrafo de 1 a 3 frases, uma ideia por parágrafo, palavra do dia a dia. Nada de jargão sem explicar.
- **Tamanho.** No máximo 20 páginas A5 por ebook, contando capa e sumário (o `build-ebooks.mjs` recusa acima disso). Na prática, principal de 2.500 a 3.500 palavras e bônus de 1.000 a 2.200. Melhor curto e usado do que longo e largado.
- **Prático primeiro.** Todo capítulo termina com algo para fazer hoje (passo, checklist, tabela).
- **Fecha o loop do E1.** O detalhe secreto revelado no E4 aparece no D01, explicado com o porquê.
- **Sem travessão e sem dois-pontos no meio da frase** (regra 16), igual aos balões. Dois-pontos só em rótulo de tabela e lista.

## Tom e linha de segurança

- **Agressivo** (regra 38): promessa forte, resultado com número, vilão nomeado, "o que ninguém te contou". O ebook vende a próxima compra.
- **Linha de segurança** (regras 13 e 14), e só ela: não mandar parar ou trocar remédio receitado, não prometer cura de doença grave, produto ingerido com dose e sinal de parar no D01, nenhuma prova inventada vendida como real.
- Fato pessoal do narrador só se está na lista de troca do workflow (seção 8).
- Nada de outro nicho (gate WZ-QG-11). O `check-agnostico.mjs` roda em `ebooks/md/`.

## Imagens

Nenhuma (decisão do dono, 14/11/2026). Capa só com título, subtítulo e a cor do design system. Se um passo precisar de apoio visual, usar tabela, lista ou checklist.

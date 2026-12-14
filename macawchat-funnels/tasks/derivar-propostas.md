# Derivar Propostas (intake)

**Task ID:** `derivar-propostas`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Derivar Propostas |
| **status** | `pending` |
| **responsible_executor** | intake-strategist |
| **execution_type** | `Agent` |
| **input** | entrada respondida, VSL opcional |
| **output** | seções 1 e 2 do workflow, `macawchat-funnels/lexicos/{slug}.json` |
| **action_items** | 6 passos |
| **acceptance_criteria** | toda linha da tabela de propostas preenchida e rastreável a uma resposta |

## Passos

1. **Conferir o obrigatório.** As 6 perguntas obrigatórias respondidas. Faltou → para e pede só o que falta.
2. **Copiar a entrada** na seção 1, sem editar.
   **Resolver idioma e país** (pergunta 6, regra 48) · código BCP-47 com a região do país (espanhol + México → `es-MX`, iso `es`). Gravar a linha `Idioma · {idioma} · país {país} ({codigo})` no topo do workflow e `"idioma": { "nome", "pais", "codigo", "iso" }` no `flow-spec.json`. Tudo o que é derivado abaixo sai no idioma e no jeito daquele país: nome do narrador comum lá, tratamento (tu, você, usted, vos), gírias e expressões do dia a dia, comidas, lugares, medidas, cenas, pedido de permissão e palavra-chave (que cabe na frase pronta do anúncio). Registrar na seção 2 uma linha "Jeito do país" com 5 a 10 marcas de fala daquele país [PROPOSTA].
3. **Derivar cada item** da tabela de `templates/workflow-fase1-tmpl.md` seção 2, pela coluna "de onde saiu".
   - **Narrador.** Alguém que viveu a dor ou trata dela, da faixa do público. Nome fictício comum na faixa e na região, idade, papel e história de 2 linhas. Cada fato pessoal vai para a lista de troca.
   - **Detalhe secreto.** Se a pergunta 3 trouxe o detalhe ou o erro comum, usar. Se não, achar o detalhe específico e concreto do mecanismo (o "one-legged golfer") que explica por que a versão comum falha. Ele precisa ser revelável no E4 com o que existe no entregável.
   - **Pedido de permissão do E1.** Pergunta simples pedindo licença para mandar o que o narrador descobriu ("posso te mandar aqui?"). Sem pedir formato de resposta (regra 28).
   - **Narrador pessoa comum.** Alguém com um segredo, feliz por contar, nunca empresa ou equipe (regra 26).
   - **Dor funda do E1.** O que a dor custa no dia a dia e por que o que ele já tentou não resolveu, sem culpa. Não existe mais pergunta de compromisso (regra 36).
   - **5 ângulos do E1** (regra 37). Cinco portas de entrada diferentes para a mesma dor e o mesmo mecanismo, uma por ramo do teste A/B, cada uma com a frase que a define (`data/teste-preco.yaml → angulos`).
   - **Escada.** As 5 camadas, cada uma crível (`data/escada-beneficios.md`).
   - **Dose e sinal de parar** (só se o produto se ingere). Vão no D01. O remédio receitado continua (regra 14).
   - **Palavra-chave.** Uma palavra do nome chiclete, curta, sem acento difícil, que caiba na frase pronta do anúncio.
   - **Nome no banco.** Frase que explica por que aparece o nome da pergunta 5.
4. **Marcar proposta.** Tudo que não veio da entrada leva **[PROPOSTA]**. Âncora de preço, números pessoais e prova de pagamento dos outros só entram se houver base, e sempre marcados para manter ou cortar.
5. **Escrever o léxico** do produto em `macawchat-funnels/lexicos/{slug}.json`, no idioma do workflow (com `"idioma": "{codigo}"`), com o nome do narrador, o nome do mecanismo, os itens específicos do método, as cenas da dor e as frases marcantes. É ele que impede o próximo nicho de copiar este.
6. **Passar ao flow-architect** com a tabela pronta.

## Veto conditions

- Item derivado de outro nicho (cena, narrador, detalhe) → refaz (WZ-QG-11).
- Detalhe secreto que o entregável não revela → refaz, ou pede ao usuário o que o material traz.
- Narrador médico ou profissional real citado pelo nome → troca por fictício.
- Mandar parar remédio ou prometer cura de doença grave → refaz (WZ-QG-22). Resultado forte e garantido é liberado (regra 38).

## Output example

```
| Pedido de permissão do E1 | "Posso te mandar aqui?" | regra 26 |
| Detalhe secreto | o horário em que se faz muda o efeito, e todo mundo faz na hora errada [PROPOSTA] | mecanismo (pergunta 3 em branco) |
| Palavra-chave | "gengibre" | nome do mecanismo |
```

## Completion criteria

- [ ] Seção 1 igual ao que o usuário mandou
- [ ] Tabela da seção 2 completa, cada linha com a origem
- [ ] `lexicos/{slug}.json` gravado com `slug`, `termos` e `frases`

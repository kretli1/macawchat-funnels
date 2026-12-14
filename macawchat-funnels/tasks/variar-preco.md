# Variar · teste A/B de 5 versões (ângulo do E1 + preço)

**Task ID:** `variar-preco`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Variar (5 versões) |
| **status** | `pending` |
| **responsible_executor** | pix-closer (preço, Pix, conferência) com intake-strategist (ângulos) e audio-scriptwriter / text-writer (os 5 E1) |
| **execution_type** | `Agent` |
| **input** | E1, E3 e E5 escritos, `data/teste-preco.yaml`, pergunta 5 (valores, se mudou o padrão) |
| **output** | seção 5 do workflow (tabela de ramos e conferência), 5 versões do E1, versões A a E do E3 e do balão do Pix, campos das variantes no `flow-spec.json` |
| **action_items** | 6 passos |
| **acceptance_criteria** | 5 ramos de 20% com ângulo e preço próprios, rótulos em ordem, E1 diferentes de verdade, cobrança sem valor (WZ-QG-28) |

Regra 37 (14/11/2026): todo workflow nasce com o teste de 5 versões, já montado no rascunho do MacawChat. Não é opcional.

## Passos

1. **Definir os ramos.** Padrão A 9,90 · B 19,90 · C 29,90 · D 39,90 · E 49,90, 20% cada. Se a pergunta 5 mudou, usar os valores dela, ainda em ordem crescente e somando 100.
2. **Escolher os 5 ângulos** (intake-strategist). Cinco portas de entrada diferentes para a mesma dor e o mesmo mecanismo (`data/teste-preco.yaml → angulos`). Uma linha por ângulo, com a frase de abertura que o define.
3. **Escrever os 5 E1** (audio-scriptwriter e text-writer). A mesma espinha (quem sou, dor funda, detalhe no ar, posso te mandar?) e o mesmo narrador, entrando pela porta do ângulo. Áudios `A01-{V}`, `A02-{V}` e `A03-{V}`, balões, pergunta, lembrete e toque de cada versão.
4. **Gerar as variantes de preço.** E3 (áudio `A04-{V}`, versão escrita com o valor), balão do Pix e mensagem para encaminhar. O resto do texto é igual entre os ramos.
5. **Preencher as variantes no `flow-spec.json`.** Cada variante leva `angulo` e os textos do E1 dela (`e1_abertura`, `e1_versao_escrita`, `e1_dor_funda_escrita`, `e1_pergunta`, `e9_lembrete_e1`, `e9_toque_dia_seguinte_e1`). O build troca `{E1_ABERTURA}` pelo `e1_abertura` da variante, e assim por diante.
6. **Conferir.** A cobrança (F1 a F16, lembretes, toques e pós) sem nenhum valor. Os 5 E1 lidos lado a lado: se dois são o mesmo texto com palavras trocadas, volta ao passo 2. O piso do analisador abaixo do menor preço (R$ 9,00 no padrão).

Pode rodar sozinha (`*variar-preco`) sobre um workflow já escrito, para trocar valores, trocar um ângulo ou conferir de novo.

## Veto conditions

- Pesos que não somam 100, dois ramos com o mesmo preço ou com o mesmo ângulo → refaz.
- Ramo sem E1 próprio → refaz (WZ-QG-28).
- Valor fora do E3 e do Pix → devolve ao dono do bloco (WZ-QG-10).
- Oferta de valor menor depois da principal → corta (WZ-QG-18).

## Output example

```
| A | 20% | a cena da dor no dia a dia        | R$ 9,90  | e1_conexao_a | e3_oferta_a | e5_pix_a |
| B | 20% | o que ele já tentou e não resolveu | R$ 19,90 | e1_conexao_b | e3_oferta_b | e5_pix_b |
...
Conferência de valor fora do lugar · F1 a F16, lembretes e pós sem valor · OK
5 E1 lidos lado a lado · ângulos diferentes · OK
Piso do analisador · acima de R$ 9,00
```

## Completion criteria

- [ ] Tabela de 5 ramos com ângulo, preço e refs do E1, da oferta e do Pix
- [ ] 15 áudios do E1 (3 por versão) e 5 da oferta na lista de produção
- [ ] Variantes preenchidas no `flow-spec.json`
- [ ] Conferência registrada

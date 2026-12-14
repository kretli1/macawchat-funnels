# Escrever Pix e Cobrança

**Task ID:** `escrever-pix-cobranca`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Escrever Pix e Cobrança |
| **status** | `pending` |
| **responsible_executor** | pix-closer |
| **execution_type** | `Agent` |
| **input** | pergunta 5 da entrada, propostas do intake, `data/cadencias.yaml` (cobrança) |
| **output** | E5 (por variante), F1 a F16, lembretes e toques do E9, na seção 4 |
| **action_items** | 5 passos |
| **acceptance_criteria** | uma chave só, pedido para agora, cobrança sem valor e pela identidade |

## Passos

0. **Formato da chave (regra 42).** Chave de celular sempre com +55: balão da chave sozinha `+55DDDNÚMERO` sem espaço; balão explicativo e mensagem para encaminhar `+55 (DDD) NNNNN-NNNN` com a linha "se o seu banco já mostrar o +55, digita só (DDD) NNNNN-NNNN"; áudio "com o mais cinquenta e cinco na frente".
1. **E5 · Pix.** Áudio A06 que lembra o combinado só com "eu te perguntei e você me respondeu", explica o nome no banco antes da chave e ensina a copiar e colar. Balão com chave formatada, tipo, nome no banco e valor da variante. Balão só com a chave, só os números. Mensagem pronta para encaminhar, se o público pede ajuda para pagar, discreta, sem nomear produto, mecanismo ou nicho, só "já recebi e falta pagar", valor, chave, nome no banco e o pedido do comprovante. Áudio A07 com o pedido "faz agora e me manda o comprovante" e o texto par.
2. **Conferir a chave.** O tipo falado no áudio, a chave do balão e a da instrução do analisador são a mesma (WZ-QG-15). Se a pergunta 5 trouxe duas chaves, para e pergunta qual vale.
3. **F1 a F16.** Um áudio e um balão por toque, cada um com a função de `data/cadencias.yaml`. F1 a F7 de 30 em 30 min; F8 a F16 de 2 em 2 horas, que podem ser pulados fora do horário, então nenhum toque depende do anterior ter saído. Chave sozinha reenviada no F1, F3, F8 e F12. Só o F16 diz que é o último.
4. **Lembretes do E9.** Curtos, repetem a pergunta do bloco onde o lead parou, sem valor.
5. **Linha de identidade.** Escrever a versão do público para "gente de palavra" e "é pela palavra", sem copiar a de outro nicho (WZ-QG-24).

## Regras

- Nenhum valor em F1 a F16, lembrete ou toque, nem em algarismo nem por extenso (WZ-QG-10).
- Nunca perguntar nem oferecer outro dia. Data dita pelo lead é do agente paralelo.
- Cobrança dura, pela palavra, pela identidade e pela vergonha íntima (regra 38). Proibido só ameaça (polícia, processo, nome sujo), contato com terceiros e humilhação pública (regra 11). "Os outros já pagaram" só se for verdade, e marcado como proposta.
- Sem desconto em ponto nenhum (WZ-QG-18).

## Idioma (regra 48)

Oferta, Pix, mensagem para encaminhar, cobrança e lembretes no idioma do lead. Os textos fixos do template de flow-spec ("Chave Pix…", "No banco aparece…", "Vou mandar a chave sozinha…") também são reescritos no idioma; build-flowspec.mjs recusa o que ficar em português. O pagamento continua Pix e R$ até a etapa de país e moeda, e a instrução do leitor de comprovante fica em pt-BR (é interna). Fora do português, o auditor de script não reconhece valor falado: a cobrança sem valor é conferida pela tradução (WZ-QG-37).

## Veto conditions

- Valor na cobrança → tira.
- Mensagem de cobrança depois do F16, ou toque antes do F16 dizendo que é o último → corta (WZ-QG-17).
- Chave divergente entre áudio, balão e analisador → para e pergunta ao usuário.

## Output example

```
F6 · +3 h · é pela palavra
🎙️ A13 (cerca de 15 s) > Deixa eu te falar uma coisa com franqueza. Não é pelo valor. É pela palavra.
> Lá atrás eu te fiz uma pergunta e você me respondeu, e foi por isso que o material
> foi primeiro. Continuo confiando. Faz agora e me manda o comprovante.
💬 (3 s) > Não é o dinheiro que me preocupa. É o que a gente acertou. Me manda o comprovante quando fizer.
```

## Completion criteria

- [ ] E5 em 5 variantes, com a chave sozinha num balão
- [ ] F1 a F16 com par áudio+texto, nenhum com valor, só o F16 como último
- [ ] Lembretes do E9 sem valor

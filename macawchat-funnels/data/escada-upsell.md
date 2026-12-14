# Escada de upsell · como escolher os 10 produtos

Decisão do dono, 15/11/2026 (regras 45 a 47). O upsell sai sempre em dois níveis, planejados juntos, a partir do front aprovado.

| Nível | Quem recebe | Ofertas |
|---|---|---|
| Upsell 1 | quem pagou o front | 5 produtos que complementam o front |
| Upsell 2 | só quem comprou o Upsell 1 | 5 produtos que complementam o front e o Upsell 1 |

## Como achar um produto complementar

1. **Comece pelo que o front deixa em aberto.** O front resolve uma dor. Pergunte o que a lead ainda vai sentir depois de usar o front, o que acontece na semana seguinte, quem mais da casa sofre junto, o que ela vai querer manter.
2. **Uma dor por produto.** Cada um dos 5 do nível ataca uma dor diferente ou a mesma dor por uma porta muito diferente (outro momento do dia, outra pessoa, outro resultado).
3. **O U2 sobe mais um degrau.** O U2 parte de quem já tem o front e um produto do U1. Ele aprofunda, acelera, protege o resultado ou estende para outra área da vida.
4. **Tem que caber num ebook de até 20 páginas** com um primeiro passo que dá para fazer hoje.

## Como subir a promessa (regra 47)

- O nome do produto vem sempre junto com o benefício. Ex.: "Método Exemplo Turbo, que dobra o resultado em metade do tempo".
- A promessa do upsell é **mais forte** que a do front · mais rápida, mais completa, mais duradoura, ou para mais gente da casa.
- Agressivo de verdade, sem amaciar (regra 38). As 4 linhas de segurança continuam (regras 11, 13 e 14).

## O que conta como repetir (proibido)

- Mesmo nome ou nome quase igual (só troca de uma palavra).
- Mesma promessa principal com outra embalagem ("dormir melhor" e "noites tranquilas").
- Mesmo material com capa nova.
- Repetir o próprio front, em qualquer nível.

`scripts/check-escada.mjs` recusa nome repetido e promessa principal parecida entre os 11 itens (front + 10). O diamand-reviewer confere o resto no checkpoint 0.

## Tabela que vai para o dono (checkpoint 0)

| Nível | Oferta | Nome | Benefício agressivo | Promessa vs front | Por que complementa |
|---|---|---|---|---|---|
| U1 | A | Método Exemplo Turbo | dobra o resultado em metade do tempo | mais rápido que o front | o front ensina, este acelera |
| U1 | B..E | ... | ... | ... | ... |
| U2 | A..E | ... | ... | ... | complementa o front e o U1 |

## Formato do arquivo `output/{slug}/upsell/ESCADA.json`

É o que o `check-escada.mjs` lê e o que os fluxos usam para nomear produto, tags e PDFs.

```json
{
  "front": { "nome": "Método Exemplo", "promessa": "a promessa principal do front" },
  "u1": [
    { "id": "a", "nome": "Método Exemplo Turbo", "beneficio": "dobra o resultado em metade do tempo", "promessa": "resultado mais rápido", "complementa": "o front ensina, este acelera" }
  ],
  "u2": [
    { "id": "a", "nome": "...", "beneficio": "...", "promessa": "...", "complementa": "complementa o front e o U1" }
  ],
  "aprovacao": { "aprovado": false, "por": "", "em": "" }
}
```

- `u1` e `u2` têm 5 itens cada, com `id` de `a` a `e` (a oferta A a E do nível).
- `aprovacao.aprovado` só vira `true` com o "sim" do dono no checkpoint 0. Sem isso, nenhuma copy é escrita.

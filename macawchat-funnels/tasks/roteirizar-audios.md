# Roteirizar Áudios

**Task ID:** `roteirizar-audios`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Roteirizar Áudios |
| **status** | `pending` |
| **responsible_executor** | audio-scriptwriter |
| **execution_type** | `Agent` |
| **input** | propostas do intake, mapa, `data/espinha-e1-e9.yaml`, `data/tom-por-publico.yaml` |
| **output** | os 🎙️ de E1, E2, E3 (por variante), E4 e E8 na seção 4 |
| **action_items** | 5 passos |
| **acceptance_criteria** | cada áudio cumpre a função da etapa, sem variável, sem citar a resposta do lead |

## Passos

1. **Ler a função da etapa** em `data/espinha-e1-e9.yaml`. Escrever da função para a fala.
2. **Escrever cada 🎙️** com id (A01, A02...), título, duração estimada e direção de fala (ritmo, pausa, emoção). 20 a 50 s, até ~60 s no explicativo do E4.
3. **Fala de conversa.** "Olha", pausa, história curta, uma pessoa falando com outra. Frases que o narrador diria em voz alta. Valor por extenso.
4. **Fechar o áudio pedindo a resposta** com a mesma pergunta que o último balão vai fazer.
5. **Oferta por preço.** O áudio do E3 sai em 5 versões (A04-A a A04-E), idênticas fora o valor falado.

## Regras

- Do E3 em diante, abertura que serve para qualquer resposta (no E1 vale a regra 25). Ela acolhe sem afirmar o que o lead escreveu ("qualquer que seja a sua resposta", "entendi, então vamos lá"). No Pix, "eu te perguntei e você me respondeu" é a única referência à resposta, porque é verdade para todo lead que chega ali.
- Nunca "você me disse que quer". Nunca nome, cidade, número ou `{{campo}}` (WZ-QG-08, WZ-QG-09).
- E1 com a dor funda antes do pedido de permissão, e nenhuma pergunta de compromisso em lugar nenhum (regra 36). A porta aberta fica no acordo do E3.
- E3 com cuidado e honestidade antes do preço e sem prometer milagre.
- E4 abre com "lembra do detalhe que eu te falei? é esse aqui" e fecha o loop do E1.
- E8, cada assunto num áudio próprio (obrigado, bônus, conferir se abriu, como usar).
- Áudio que anuncia vídeo, link ou arquivo só se o item vier logo depois no mesmo nó (WZ-QG-16).
- Sem grupo, sem upsell, sem "outro vídeo" que não existe (o upsell é a modalidade separada `*novo-upsell`, regra 17).

## Idioma (regra 48)

Cada fala no idioma e no jeito de falar do país do workflow (linha "Idioma ·" do topo e "Jeito do país" da seção 2), nativa, com número e valor por extenso no idioma (data/guia-voz-v4.md → Outros idiomas). Fora do português, logo abaixo de cada fala, a linha `> _pt-BR: …_` com a tradução para o dono. Ela nunca entra no áudio: extrair-producao.mjs ignora e gen-audios.mjs recusa.

## Veto conditions

- Frase de workflow anterior → reescreve (WZ-QG-24).
- Concordância de gênero contrária ao público → reescreve.
- Valor fora do E3 → tira (WZ-QG-10).
- Mandar parar ou trocar remédio, ou prometer cura de doença grave → tira (WZ-QG-22). Promessa forte, garantia, vilão e urgência são liberados (regra 38).

## Output example

```
🎙️ A03 · O que a dor tirou de mim (cerca de 35 s) · Direção · devagar, quase confidência
> Entendi. Qualquer que seja a sua resposta, ela me lembra uma fase minha. O pior
> nunca foi a dor. Foi recusar convite, inventar desculpa, ir ficando em casa...
> Agora eu preciso saber de você. Você quer isso, e vai seguir os vinte e um dias do jeito
> certo? Se for só para olhar, sem problema, nem precisa responder.
```

## Completion criteria

- [ ] Todo 🎙️ com id, duração e direção
- [ ] Loop aberto no E1 e fechado só no E4
- [ ] 5 versões do áudio da oferta
- [ ] Nenhum campo variável em áudio

# Guia de fala para o ElevenLabs v4

Fonte: ElevenLabs, "Best practices · Prompting Eleven v4" e "Quickstart" (lidos em 14/11/2026). Vale para todo `texto` de áudio do `producao.json`. Quem aplica é o media-producer ao transformar a fala aprovada em texto para o ElevenLabs. O audio-scriptwriter já escreve pensando nisso. Modelo, vozes e ajustes ficam em `data/vozes-elevenlabs.json`.

## O que o v4 entende

| Quero | Como escrever no texto | Exemplo |
|---|---|---|
| Emoção ou jeito de falar | **Tag entre colchetes**, antes do trecho. Tags em inglês, que é como a ElevenLabs documenta | `[softly] Deixa eu te contar uma coisa...` |
| Pausa | **Reticências** ou pontuação. Também `[pause]` / `[long pause]` | `E aí eu descobri... o detalhe.` |
| Ênfase numa palavra | **MAIÚSCULAS** na palavra | `não é falta de vontade, é falta do JEITO` |
| Pergunta ou espanto | `?` e `!` normais | `Sabe o que é isso?` |
| Pronúncia de nome difícil | **IPA entre barras**, com acento tônico (`ˈ`) | `/ˈʒiɐ̃ʒibɾi/` |
| Número, valor, data | **Por extenso**, sempre (a normalização erra) | `dezenove e noventa`, nunca `R$ 19,90` |

Tags que combinam com o narrador do squad (pessoa comum contando um segredo): `[softly]`, `[warmly]`, `[whispers]`, `[sighs]`, `[laughs softly]`, `[hesitates]`, `[serious]`, `[emotional]`, `[pause]`. Uma ou duas por áudio, onde a **Direção** do roteiro pede (ex. Direção "baixa a voz em 'pouca gente repara'" vira `[whispers] pouca gente repara`).

## O que não usar

- `<break time="..."/>`: o v4 **não aceita**. Pausa é reticências. O `gen-audios.mjs` recusa texto com `<break`.
- Tags de fonema (`<phoneme>`): não funcionam no v4. Use IPA entre barras.
- Instrução de emoção escrita como frase ("ela disse com a voz trêmula"): o modelo pode ler em voz alta. Use tag.
- Tag que briga com a voz (risada exagerada numa voz séria) ou efeito sonoro (`[applause]`, `[explosion]`): fica estranho no áudio de WhatsApp.
- Variável (`{{primeiro_nome}}`) e `{CAMPO}`: o áudio é gravado uma vez para todos (regra 5). O script recusa.
- Excesso de tags: mais de 3 por áudio soa teatral, e o narrador do squad é gente comum, não locutor.

## Ajustes da voz

- **O v4 só usa `stability` e `similarity_boost`** (e `clone_strength` em voz profissional ajustada ao v4). `speed`, `style` e speaker boost não funcionam no v4 (skill oficial text-to-speech da ElevenLabs). Ritmo e emoção vêm do texto: reticências, tags, pontuação. Para fala mais lenta no v4, frases mais curtas e mais reticências.
- `stability` mais baixo dá mais emoção e menos previsibilidade. O padrão 0.5 é o equilíbrio. Referências da ElevenLabs para o v4: conversa 0.4 / 0.75, narração 0.7 / 0.5 (stability / similarity).
- Voz clonada profissional (PVC) rende melhor no v4 do que no v3. `clone_strength` só vale para PVC ajustada ao v4.
- A ElevenLabs recomenda gerar mais de uma vez e escolher a melhor. No squad isso é só para os áudios que decidem a venda (E1 de cada versão e a oferta). Rodar `--so {ID}` de novo depois de mudar o texto ou o `seed`.

## Conferência antes de gerar

- [ ] Sem `<break`, sem `{{`, sem `{CAMPO}`, sem "Estrutura" ou "Exemplo" no texto
- [ ] Valores e números por extenso
- [ ] Tags só onde a Direção pede, no máximo 3 por áudio
- [ ] Nome próprio ou palavra rara com IPA, se a primeira geração errou

## Outros idiomas (regra 48, 15/11/2026)

O v4 fala mais de 90 idiomas. O idioma do áudio vem do `producao.json → idioma` (copiado do workflow), e o `gen-audios.mjs` manda `language_code` = `idioma.iso`.

- **Tudo o que vale acima continua valendo**, inclusive as tags em inglês entre colchetes, as reticências e as MAIÚSCULAS.
- **Número, valor e data por extenso, no idioma do lead.** Ex. `diecinueve con noventa`, `nineteen ninety`. O `gen-audios.mjs` recusa valor em algarismo em qualquer moeda (`R$`, `$`, `€`, `£`, `19.90`, `19,90`).
- **Oralidade daquele país**, sem caricatura. Não traduzir "tá", "né" ao pé da letra: usar o que uma pessoa da idade do público fala ali.
- **Sotaque é da voz.** O `language_code` só diz o idioma (`es`); quem fala com sotaque mexicano é uma voz mexicana. A voz sai de `data/vozes-elevenlabs.json → por_idioma.{codigo}.{feminino|masculino}` (ex. `es-MX`), depois `por_idioma.{iso}`, depois a brasileira do gênero. O `gen-audios.mjs --estimar` avisa quando a voz não é do país; o `buscar-vozes.mjs` acha vozes nativas daquele país na biblioteca da ElevenLabs, com a prévia, e grava a escolhida para os próximos workflows do país.
- **Fala do país.** Gírias, tratamento e ritmo do país do público, não um idioma "neutro".
- **A tradução `_pt-BR:` nunca vai para o texto do áudio.** O `extrair-producao.mjs` ignora a linha e o `gen-audios.mjs` recusa.
- **Revisão.** O `revisar-audios.mjs` transcreve no idioma do workflow. Fora do português, ele não converte algarismo em palavra: se a transcrição trouxer número em algarismo, a divergência aparece no relatório para alguém ouvir.

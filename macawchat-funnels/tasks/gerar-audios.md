# Gerar Áudios

**Task ID:** `gerar-audios`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Gerar Áudios |
| **status** | `pending` |
| **responsible_executor** | media-producer |
| **execution_type** | `Hybrid` (falas finais pelo agente, geração pelo `scripts/gen-audios.mjs`) |
| **input** | `producao.json → audios[]` e `voz` (gênero do narrador), `data/vozes-elevenlabs.json`, `ELEVENLABS_API_KEY` no `.env` da raiz |
| **output** | `output/{slug}/audios/{ID}.ogg` (voz gravada, é o que sobe no fluxo, regra 35), `{ID}.m4a` (reserva) e `audios/geracao-log.json` |
| **action_items** | 7 passos |
| **acceptance_criteria** | todo áudio do fluxo gerado em .ogg (voz gravada) + .m4a a partir de fala final, na voz do gênero do narrador, amostra ouvida |

## Passos

1. **Fala final.** Todo áudio com `final: true` e `texto` igual à fala aprovada, com ajustes só de leitura, pelo `data/guia-voz-v4.md`: número e valor por extenso, reticências onde a direção pede pausa, a Direção virando uma ou duas tags (`[softly]`, `[whispers]`), MAIÚSCULAS na palavra de ênfase, IPA entre barras para nome difícil. O script recusa `<break>`, variável, roteiro e valor em algarismo. Áudio por variante de preço (`A0N-A` a `A0N-E`) tem um item por variante, cada um com o valor dele por extenso.
2. **Voz.** `voz.genero` (feminino ou masculino) escolhe a voz em `data/vozes-elevenlabs.json`; `voz.voice_id` só para um narrador específico. Modelo padrão `eleven_v4`, com `language_code: pt`. Áudios do mesmo bloco levam o mesmo `bloco` (ex. `e1_conexao_a`) e saem encadeados (`previous_text`/`next_text`), para a entonação seguir de um para o outro. No v4 só `stability` (mais baixo = mais viva) e `similarity_boost`; velocidade e emoção vêm do texto (data/guia-voz-v4.md).
3. **Estimar** (já feito no checkpoint, repetir se o texto mudou): `node macawchat-funnels/scripts/gen-audios.mjs macawchat-funnels/output/{slug}/producao.json --estimar`
4. **Gerar.** `node macawchat-funnels/scripts/gen-audios.mjs macawchat-funnels/output/{slug}/producao.json --out macawchat-funnels/output/{slug}/audios`
5. **Pronúncia.** Antes de gerar, `output/{slug}/pronuncia.json` com o nome do produto e os termos difíceis do nicho em IPA entre barras (`{ "Termo": "/ˈipa/" }`). O gerador troca a palavra pelo IPA só no que vai para o ElevenLabs.
6. **Revisar por speech-to-text.** `node macawchat-funnels/scripts/revisar-audios.mjs macawchat-funnels/output/{slug}/producao.json --audios macawchat-funnels/output/{slug}/audios --out macawchat-funnels/output/{slug}/audios/REVISAO-AUDIOS.md` (Scribe v3, gasta crédito de STT, retomável). Áudio acima de 8% de divergência é reprovado: corrigir o texto ou o `pronuncia.json` e rodar `gen-audios --so {ID}` e a revisão de novo.
7. **Ouvir** o E1 de uma versão, uma oferta e o Pix (o ouvido humano pega o tom, que o STT não pega).

## Idioma (regra 48)

Idioma do `producao.json → idioma` (extrair-producao.mjs copia do workflow): `language_code` = `idioma.iso`, a não ser que `voz.language_code` venha explícito. O sotaque vem da voz, não do `language_code`. Voz por `data/vozes-elevenlabs.json → por_idioma.{codigo}.{genero}` (o país, ex. `es-MX`), depois `por_idioma.{iso}`, depois a brasileira do gênero. `gen-audios.mjs --estimar` avisa quando a voz não é do país; aí `node scripts/buscar-vozes.mjs --idioma {codigo} --genero {genero} [--idade idosa] --out output/{slug}/VOZES.md` lista vozes nativas daquele país com a prévia, o dono escolhe no checkpoint, e `buscar-vozes.mjs --adicionar {dono}/{voice_id} --nome "{nome}" --gravar --idioma {codigo} --genero {genero}` põe a voz na conta e grava para os próximos workflows do país. Áudio fora do pt-BR não é gerado com aviso de sotaque sem o dono aceitar. `gen-audios.mjs --estimar` mostra o idioma. `revisar-audios.mjs` transcreve no idioma.

## Veto conditions

- `final: false` → o script não gera. Volta ao audio-scriptwriter.
- Nome, cidade ou `{{variável}}` na fala → corta (regra 5).
- Sem `ELEVENLABS_API_KEY` → parar e pedir ao dono.

## Completion criteria

- [ ] `audios/*.m4a` para todo `midia_id` de áudio do `flow-spec.json`
- [ ] Caracteres gastos registrados no log

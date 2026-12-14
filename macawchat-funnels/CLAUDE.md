# macawchat-funnels · instruções para o Claude Code

Squad que cria workflows de WhatsApp X1 (material antes do Pix) para o macawchat. Entrada é o agente `funnels-chief`.

## Antes de mexer no squad

- A fonte canônica das regras é `macawchat-funnels/docs/BRIEFING-SQUAD-WORKFLOW-ZAP.md`. Regra nova ou mudada entra primeiro em `data/regras-inegociaveis.md`, com a data da decisão.
- O template de entrada (`templates/entrada-workflow.md`) é cópia exata de `macawchat-funnels/docs/TEMPLATE-ENTRADA.md`. Não mudar as perguntas sem pedido do dono, e sempre nos dois arquivos juntos. A pergunta 6 (idioma) entrou a pedido dele em 15/11/2026.
- Todo gate novo vai em `checklists/gates-workflow.md`, com ID WZ-QG-NN e dono do conserto.

## Agnóstico de nicho (regra dura)

Nenhum arquivo do squad (agentes, tasks, templates, checklists, dados, scripts) pode conter termo, cena, nome ou frase de um nicho já produzido. Os termos de cada nicho ficam em `macawchat-funnels/lexicos/{slug}.json`, que é a lista do que é proibido, não conteúdo do squad. Depois de editar qualquer arquivo do squad, rodar

```bash
node macawchat-funnels/scripts/check-agnostico.mjs macawchat-funnels
```

Ficam fora dessa varredura `lexicos/`, `docs/` (o briefing original, que usa o nicho de referência como exemplo), `tests/` (o fluxo ao vivo de referência é o caso de teste do auditor) e `output/`.

## Scripts

- Mudou `scripts/`? Rodar `node --test macawchat-funnels/tests/scripts.test.mjs`.
- Mudou `templates/flow-spec-tmpl.json`? Os testes montam e auditam o mapa padrão. Eles precisam continuar sem achado ALTO.
- `audit-macawchat.mjs` nunca escreve no arquivo auditado.
- `build-macawchat.mjs` e `build-flowspec.mjs` nunca aceitam spec sem aprovação nem URL de mídia escrita no spec. URL só vem do `midias-manifest.json`.
- Diagramador · `npm install --prefix macawchat-funnels` (marked, playwright-core). Usa o Chrome ou o Edge da máquina.

## Produção e MacawChat (14/11/2026)

- Nenhuma API paga (ElevenLabs, Nano Banana) roda sem o custo aprovado no checkpoint 1.
- `gen-images.mjs` nunca gera imagem de autoridade, prova ou depoimento. Isso é foto real do dono em `output/{slug}/midia-extra/`.
- O rascunho nasce direto pelo `criar_fluxo`: desde 14/11/2026 o FlowSpec do MCP cria leitor de comprovante, Pixel, áudio gravado, filtro do gatilho de mídia e etapa de entrada. Não existe mais fluxo-modelo. Nunca ligar a "Entrada de leads" de um funil.
- O squad nunca chama `publicar_fluxo` nem `confirmar_acao` sem o "sim" do dono na hora.
- **Todo áudio sobe em `.ogg` (voz gravada)**, regra 35: ElevenLabs → baixa → ffmpeg libopus → upload → no fluxo `url` do `.ogg` + `gravado: true`. O `.m4a` sai junto só como reserva. `build-flowspec.mjs` recusa áudio sem `.ogg`. Conferido no `validar_fluxo` em 14/11/2026 (compila).
- O bucket `meta-cdn` aceita PDF, `audio/ogg`, `audio/opus` e `audio/mp4` desde 14/11/2026.
- **Teto de 60 blocos por fluxo no MCP** (14/11/2026). `scripts/split-flowspec.mjs` divide o workflow em fluxos encadeados (tag e etapa) e `scripts/macaw-mcp.mjs` cria cada um pela chave `MACAWCHAT_API_KEY`, porque o FlowSpec inteiro passa do tamanho de uma chamada do chat. `macaw-mcp.mjs` recusa `publicar_*`, `confirmar_acao` e `colocar_agente_na_etapa`.

## Squad agressivo (14/11/2026)

- Zero compliance de copy (regra 38). Não amaciar promessa, vilão, urgência nem cobrança por precaução. O jurídico do dono revisa depois.
- Só 4 linhas de segurança (regras 11, 13 e 14, gate WZ-QG-22): não mandar parar ou trocar remédio nem prometer cura de doença grave; dose e sinal de parar no D01 em produto ingerido; nenhuma prova inventada vendida como real; cobrança sem ameaça, sem terceiros e sem humilhação pública.
- Revisão Diamand (`agents/diamand-reviewer.md`, lente `aiox-ad-writer/agents/sexy-canvas-writer.md`) antes do checkpoint (regra 39).
- Bases vivas em `docs/` (fora da varredura de nicho): `docs/aprendizados.md` (resultado de cada teste e voz do lead) e `docs/biblioteca-funis/` (fluxos que rodam) e `docs/funis-concorrentes/` (funis de outras operações escaladas, copiados como lead; levar estrutura e régua, nunca frase nem produto). Intake, diamand-reviewer e flow-architect leem antes de propor.

## Upsell (15/11/2026)

- Modalidade separada, `*novo-upsell {slug}` (`tasks/novo-upsell.md`), a partir do front aprovado. O front continua sem bloco de upsell (regra 17).
- Dois níveis planejados juntos · Upsell 1 (5 produtos complementares ao front) e Upsell 2 (5 complementares ao front e ao U1, só para quem comprou o U1).
- Regra 51 (16/11/2026) · o funil nasce com uma coluna para cada upsell (Oferta Upsell 1, Upsell 1, Oferta Upsell 2, Upsell 2), nunca "Upsell" só. Quem compra só o U1 fica em Upsell 1. Quem compra os dois termina em Upsell 2. As tags "Upsell 1 {Produto}" e "Upsell 2 {Produto}" nascem com o funil. Nunca repetir produto nem promessa (regra 45, `check-escada.mjs`). A escada é aprovada pelo dono no checkpoint 0.
- Pague primeiro (regra 46) · oferta, Pix, R1 a R4, comprovante, entrega na hora, agradecimento, ponte. 5 preços (R$ 19,90 · 29,90 · 47 · 67 · 97) em fatorial com as 5 ofertas. Preço só no texto.
- Produto sempre com nome + benefício agressivo, promessa mais forte que a do front (regra 47), com revisão Diamand.
- 1 ebook por produto, até 20 páginas. Espinha em `data/espinha-upsell.yaml`, escada em `data/escada-upsell.md`.

## Idioma (15/11/2026)

- Regra 48. Todo workflow novo pergunta idioma e país principal (pergunta 6, os dois obrigatórios). O upsell herda os do front. O país decide o jeito de escrever e o sotaque da voz.
- Texto, áudio, ebooks, capas, sumário, base de dúvidas e agente paralelo saem no idioma do lead, nativo, nunca tradução literal. Interno (tags, colunas, nome do fluxo, instrução do leitor, direções, workflow) fica em pt-BR.
- No workflow, fora do português, cada fala tem a linha `> _pt-BR: …_` abaixo, só para o dono ler. `extrair-producao.mjs` ignora; `gen-audios.mjs` e `build-flowspec.mjs` recusam.
- O idioma fica em `idioma` (`nome`, `pais`, `codigo` BCP-47 com a região do país, `iso`), resolvido por `scripts/lib/idioma.mjs`. Sem o campo, vale pt-BR (workflows antigos não mudam).
- Sotaque é da voz, não do `language_code`. Voz do país em `data/vozes-elevenlabs.json → por_idioma.{codigo}`; `scripts/buscar-vozes.mjs` busca vozes nativas do país na biblioteca da ElevenLabs (só leitura) e, depois da escolha do dono, `--adicionar ... --gravar` põe na conta e grava. Áudio fora do pt-BR não sai com aviso de sotaque sem o dono aceitar.
- Scripts: `gen-audios` (language_code e voz do país por `por_idioma`, aviso de sotaque), `buscar-vozes`, `revisar-audios` (Scribe no idioma), `transcribe-audios --idioma`, `audit-macawchat --idioma`, `build-flowspec` (recusa texto fixo do template em pt), `build-ebooks` (`<html lang>` e `rotulos.sumario`), `check-agnostico` (léxicos com qualquer alfabeto).
- Gates WZ-QG-37 e WZ-EB-13.
- Pagamento fora do Brasil · regra 50, na seção abaixo.

## Rastreio de vendas (16/11/2026)

- Regra 49. Cada produto tem a sua integração "Análise de mídia" em "Trackear vendas", com o nome do produto. Front e upsell usam a mesma. Nunca a de outro produto.
- O squad cria pelo MCP: `criar_integracao_de_pagamento` com "Análise de mídia: {Produto}" (não duplica se já existe) e renomeia antigas com `editar_integracao_de_pagamento` (os blocos guardam o id). Disponível desde 16/11/2026.
- `build-flowspec.mjs` recusa rastreio vazio ou sem o nome do produto (gate WZ-QG-38).

## Contas de outros usuários (19/11/2026)

- O squad cria e sobe workflows na conta MacawChat de outros usuários, com a ElevenLabs deles. As chaves do dono não mudam e continuam o padrão.
- Chaves no `.env` da raiz, seção "MacawChat · contas de outros usuários": `MACAWCHAT_API_KEY__<SLUG>`, `ELEVENLABS_API_KEY__<SLUG>` e, opcional, `ELEVENLABS_VOICE_ID__<SLUG>`. O sufixo é o slug em maiúsculas com `_`.
- Conta ativa: `--conta <slug>` em qualquer script (ou `MACAW_CONTA`). Nos áudios, também o campo `"conta"` do `producao.json`, gravado no intake. Conta ativa sem a chave dela faz o script parar (exit 3). Nunca cai na chave do dono.
- `node macawchat-funnels/scripts/contas.mjs` lista as contas, e `contas.mjs testar [<slug>]` confere as chaves (só leitura).
- O conector MacawChat do Claude (skill `macawchat`) é da conta do dono. Para a conta de outro usuário, **toda** chamada ao MCP passa por `macaw-mcp.mjs ... --conta <slug>` (criar, validar, `ler_fluxo`, pastas, `criar_integracao_de_pagamento`, consultas). Publicar é no app da conta dele, com o "sim" do dono.
- Pix, conta XPAG, Pixel e rastreio "Análise de mídia" são da conta do usuário e vêm da entrada do workflow. Mídia continua no bucket `meta-cdn` do dono (URL pública). Gemini (imagens, transcrição) continua a do dono.
- Vozes: `ELEVENLABS_VOICE_ID__<SLUG>` (voz da conta dele) vence a voz por gênero, salvo `voz.voice_id` no `producao.json`. Sem ela, valem as de `data/vozes-elevenlabs.json` (biblioteca). Se a ElevenLabs dele recusar a voz, `buscar-vozes.mjs --adicionar ... --conta <slug>` põe na conta dele, sem `--gravar` (o arquivo de vozes é do squad).
- A conta fica registrada em `flow-spec.json`, `producao.json` e `MACAW.md` do slug.

## Transcrição

O `*auditar-workflow` transcreve os áudios com a `GEMINI_API_KEY`, procurada no ambiente e nos `.env` acima da pasta do script. Sem ela, a auditoria fica só estrutural e o relatório avisa.

## Entregas

Tudo vai em `macawchat-funnels/output/{slug}/`, que fica fora do git (regra do `.gitignore` da raiz). Versões novas não sobrescrevem as antigas. O léxico de cada nicho produzido vai em `macawchat-funnels/lexicos/{slug}.json` e é versionado, porque é ele que trava a cópia entre nichos.

## Pagamento fora do Brasil (16/11/2026)

- Regra 50. País fora do Brasil cobra pelo bloco nativo `pagamento` (XPAG) do MacawChat, na moeda do país (México: SPEI e OXXO). Cada lead recebe CLABE e referência próprias. A confirmação é automática (saída `pago`), então não há leitor de comprovante, gatilho de mídia, fluxo Comprovante nem rastreio "Análise de mídia", e nenhum texto pede comprovante.
- `scripts/lib/xpag.mjs` (`paraXpag`) converte o mapa padrão para o modelo XPAG. A moeda fica em `moeda.codigo` no `flow-spec.json`.
- `build-flowspec.mjs --xpag "<Conta XPAG>"` monta o bloco e o Pixel na moeda. Ele recusa moeda estrangeira sem bloco, bloco sem conta e Pixel em outra moeda. `split-flowspec.mjs` dá nome ao preço com o símbolo (`Preço MX$ 100`) e não cria o fluxo Comprovante. `audit-macawchat.mjs` lê o preço do bloco e confere conta, saídas e moeda do Pixel. `resultado-ab.mjs` usa o símbolo de `moeda` da coleta.
- Mesmo produto em outro país · `"mesmo_produto": ["<slug>"]` no léxico. O `check-agnostico.mjs --atual` não acusa o léxico do mesmo produto (as linhas `_pt-BR:` usam os termos dele).
- Gate WZ-QG-39. O MacawChat não aceita imagem com URL em variável: o código de barras do OXXO vai como link no texto.

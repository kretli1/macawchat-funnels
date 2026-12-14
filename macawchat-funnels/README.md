# macawchat-funnels

Criador de workflows de WhatsApp X1 para o macawchat, com o material entregue antes do Pix. Cobre só o produto do front, do primeiro contato ao pós-pagamento. Agnóstico de nicho e de mecanismo.

Ativação · `/funnels` no Claude Code (instalação no `README.md` da raiz)

## Como usar

1. `*entrada` mostra o template de 6 perguntas (`templates/entrada-workflow.md`), a última é o idioma e o país principal do lead. Copie, responda e cole no `*novo-workflow`. Sem eles, o chief pergunta antes de começar.
2. O squad entrega o workflow para leitura em `macawchat-funnels/output/{slug}/WORKFLOW-ZAP-{SLUG}-v1.md` e **para**.
3. Você aprova o texto **e a estimativa de custo** (caracteres no ElevenLabs, imagens no Nano Banana), ou pede `*refazer-bloco {id}`. Se quiser usar ebooks que já tem, aponte a pasta aqui.
4. Com a aprovação, `*produzir-tudo` faz o resto sozinho.
   - Escreve os **5 ebooks** em markdown, cria o **design system** e diagrama em **PDF** (A5, para celular).
   - Gera **capas e ilustrações** no Nano Banana e os **áudios** no ElevenLabs (.m4a).
   - Sobe tudo no Supabase (`meta-cdn`) e grava o `midias-manifest.json`.
   - Cria o fluxo como **rascunho no MacawChat** pelo MCP, com o teste A/B de 5 versões, leitor de comprovante e Pixel, e devolve o link.
5. Você revisa no app. Publicar é com você (ou diga "pode publicar" e confirme).

Alternativa · `*gerar-json` entrega o arquivo de importação `{slug}.macawchat.json` (mídia pelo manifest, ou vazia) e o `MIDIAS.md`.

Segundo modo · `*auditar-workflow {json}` lê um export que já existe e devolve um relatório de problemas. Não altera o arquivo.

## Comandos

| Comando | O que faz |
|---|---|
| `*novo-workflow` | Entrada de 6 perguntas → workflow para leitura (fase 1). Para no checkpoint |
| `*novo-upsell {slug}` | Upsell 1 e Upsell 2 a partir do front aprovado: escada de 10 produtos sem repetir (checkpoint 0), pague primeiro, 5 ofertas × 5 preços por nível, revisão Diamand, mídia e rascunho no MacawChat (regras 45 a 47) |
| `*variar-preco` | Teste A/B de 5 versões (ângulo do E1 + preço). Confere que a cobrança não cita valor |
| `*refazer-bloco {id}` | Reescreve um bloco mantendo o resto, em versão nova |
| `*produzir-tudo` | Com workflow e custo aprovados. Ebooks, imagens, áudios, subida e rascunho no MacawChat |
| `*produzir-midia` | Só a mídia: 5 ebooks (md → design system → PDF), imagens, áudios |
| `*subir-midia` | Sobe a mídia no Supabase e grava o `midias-manifest.json` |
| `*subir-macawchat` | Cria os 15 fluxos em rascunho no MacawChat (Front, Ângulo A a E, Preço ×5, Cobrança, Comprovante, Pós-venda; teste fatorial 5 × 5, regras 37 e 44). Nunca publica |
| `*revisar-diamand` | Revisão agressiva pelo Sexy Canvas (André Diamand), roda sozinha antes do checkpoint |
| `*ler-resultado {produto}` | Resultado do teste A/B por versão, funil por coluna e vendas. Grava em `docs/aprendizados.md` |
| `*ouvir-leads {produto}` | Objeções, dúvidas e palavras reais dos leads, lidas no MacawChat |
| `*biblioteca` | Estrutura e números dos fluxos publicados, em `docs/biblioteca-funis/` |
| `*gerar-json` | Alternativa. Arquivo de importação do macawchat (mídia pelo manifest ou vazia) |
| `*trocar-narrador {nome}` | Aplica o nome do especialista parceiro e lista os áudios a regravar |
| `*auditar-workflow {json}` | Relatório de problemas de um export existente, sem alterar nada |

## Agentes

| Agente | Papel | Lente |
|---|---|---|
| `funnels-chief` | Orquestra as fases e o checkpoint | — |
| `intake-strategist` | Lê as 6 respostas e deriva as propostas | John Carlton |
| `flow-architect` | Mapa de nós, tempos, sorteio, CRM, analisador, pixel | — |
| `audio-scriptwriter` | Fala de cada bloco | Ry Schwartz |
| `text-writer` | Versão curta em texto de cada bloco | Joe Sugarman |
| `pix-closer` | Pix, cobrança, lembretes e teste de preço | Dan Kennedy |
| `deliverables-producer` | PDFs, lista de produção, mídia de autoridade, troca do narrador, base de dúvidas | — |
| `workflow-auditor` | 38 gates e auditoria de JSON | — |
| `json-assembler` | Arquivo de importação (`*gerar-json`) | — |
| `diamand-reviewer` | Revisão agressiva antes do checkpoint: um Power Combo por versão, gatilhos ativados, Mapa Sexy Canvas | André Diamand |
| `ebook-author` | Os 5 ebooks em markdown, na voz do narrador | — |
| `ebook-designer` | Design system dos ebooks e diagramação em PDF | — |
| `media-producer` | Áudios no ElevenLabs, imagens no Nano Banana, estimativa de custo | — |
| `macaw-publisher` | Upload, FlowSpec e rascunho no MacawChat pelo MCP | — |

As lentes vêm dos clones já validados em `aiox-copy/agents/`. Ver `data/fontes-e-mentes.md`.

## Regras que não mudam

Resumo de `data/regras-inegociaveis.md`.

- Material antes do Pix para todo mundo que responde, inclusive quem diz não. Qualquer resposta avança.
- Dúvidas ficam com o agente paralelo, que recebe a `BASE-DUVIDAS.md`. Nunca viram ramo do workflow.
- Todo bloco tem áudio e texto com a mesma mensagem em palavras diferentes, e uma pergunta só.
- Teste A/B de 5 versões em todo workflow, já no rascunho do MacawChat: cada ramo (20%) com um ângulo de E1 e um preço próprios, de R$ 9,90 a R$ 49,90.
- Sem E2. A dor funda vai no E1 e a resposta ao E1 leva direto à oferta.
- Valor só na oferta e no Pix. Cobrança, lembretes e remarketing sem valor.
- Sem upsell, sem grupo, sem downsell.
- Narrador fictício até a parceria, com lista de troca e pedidos de mídia de autoridade.
- **Squad agressivo, zero compliance de copy** (regra 38): o jurídico do dono revisa depois. Só 4 linhas de segurança seguram o texto (sem mandar parar remédio nem prometer cura de doença grave, dose e sinal de parar em produto ingerido, sem prova inventada vendida como real, cobrança sem ameaça e sem exposição).
- Revisão Diamand antes do checkpoint (regra 39).
- Produção só depois da aprovação do texto e do custo. URL de mídia só do `midias-manifest.json`.
- 5 ebooks antes do Pix, um degrau da escada por ebook.
- Imagem de IA nunca é prova. Autoridade e prova social são foto real, que você manda em `midia-extra/`.
- O squad nunca publica. Entrega o rascunho no app e para.
- **Idioma e país obrigatórios** (regra 48, pergunta 6). Texto, áudio, ebooks e base de dúvidas saem no idioma e no jeito do país do lead, escritos como nativo, e a voz do ElevenLabs tem o sotaque daquele país (`scripts/buscar-vozes.mjs` acha e grava a voz). O workflow de aprovação fica em pt-BR, com a tradução `_pt-BR:` abaixo de cada fala, que nunca vai para o fluxo nem para o áudio. O upsell herda o idioma do front. O pagamento continua Pix e R$ por enquanto (país e moeda são a próxima etapa).

## Scripts

| Script | Uso |
|---|---|
| `scripts/audit-macawchat.mjs` | Auditoria determinística de um export (caminhos, sorteio, valor, Pix, último, promessa, beco, voz) |
| `scripts/transcribe-audios.mjs` | Transcreve os áudios de um export via Gemini (`GEMINI_API_KEY`), retomável |
| `scripts/build-macawchat.mjs` | Monta o arquivo de importação a partir do `flow-spec.json` aprovado. Recusa sem aprovação ou com URL no spec. `--manifest` preenche a mídia |
| `scripts/check-agnostico.mjs` | Procura termos e frases de outros nichos (os léxicos de `lexicos/`, um por nicho já produzido) |
| `scripts/extrair-producao.mjs` | Lê o workflow aprovado e monta o `producao.json` (áudios, PDFs, imagens). Marca fala que ainda não é final |
| `scripts/gen-audios.mjs` | ElevenLabs → `.m4a`. Só fala final, retomável, `--estimar` conta os caracteres |
| `scripts/gen-images.mjs` | Nano Banana (Gemini). Capa, ilustração, explicativa. Recusa autoridade e prova |
| `scripts/build-ebooks.mjs` | Markdown + design system → PDF A5 com capa, sumário e página numerada (Chrome/Edge do sistema) |
| `scripts/upload-supabase.mjs` | Sobe a mídia no `meta-cdn`, testa cada URL e grava o `midias-manifest.json` |
| `scripts/resultado-ab.mjs` | Conversão e receita por lead de cada versão, funil por coluna e o toque que mais converte, a partir da coleta do MCP |
| `scripts/revisar-audios.mjs` | Transcreve os áudios (ElevenLabs Scribe) e compara com o texto: palavra trocada, trecho que sumiu, número errado |
| `scripts/build-flowspec.mjs` | `flow-spec.json` aprovado + manifest + funil, pixel, integração e conta → FlowSpec do MCP (leitor, Pixel, áudio gravado, sem ciclo, saídas ligadas, limites) |
| `scripts/split-flowspec.mjs` | Divide o FlowSpec na distribuição padrão (regra 44): Front, Ângulo A a E, Preço R$ 9,90 a 49,90 (teste fatorial 5 × 5), Cobrança 1..N, Comprovante e Pós-venda, cada um com até 60 blocos, ligados por tag e etapa e numerados por nível (00 Front, 01 Ângulos, 02 Preços, 03.. Cobranças, Comprovante e Pós-venda no fim) |
| `scripts/macaw-mcp.mjs` | Cliente do MCP pela `MACAWCHAT_API_KEY`: valida e cria cada fluxo em rascunho. Nunca publica nem confirma |
| `scripts/check-escada.mjs` | Lê `output/{slug}/upsell/ESCADA.json` e recusa produto ou promessa repetida entre front, Upsell 1 e Upsell 2 (regra 45) |

Testes · `node --test macawchat-funnels/tests/scripts.test.mjs` · Dependências do diagramador · `npm install --prefix macawchat-funnels`

## Credenciais (no `.env` da raiz)

| Variável | Para quê |
|---|---|
| `ELEVENLABS_API_KEY` | Áudios (modelo `eleven_v4`). A voz sai do gênero do narrador, em `data/vozes-elevenlabs.json` (feminina e masculina) |
| `GEMINI_API_KEY` | Imagens (Nano Banana) e transcrição. Para imagem, o projeto da chave precisa de faturamento ativo |
| `VITE_SUPABASE_URL`, `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN` | Upload no bucket `meta-cdn` |

O MCP do MacawChat precisa estar conectado (`https://mcp.macawchat.com/mcp`).

## Estrutura

```
macawchat-funnels/
├── agents/       13 agentes
├── tasks/        22 tasks (Task Anatomy)
├── checklists/   gates-workflow (38 gates), ebooks (WZ-EB), midia-upload (WZ-MU), auditoria-json, checkpoint-aprovacao
├── templates/    entrada-workflow, workflow-fase1, relatorio-auditoria, flow-spec (mapa padrão), producao, design-system, ebook-base.css
├── data/         espinha, regras, preço, cadências, escada, tom, analisador e CRM, esquema macawchat, dúvidas, fontes, guia-ebooks
├── scripts/      audit, transcribe, build, check-agnostico, extrair-producao, gen-audios, gen-images, build-ebooks, upload-supabase, build-flowspec (+ lib/)
└── tests/        testes de contrato dos scripts
```

## Pendências que dependem da plataforma ou do usuário

Ver `data/esquema-macawchat.md`. Principais, o formato em que o agente paralelo consome a base de dúvidas, se o campo `midia_id` passa na importação, se a plataforma deduplica o Purchase, e se existe nó de horário para a pausa noturna.

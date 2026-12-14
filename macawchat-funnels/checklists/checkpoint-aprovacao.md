# Checkpoint de aprovação (entre a fase 1 e a produção)

O squad para aqui. A produção (ebooks, imagens, áudios, subida e rascunho no MacawChat) só começa com aprovação explícita do usuário, **incluindo o custo**.

## O que vale como aprovação

- "Aprovado", "pode produzir", "pode gerar o JSON", "segue" ou equivalente inequívoco, **sobre a versão entregue** (WORKFLOW-ZAP-{SLUG}-v{N}.md) **e sobre a estimativa de custo** que veio com ela.
- Aprovação parcial ("aprovado, menos o bloco E3") **não** é aprovação. O bloco volta por `*refazer-bloco` e o workflow sai em v{N+1}.
- Silêncio, elogio ("ficou bom") ou pergunta não são aprovação. O chief pergunta "aprova a v{N} para eu gerar o JSON?".

## O que o chief registra quando aprova

- [ ] No topo do workflow, `Aprovado por {usuário} em {aaaa-mm-dd}, versão v{N}`
- [ ] No `flow-spec.json`, `aprovacao.aprovado: true`, `por`, `em`, `versao_workflow`
- [ ] O `idioma` do topo do workflow igual ao do `flow-spec.json` (padrão pt-BR, regra 48)
- [ ] As propostas que o usuário cortou ou mudou foram aplicadas antes de aprovar (âncora, números, pausa noturna, motivo da cobrança, PDFs extras)

## O que o usuário decide no checkpoint (o chief lista, uma linha cada)

0. Idioma e país do lead (pergunta 6), o código (ex. `es-MX`) e o "jeito do país" da seção 2. Fora do português, cada fala vem com a tradução `_pt-BR:` logo abaixo, só para o dono ler (regra 48)
1. Narrador fictício (nome, idade, papel, história), coerente com a cultura do idioma
2. Tom de voz
3. Detalhe secreto e como ele fecha no E4
4. A dor funda do E1 (o que ela custa e por que o que ele já tentou não resolveu) e os 5 ângulos do teste A/B, um por ramo, com o preço de cada um
5. Escada de benefícios e escopo dos PDFs
6. Dose e sinal de parar (só se o produto se ingere, vai no D01)
7. Palavra-chave do gatilho (vale também para a frase pronta do anúncio)
8. Explicação do nome no banco
9. Âncora de preço, números pessoais e "os outros já pagaram", se propostos
10. Horário da cobrança extra (F8 a F16, de 2 em 2 horas): padrão 8h às 21h; fora dele o toque é pulado
11. Se o número usa a API oficial do WhatsApp (muda o toque do dia seguinte e o retorno)
12. Motivo verdadeiro da cobrança, se proposto
13. Os 5 ebooks (título e degrau de cada um) ou a pasta de ebooks prontos que entra no lugar
14. A voz do narrador no ElevenLabs, com o sotaque do país. Fora do pt-BR, sem voz do país em `por_idioma.{codigo}`, o media-producer traz 3 a 5 candidatas de `buscar-vozes.mjs` com o link da prévia, e o dono escolhe uma
15. Custo estimado · caracteres no ElevenLabs (`gen-audios.mjs --estimar`) e número de imagens no Nano Banana (`gen-images.mjs --estimar`)
16. Fotos reais e vídeos que o dono precisa mandar (autoridade, prova, V0N), que vão em `output/{slug}/midia-extra/`
18. Agentes · o agente de dúvidas (sempre) e se quer também o agente de cobrança, em rascunho, para quem responde no meio da régua
19. Revisão Diamand · os 5 Power Combos (um por versão) e o arquétipo do narrador, na seção "Revisão Diamand" do topo
17. No MacawChat · o nome do funil do produto, a conta de WhatsApp do narrador, o pixel e a integração "Análise de mídia" própria do produto, com o nome dele (regra 49; nomes do `catalogo`)

## Veto

- Gate WZ-QG reprovado no relatório do auditor → não há checkpoint. O workflow volta para conserto antes de ir ao usuário.
- Pedido de ajuste depois da aprovação → a aprovação cai, volta para a fase 1.

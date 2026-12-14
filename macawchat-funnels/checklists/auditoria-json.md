# Checagens do *auditar-workflow (WZ-AU)

Seção 13 do briefing. Roda sobre um export macawchat que já existe e **não altera o arquivo**. O script `scripts/audit-macawchat.mjs` cobre o que é determinístico. O `workflow-auditor` cobre o que precisa de leitura (imagens, tom, gates de conteúdo).

## Antes de rodar

- [ ] O arquivo é um export `macawchat_flow: 1`
- [ ] Transcrição feita com `scripts/transcribe-audios.mjs` (precisa de `GEMINI_API_KEY`). Sem ela, o relatório diz no topo que a auditoria ficou estrutural
- [ ] Gênero do público informado (`--genero`), para a checagem de concordância
- [ ] Imagens abertas uma a uma (o auditor baixa e olha cada `image`)

## Estrutura (só o JSON) · script

| ID | Checagem | O script reporta como |
|---|---|---|
| WZ-AU-01 | Resposta em texto que cai num beco (o fluxo para ou espera dias e a régua some) | Resposta em texto cai num beco |
| WZ-AU-02 | Etapa do CRM marcada antes da oferta | Etapa do CRM fora da hora |
| WZ-AU-03 | Áudios empilhados antes dos textos a que se referem | Ordem dos itens no nó |
| WZ-AU-04 | Mais de uma pergunta por bloco | Mais de uma pergunta no bloco |
| WZ-AU-05 | Mensagem depois do toque "último" | Mensagem depois do "último" |
| WZ-AU-06 | Downsell | Downsell |
| WZ-AU-07 | Sorteio (rótulos fora da ordem, pesos que não somam 100, medir_por, random_every_time, preço repetido) | Sorteio |
| WZ-AU-08 | Gatilho de mídia sem filtro, gatilho de palavra sem `once` | Gatilho de mídia sem filtro · Gatilho sem "uma vez" |
| WZ-AU-09 | Nó sem saída, espera sem timeout, nó solto | Nó sem saída · Espera sem timeout · Nó solto |
| WZ-AU-10 | Piso do analisador acima do menor preço, Purchase sem o valor lido | Piso do analisador · Purchase sem o valor lido · Purchase ausente |
| WZ-AU-11 | Convite de grupo no front | Só o front |
| WZ-AU-12 | Travessão e dois-pontos em balão | Voz · travessão · Voz · dois-pontos |

## Conteúdo (precisa da transcrição) · script + auditor

| ID | Checagem | Quem |
|---|---|---|
| WZ-AU-13 | Áudio contradiz balão (tipo de chave falado diferente da chave do balão) | script |
| WZ-AU-14 | Áudio promete o que não vem (vídeo, link, mensagem para encaminhar) | script |
| WZ-AU-15 | Valor na cobrança, ou valor de outro ramo saindo para todos | script |
| WZ-AU-16 | Chave do áudio, do balão e do analisador divergentes | script |
| WZ-AU-17 | Gênero do público | script (lista de formas comuns) + auditor (leitura) |
| WZ-AU-18 | Par áudio e texto ausente, ou texto copiando o áudio | script |
| WZ-AU-19 | Imagem que não combina com o bloco ou não gera autoridade | auditor |
| WZ-AU-20 | Os gates de `gates-workflow.md` que dependem do que é falado (02, 03, 04, 05, 08, 09, 21, 22, 23, 24) | auditor |

## Relatório (`templates/relatorio-auditoria-tmpl.md`)

- [ ] Resumo no topo, com quantos problemas, quantos afetam venda direto (Pix, cobrança parada, valor errado) e se a transcrição foi feita
- [ ] Um item por problema, com o nó (`ref`), o caminho, a fala ou o balão citado, o que o lead vive e a correção sugerida, do mais grave para o menos grave
- [ ] No fim, a lista do que está certo e deve ser mantido
- [ ] Frase explícita de que o JSON não foi alterado
- [ ] Achado do script que o auditor julgou falso positivo fica no relatório, marcado "revisado, não é problema", com o motivo

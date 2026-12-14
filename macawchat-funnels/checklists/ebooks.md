# Gates dos ebooks (WZ-EB)

Rodados pelo `workflow-auditor` antes do `*subir-midia`. Gate em FAIL volta ao dono do conserto. Decisão do dono de 14/11/2026.

| ID | Gate | Reprova quando | Como checar | Dono do conserto |
|---|---|---|---|---|
| WZ-EB-01 | Coleção | não são 1 principal + 4 bônus (D01 a D05), ou os bônus 1 e 2 não vão no E4 e os 3 e 4 não vão no E8 | `producao.json → ebooks[]` e `ebooks/pdf/ebooks.json` | ebook-author |
| WZ-EB-02 | Escada | dois ebooks no mesmo degrau, ou D01 que não é o método | manual, contra `data/guia-ebooks.md` | ebook-author |
| WZ-EB-03 | Promessa | ebook promete algo que o workflow aprovado não promete | manual, comparar com seções 2 e 4 | ebook-author |
| WZ-EB-04 | Linha de segurança | ebook manda parar ou trocar remédio, promete cura de doença grave, ou produto ingerido sem dose e sinal de parar no D01. Promessa forte e garantia são liberadas (regra 38) | manual | ebook-author |
| WZ-EB-05 | Prova | depoimento, número ou estudo que o workflow não aprovou; fato do narrador fora da lista de troca | manual | ebook-author |
| WZ-EB-06 | Agnóstico | termo de outro nicho | auto, `check-agnostico.mjs output/{slug}/ebooks/md --atual {slug}` | ebook-author |
| WZ-EB-07 | Loop do E1 | o detalhe revelado no E4 não está explicado no D01 | manual | ebook-author |
| WZ-EB-08 | Legibilidade | contraste do texto abaixo de 7:1, corpo abaixo de 12 pt, mais de 2 fontes | `design-system/tokens.json` | ebook-designer |
| WZ-EB-09 | Diagramação | ebook sem capa, sem sumário (2+ capítulos), tabela ou caixa cortada no meio | olhar o `.html` de cada ebook | ebook-designer |
| WZ-EB-10 | Imagem | imagem gerada por IA usada como prova social, autoridade ou depoimento; texto torto dentro da imagem | olhar `imagens/` e `producao.json → imagens[].uso` | media-producer |
| WZ-EB-12 | Tamanho | ebook com mais de 20 páginas (capa e sumário contam) | auto, `build-ebooks.mjs` recusa | ebook-author |
| WZ-EB-11 | Nome do arquivo | nome do PDF diferente do título aprovado | `ebooks/pdf/ebooks.json` | ebook-designer |
| WZ-EB-13 | Idioma | título, capa, sumário ou corpo fora do idioma do workflow, tradução literal, fonte sem os glifos do idioma, ou `<html lang>` diferente de `producao.json → idioma.codigo` (regra 48) | `build-ebooks.mjs` (lang e `rotulos.sumario`, obrigatório fora do pt) e leitura do `.html` | ebook-author (texto), ebook-designer (fonte e sumário) |
| WZ-EB-14 | Capa de revista | página 1 sem a capa de revista, foto sem a expert ou sem o produto, texto escrito pela IA na foto, nome ou logo de revista real, número de página em cima da capa (regra 53) | `build-capas.mjs` (`problemasCapa`) e `ebooks.json → capa_revista` | ebook-designer |

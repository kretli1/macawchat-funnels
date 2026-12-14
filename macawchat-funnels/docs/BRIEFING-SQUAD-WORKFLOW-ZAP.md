# Briefing · Squad criador de workflows de WhatsApp (X1, material antes do Pix)

Escrito em 21/10/2026 a partir do export de um fluxo ao vivo no MacawChat (o **fluxo de referência**, com 21 áudios transcritos) e de duas instâncias já roteirizadas.

> Nesta versão compartilhada, a copy dos fluxos de referência foi retirada. Ficam a estrutura, os tempos, as regras e os bugs encontrados, que é o que o squad usa.
Destino: colar no `squad-creator-pro` (`*create-squad`) num terminal novo. Este arquivo foi feito para ser lido sem nenhum outro contexto.

Fontes
- `tests/fixtures/fluxo-referencia-front.macawchat.json` · o export do fluxo de referência (nós, conexões, teste A/B), com os textos trocados por frases neutras
- `tests/fixtures/fluxo-referencia-front.transcricoes.json` · o texto falado em cada áudio, por nó, também neutro (mantém só o que o auditor confere: preço, Pix, promessas, "último", gênero)

---

## 1 · O que o squad faz, numa frase

Recebe as respostas de um template fixo de 5 perguntas (público, dor, nome chiclete do mecanismo único, entregável e Pix) e devolve **o workflow de WhatsApp inteiro pronto para montar**: cada bloco com o que é áudio (roteiro falado), o que é texto (balão), o que é imagem, PDF e vídeo, os tempos de espera, o caminho de quem responde e de quem não responde, o teste A/B de preço, o analisador de comprovante, as etiquetas de CRM e a lista de tudo que precisa ser produzido.

O squad **replica as etapas e a estratégia** do fluxo de referência. Ele **não replica as frases**. O fluxo de referência é um exemplo de como cada etapa foi cumprida num nicho, não um molde de palavras.

**O squad é agnóstico de nicho e de mecanismo.** O fluxo de referência foi usado só como base para entender a estrutura. A próxima rodada pode ser qualquer produto. Nada no squad (agentes, tarefas, templates, checklists, exemplos) pode depender do nicho, do público, do nome do narrador ou do preço de um funil anterior. Tudo que é do nicho entra pelas perguntas da entrada (seção 8). Os exemplos deste briefing servem para ilustrar a função de cada etapa e não devem virar texto padrão do squad.

**Duas fases, com aprovação no meio.**
1. **Fase 1 · Workflow.** O squad escreve o workflow completo para leitura (mapa, blocos, áudios, textos e lista de mídias).
2. **Checkpoint humano.** O usuário lê e aprova, ou pede ajustes por bloco.
3. **Fase 2 · JSON.** Só depois da aprovação o squad gera o JSON para colar no macawchat. Os campos de áudio, vídeo e imagem vão **vazios**, porque o usuário sobe as mídias na plataforma depois.

---

## 2 · O contexto do funil (de onde o lead vem)

1. Anúncio (hoje no Meta).
2. **VSL curta** que explica o mecanismo único, mostra como funciona e gera curiosidade. Ela não entrega o segredo.
3. Clique abre o WhatsApp com uma frase pronta que contém a **palavra-chave do produto**, que dispara o workflow. Ela muda a cada produto. O squad propõe a palavra a partir do nome chiclete do mecanismo (por exemplo "travesseiro" num truque do travesseiro) e ela vale ao mesmo tempo para a frase pronta do anúncio e para o gatilho do workflow.
4. O workflow automático assume. O narrador fala como se fosse ele mesmo atendendo (nos fluxos de referência, uma narradora de 63 anos e um narrador de 67, os dois fictícios). Os áudios são de voz clonada no ElevenLabs.
   **O narrador nasce com nome fictício.** Os workflows são feitos para parcerias com especialistas. Quando a parceria fecha, o nome gerado é trocado pelo nome real de quem autorizou o uso (por exemplo, um médico conhecido), e as fotos de autoridade passam a ser dele. O squad precisa deixar essa troca fácil (ver seção 8 e a lista de mídias da seção 7).
5. O **material vai antes do pagamento**. O lead recebe, depois faz o Pix.
6. Comprovante validado por IA, Purchase no pixel e bônus liberado.

**Escopo atual · só o produto do front.** Regra do usuário de 21/10/2026. O squad cria o workflow do produto de entrada, do primeiro contato até o pós-pagamento. Upsell, order bump, grupo e qualquer oferta depois da compra ficam fora deste momento. O grupo é entregue no começo do workflow de upsell, que é outro workflow. O squad não escreve, não sugere e não reserva bloco para nada disso.

O público muda a cada produto e vem da pergunta 1 da entrada. Nos produtos feitos até agora ele foi 55+, com pouca intimidade com Pix (muitas vezes quem paga é um filho), desconfiado de golpe e muito honesto, que se ofende se for tratado como caloteiro. Isso é histórico, não padrão. Tudo que o squad decide por causa do público (tom, mensagem para encaminhar a quem faz o Pix, passo a passo de copiar a chave) sai da resposta da entrada.

---

## 3 · A espinha · as etapas que o squad precisa cumprir, sempre nesta ordem

Esta é a parte que não muda de produto para produto. Cada etapa tem uma **função**. O squad escreve a etapa nova a partir da função, nunca a partir da frase de um funil anterior.

| # | Etapa | Função (o que tem que acontecer na cabeça do lead) | Saída esperada do lead |
|---|---|---|---|
| E1 | **Conexão e loop** | Ele se reconhece numa dor concreta, lembra por que chegou (o mecanismo da VSL), descobre que existe um detalhe que ninguém conta, e recebe uma pergunta que obriga a responder | Qualquer resposta |
| E2 | **Ele diz que quer** | Compromisso declarado. Ele se coloca como alguém que quer e vai usar. Quem disse "eu quero" não recua depois por um valor baixo sem se desdizer | "Eu quero" (ou qualquer resposta) |
| E3 | **Como funciona e o acordo** | Ele entende a regra da casa (recebe primeiro, paga depois), ouve o preço uma vez, e **concorda** antes de receber | "Combinado" / "sim" |
| E4 | **Entrega e fecha o loop** | Recebe tudo e o detalhe aberto no E1 é revelado. A curiosidade só fecha aqui | — |
| E5 | **Pix** | Nome que aparece no banco explicado antes da chave, chave sozinha num balão, pedido "faz agora e me manda o comprovante", e mensagem pronta para encaminhar a quem faz o Pix quando o público costuma pedir ajuda para pagar | Comprovante |
| E6 | **Cobrança** | Quem recebeu e sumiu é cobrado pela **identidade** (gente de palavra), nunca por ameaça ou humilhação. Cada toque tira uma desculpa | Comprovante |
| E7 | **Validação** | Comprovante lido por IA, Purchase disparado com o valor lido | — |
| E8 | **Pós-pagamento** | Agradece a confiança, libera o bônus, confere se os arquivos abriram, ensina a usar, retorno dias depois. Sem grupo e sem upsell (ficam no workflow de upsell) | — |
| E9 | **Lembretes antes do sim** | Quem parou em E1, E2 ou E3 recebe toques curtos que repetem a pergunta do bloco onde parou | Resposta |

O pedido do usuário em 21/10/2026, nas palavras dele, para as três primeiras etapas
1. "Gerar uma conexão absurda, lembrar por que o lead chegou até ali, que é por conta de algum mecanismo único, falar sobre o método abrindo um looping, gerando muita curiosidade, gerando muita vontade de conhecer e fazendo uma pergunta que obrigue ele a responder."
2. "Primeiro, obrigar ele a responder e, depois, fazer com que ele diga que ele quer o método."
3. "Explicar como funciona. Primeiro a gente entrega o produto e, aí sim, depois a pessoa faz o pagamento. Aí pergunta se ela está de acordo para que seja enviado o produto e, depois, ela faz o pagamento."

Num nicho novo o squad cria do zero a dor, a pergunta forçada, o detalhe secreto e a frase de compromisso, a partir das respostas da entrada.

**Padrão do squad** é E1, E2 e E3 em blocos separados (ver Anexo B). Fundir E1 e E2 num bloco só, como no fluxo de referência, também funciona, mas não é o padrão.

---

## 4 · Requisito novo · todo bloco tem áudio E texto, com palavras diferentes

Regra do usuário de 21/10/2026. Em cada bloco o lead recebe **a mesma mensagem duas vezes**, uma falada e uma escrita, porque uma parte do público prefere ouvir e outra prefere ler para ir mais rápido.

| | Áudio | Texto |
|---|---|---|
| Função | Conectar, contar, convencer | Dar a mesma ideia em segundos |
| Tamanho | 20 a 50 s por áudio (até ~60 s no explicativo) | 1 a 3 balões curtos |
| Palavras | Fala natural, com "olha", "sabe", pausa, história | Direto, frases curtas, sem história |
| Relação | — | **Nunca é a transcrição do áudio.** Mesma ideia e mesmo pedido, outras palavras |
| Pedido final | O áudio termina pedindo a resposta | O último balão do bloco é a pergunta, sozinha, em texto |

Ordem padrão de um bloco
1. 💬 balão curto de abertura, que serve para qualquer resposta anterior ("tá dito, então", "seja qual for o número")
2. 🎙️ áudio ou áudios do bloco
3. 💬 versão escrita curta, com outras palavras
4. 🖼️ / 📄 / 🎬 mídia do bloco, se houver
5. 💬 a pergunta do bloco, sozinha, como último balão

Uma pergunta por bloco. O fluxo ao vivo às vezes faz três no mesmo bloco (ver 9.6).

O texto encurta, mantém o loop aberto e termina numa pergunta só. Ele **não repete frases inteiras do áudio**, e o par existe em **todos** os blocos (no fluxo de referência, o explicativo, o Pix e a cobrança eram só áudio).

Exceções que só existem em texto, sem áudio par
- A chave Pix, sozinha num balão
- Links (bônus e outros que o produto tiver)
- A mensagem pronta para encaminhar a quem faz o Pix
- Os PDFs, imagens e vídeos

---

## 5 · Restrições da automação que o squad precisa respeitar

A plataforma é o **macawchat** (export `macawchat_flow: 1`). O esquema está no Anexo C.

1. **A automação não lê a resposta, e isso é proposital.** O nó `wait_reply` só sabe se houve resposta (`replied`) ou não (`timeout`). Qualquer coisa avança o fluxo, até um emoji ou um "não". **Quem responde "não" na oferta recebe o material do mesmo jeito.** Regra do usuário de 21/10/2026, porque parte de quem disse não olha o material, gosta e paga depois. O squad não cria ramos por tipo de resposta.
   **As dúvidas ficam com um agente paralelo.** Ao lado do workflow roda um agente de IA que procura perguntas e dúvidas que o workflow não responde, e responde a cada uma. O workflow segue as etapas, e o agente cuida do que sai do roteiro. Por isso cada bloco abre com uma frase que serve para qualquer resposta, e nenhum áudio cita o que o lead disse ("eu te perguntei e você me respondeu" é sempre verdade, "você me disse que quer" nem sempre).
2. **Áudios são gravados uma vez** e disparados para todo mundo. Áudio nunca leva nome, cidade, número ou qualquer campo variável. `{{primeiro_nome}}` só vai em balão de texto.
3. **O valor só aparece na oferta e no Pix.** Regra do usuário de 21/10/2026. Cobrança, remarketing e lembretes **não citam valor**, nem em áudio nem em texto. A abordagem é "olha, não é pelo valor, é pela palavra". Isso evita áudio errado no teste de preço e tira o foco do dinheiro na cobrança. Se o preço aparece num áudio da oferta, esse áudio existe em uma versão por preço em teste.
4. **Pausa noturna (proposta, não regra).** As versões anteriores sugeriam não mandar nada depois das 20h30 e retomar às 9h. O fluxo ao vivo não tem isso. O squad propõe os horários e o usuário confirma ou tira no checkpoint.
5. **Mídia em sequência.** Um nó `message` pode empilhar vários itens (texto, áudio, imagem, documento) com "digitando" em segundos por balão de texto.

---

## 6 · O teste A/B de preço, como está montado e o que o squad precisa gerar

No fluxo ao vivo
- O sorteio (`sorteio_5`, tipo `random`) fica **depois da primeira resposta e antes da oferta**. Quatro ramos de 25%, `medir_por: venda`, `random_every_time: false` (o contato cai sempre no mesmo ramo).
- Ramos: A → R$ 19,90 · B → R$ 29,90 · C → R$ 49,90 · D → R$ 39,90 (repare que C e D estão fora de ordem).
- Cada ramo tem o **bloco de oferta inteiro duplicado** (áudio regravado com o preço falado + imagem + 2 balões iguais + "Posso te enviar por R$ X?") e depois todos voltam para a mesma espera.
- O analisador aceita qualquer comprovante **acima de R$ 9,00** e o pixel manda o valor lido do comprovante, então a venda de cada ramo chega com o valor certo no Meta.

O que o squad entrega (o teste é **sempre** feito, já no front)
- **Padrão fixo de cinco preços, de R$ 9,90 a R$ 49,90.** Regra do usuário de 21/10/2026. Os ramos são A → R$ 9,90 · B → R$ 19,90 · C → R$ 29,90 · D → R$ 39,90 · E → R$ 49,90, com 20% cada, `medir_por: venda` e `random_every_time: false`. Os rótulos ficam na ordem dos preços. O usuário só informa preços se quiser fugir do padrão.
- Um bloco de oferta por preço (áudio + texto), idênticos fora o valor.
- Cobrança e remarketing sem valor nenhum (ver 5.3). O único lugar depois da oferta onde o valor aparece é o balão do Pix, um por variante.
- O piso do analisador abaixo do menor preço, para aceitar o ramo de R$ 9,90 (hoje é "acima de R$ 9,00").
- A tabela de ramos (rótulo, peso, preço, nó) para montar o sorteio sem erro de ordem.

---

## 7 · O que o squad entrega (o pacote de saída)

### Fase 1 · o workflow para leitura

1. **A entrada respondida** (seção 8) e, separado, tudo que o squad criou a partir dela, marcado como proposta.
2. **Mapa do fluxo**, nó a nó, na ordem, com tipo, tempo de espera, para onde vai em `replied` e em `timeout`, sorteio, ações de CRM, analisador e pixel.
3. **Roteiro bloco a bloco**, cada item marcado com o formato
   - 🎙️ áudio · o texto falado, duração estimada e direção de fala (ritmo, pausa, emoção)
   - 💬 texto · o balão exato e os segundos de "digitando"
   - 🖼️ imagem · o que mostra e a regra de veracidade
   - 📄 documento · nome do arquivo como aparece para o lead
   - 🎬 vídeo · o que mostra e a duração
4. **Variantes de preço** (seção 6).
5. **Lista de produção**, tudo que precisa existir para o fluxo funcionar, com responsável e status
   - os áudios a gerar no ElevenLabs (id do bloco, texto, voz)
   - os PDFs, com título e escopo de cada um. Os 5 PDFs cobrem a escada de benefícios inteira (o método, um ritual de N dias, o que responder quando perguntarem o que você fez, o que fazer com o que o lead já gastou antes, a vitória social do resultado)
   - os bônus do pós-Pix que a entrada listar (vídeo, PDF, aula, o que for)
   - **imagens de autoridade**, descritas como pedido ao especialista (ver abaixo)
   - links (bônus e outros que o produto tiver)
6. **Pedidos de mídia de autoridade.** Qualquer imagem serve, desde que gere autoridade e funcione como prova social. O squad escreve o pedido como se fosse para o especialista parceiro. Por exemplo, "foto do especialista dando entrevista na TV", "foto no consultório ou no palco", "print de matéria ou de livro publicado", "foto com pacientes ou com o público". Cada pedido diz em qual bloco a imagem entra e qual objeção ela quebra.
7. **Lista de troca do narrador.** Todo lugar onde o nome fictício aparece (quais áudios, quais balões, quais PDFs) e cada fato pessoal usado (idade, história, tempo de uso, números), para regravar e confirmar com o especialista quando a parceria fechar.
8. **Prompt do analisador de comprovante**, com chave, nome do recebedor e valor mínimo do produto.
9. **CRM**, as colunas do funil, as etiquetas e o evento do pixel.
10. **Base de dúvidas e objeções do nicho**, com a resposta curta de cada uma, no tom do narrador. Ela não vira ramo do workflow. Serve de material para o agente paralelo que responde as dúvidas fora do roteiro (seção 5.1). [Confirmar no terminal do squad em que formato esse agente consome a base.]
11. **Relatório do auditor** com os gates da seção 11.

### Checkpoint · o usuário lê e aprova

O squad para aqui. O usuário aprova o workflow inteiro ou pede ajuste em blocos específicos (`*refazer-bloco`). A fase 2 só começa com aprovação explícita.

### Fase 2 · o JSON para colar no macawchat

- Montado a partir do mapa aprovado, no esquema do Anexo C.
- Textos, esperas, sorteio, ações de CRM, analisador e pixel preenchidos.
- Itens de áudio, vídeo e imagem criados no lugar certo, com `url` e `url_alternativa` **vazios**, para o usuário subir a mídia na plataforma. Cada item vazio leva uma identificação do bloco (por exemplo o id do áudio no roteiro) para saber qual arquivo vai em qual lugar. [O squad confere na primeira importação em que campo a plataforma aceita essa identificação sem quebrar.]
- IDs de coluna, etiqueta e pixel que dependem da conta ficam marcados para preencher, ou o squad pede ao usuário antes de gerar.

---

## 8 · A entrada · o template de perguntas fixas

O usuário não preenche uma ficha longa. Ele responde sempre o **mesmo template de 5 perguntas** e o squad gera o workflow a partir dele. Regra do usuário de 21/10/2026. O squad guarda esse template como arquivo próprio (por exemplo `templates/entrada-workflow.md`), para o usuário copiar, responder e colar no `*novo-workflow`.

Tudo que não está nas 5 perguntas o squad cria sozinho e marca como **proposta** no workflow, para o usuário aprovar no checkpoint. O squad só volta a perguntar se faltar algo obrigatório.

### O template (final, aprovado pelo usuário em 21/10/2026)

É este o arquivo que o squad guarda como template de entrada, sem mudar as perguntas. Cópia em `TEMPLATE-ENTRADA.md`, nesta pasta.

````markdown
# ENTRADA DO WORKFLOW

Responda embaixo de cada pergunta. As marcadas (opcional) podem ficar em branco, que o squad propõe.

## 1. PÚBLICO

Quem é? (sexo, faixa de idade, situação de vida)


Tem algo que muda o jeito de falar com ele? Ex. pouca intimidade com Pix, religioso, desconfiado de golpe (opcional)


## 2. DOR

Qual é a dor principal?


Como ela aparece no dia a dia? Cenas concretas (opcional)


O que ele já tentou e não funcionou? (opcional)


## 3. MECANISMO ÚNICO

Nome chiclete do mecanismo


Em uma frase, o que é


O detalhe que ninguém conta, ou o erro que todo mundo comete (opcional)


## 4. ENTREGÁVEL

O que ele recebe antes do Pix? Formato e o que tem dentro


O que ele recebe depois do Pix, como presente? (opcional)


## 5. PIX

Chave e tipo da chave


Nome que aparece no banco


Valores em teste. Padrão 9,90 · 19,90 · 29,90 · 39,90 · 49,90. Só preencha para mudar (opcional)
````

### Exemplo respondido (produto fictício, só para mostrar o nível de detalhe)

```
1. Homens e mulheres de 50 a 75 anos que dormem mal. Muitos pedem para um filho fazer o Pix.
2. Acordar 3 vezes por noite e passar o dia arrastado. Já tentou chá, remédio de farmácia e aplicativo de meditação.
3. Ritual do Sono Profundo. Uma bebida morna antes de deitar. O erro é tomar na hora errada.
4. Antes do Pix, 5 PDFs (o ritual com a receita e os cuidados, o plano de 14 dias, o quarto ideal, o que fazer quando acordar de madrugada, como conversar com o médico sobre o remédio para dormir). Depois do Pix, aula em vídeo.
5. CNPJ 11.222.333/0001-81, aparece EMPRESA EXEMPLO LTDA - ME. Valores padrão.
```

### O que o squad cria sozinho a partir das 5 respostas (tudo como proposta)

| Item | De onde ele tira |
|---|---|
| Narrador fictício (nome, idade, papel, história) | Público e dor. Um narrador que já viveu a dor ou que trata dela |
| Tom de voz | Público (ex. homem 55+ é seco, sem emoji e sem diminutivo) |
| Cenas da dor e pergunta forçada do E1 | Dor |
| Detalhe secreto (abre o loop) e revelação na entrega (fecha o loop) | Mecanismo e o que tem dentro do entregável |
| Frase de compromisso do E2 | Mecanismo e entregável ("quer e vai fazer") |
| Escada de benefícios, as 5 camadas | Dor e entregável |
| Cuidados de segurança e sinal de parar | Nicho e entregável |
| Nome e escopo dos PDFs, se o entregável vier só como ideia | Entregável e escada de benefícios |
| Pedidos de mídia de autoridade | Narrador e objeções do nicho |
| Base de dúvidas para o agente paralelo | Público, dor e mecanismo |
| Palavra-chave do gatilho | Nome do mecanismo |
| Explicação do nome no banco ("quem cuida do financeiro é a minha empresa") | Pix |

Âncora de preço, números ("gastei R$ 3.000") e "as outras já pagaram" entram como proposta marcada, para o usuário manter ou cortar no checkpoint.

### Só na fase 2 (o squad pede na hora de gerar o JSON)

Pixel, IDs das colunas do CRM e da etiqueta, e o link do bônus, se existir.

---

## 9 · Diagnóstico do fluxo de referência · o que funciona e o que o squad NÃO deve copiar

### O que funciona e deve virar regra
- Abertura em texto curto ("já estou aqui, vou te mandar um áudio") antes do primeiro áudio, com 15 s de "digitando".
- Loop aberto no E1 e fechado só na entrega ("lembra do detalhe que eu te falei? é esse aqui").
- Cuidado e honestidade antes do preço, sem prometer milagre (a frase equivalente do nicho, do tipo "cada corpo reage de um jeito").
- Pix com o nome do banco explicado antes, a chave sozinha num balão e o passo a passo de copiar e colar.
- Pedido sempre "faz agora e me manda o comprovante", nunca outro dia.
- Mensagem pronta para encaminhar a quem faz o Pix, quando o público pede ajuda para pagar.
- Cobrança pela identidade (gente de palavra, consciência tranquila; o squad escreve a versão do público).
- Comprovante validado por IA com recebedor e valor mínimo, e Purchase com o valor lido.
- `uma_vez` no gatilho, para quem chama de novo não receber o fluxo outra vez.
- Gatilho de mídia que manda qualquer comprovante direto para o analisador, em qualquer ponto.

### Bugs e incoerências encontrados (o squad deve ter gate para cada um)
1. **Valor na cobrança.** Os áudios `mensagem_10` e `mensagem_14` ("não é pelos 19,90, é pela palavra") saem para os quatro ramos, e quem recebeu oferta de R$ 49,90 ouve "19,90". A correção é a regra 5.3, cobrança sem valor ("não é pelo valor, é pela palavra").
2. **Chave do Pix contraditória.** O áudio do Pix diz "a chave é um CNPJ... se pedir o tipo, escolhe CNPJ", mas o balão manda a chave **celular 11987654321**. O analisador aceita o CNPJ 11.222.333/0001-81 ou o nome EMPRESA EXEMPLO. [Confirmar qual chave vale hoje.]
3. **Downsell de R$ 9,90 ainda vivo** (`mensagem_11`), 1 h depois do áudio que diz "esse é o meu último áudio sobre isso, eu não vou mais te cobrar". O último deixa de ser o último. E o áudio que vai junto com o downsell é o de identidade, que não tem relação com a oferta de desconto. **Decidido em 21/10/2026, o template não tem downsell.**
4. **Áudio que promete um vídeo que não vem.** O último item do pós-pagamento é "Prometi e vou cumprir. Aqui vai o seu outro vídeo", e nenhum vídeo vem depois.
5. **Resposta em texto durante a cobrança mata a régua.** Se o lead escreve qualquer coisa ("a chave dá erro", "pago amanhã"), o fluxo manda para o analisador, que dá negativo, e responde "Ah, certo! Vou continuar aguardando o seu comprovante". Depois só espera 1 dia. Os toques de cobrança que faltavam não saem mais, e a dúvida dele não é respondida.
6. **Três perguntas no mesmo bloco da oferta.** "Posso contar com a sua honestidade para fazer a contribuição depois?" e "Posso te enviar por R$ X?" em balões seguidos, depois de o áudio já ter perguntado. Uma pergunta por bloco.
7. **Pós-pagamento fora de ordem.** Os quatro áudios saem juntos (inclusive o do grupo, que diz "o link tá aqui embaixo") e só depois vêm os balões do bônus e o link do grupo. O par áudio+texto de cada assunto precisa sair junto.
8. **Coluna "Combinado" marcada cedo demais.** O lead vai para "Combinado" na primeira resposta, antes de ouvir a oferta. O CRM mostra como combinado quem ainda nem viu o preço.
9. ~~Qualquer resposta à oferta entrega o material~~. Não é bug, é regra (seção 5.1).
10. **Gatilho de mídia sem filtro.** Qualquer imagem de qualquer contato vai para o analisador, inclusive de quem nunca entrou no fluxo.
11. **Concordância no áudio.** O áudio do Pix diz "pode ficar tranquilo" para um público feminino. O auditor confere gênero em todo áudio.
12. **Imagem da oferta.** No fluxo de referência é um antes e depois. O que importa é a imagem gerar autoridade e servir de prova social, e pode ser de qualquer tipo. No template ela vira um pedido de mídia de autoridade ao especialista parceiro (seção 7, item 6).

---

## 10 · Regras inegociáveis (já decididas pelo usuário em fluxos anteriores)

- Material sempre antes do Pix, para todo mundo que responde, inclusive quem diz "não".
- Qualquer resposta avança para a próxima etapa. Dúvida fora do roteiro é com o agente paralelo.
- Sem downsell. O preço da oferta é o preço até o fim.
- Uma chave Pix só. O nome que aparece no banco é explicado antes da chave. A chave vai sozinha, só os números.
- O pedido é sempre "faz agora e me manda o comprovante". Nunca perguntar nem oferecer outro dia. Se o lead disser uma data por conta própria, só registra.
- Nada de jurídico, ameaça, humilhação ou exposição. A cobrança fala da palavra e da identidade.
- Cobrança e remarketing sem valor. O valor aparece só na oferta e no Pix.
- O narrador é fictício até a parceria. Nome, história e números dele ficam na lista de troca para o especialista confirmar.
- Prova social vem de mídia de autoridade do especialista e de clientes reais. Nunca roteiro para alguém gravar fingindo ser cliente.
- Em produto de saúde, nunca "cura" nem "substitui o remédio". Se o produto tem algum risco de uso, o cuidado e o sinal de parar vêm antes do preço. As regras de compliance são as do nicho da entrada.
- Todo benefício passa pela escada de 5 camadas (funcional, emocional, social, identitário, transformacional), nessa ordem.
- Sem travessão e sem dois-pontos em texto para o lead.
- Sem upsell e sem grupo. O squad cuida só do produto do front.
- A palavra "contribuição" pode aparecer quantas vezes for necessário (regra do usuário de 21/10/2026).
- O tom segue o público informado na entrada. Homem 55+ é sem emoji, sem diminutivo e sem autoajuda.

---

## 11 · Gates que o auditor do squad roda antes de entregar

| Gate | Reprova quando |
|---|---|
| Espinha | falta etapa E1 a E9 ou a ordem foi trocada |
| Loop | o detalhe aberto no E1 não é fechado na entrega, ou é fechado antes |
| Pergunta forçada | o E1 termina sem pergunta fácil de responder |
| Compromisso | o E2 não faz o lead declarar que quer |
| Acordo | o E3 não deixa claro "recebe primeiro, paga depois" e não pede concordância |
| Par áudio+texto | algum bloco sem versão escrita, ou texto que copia frase inteira do áudio |
| Uma pergunta | mais de uma pergunta por bloco |
| Resposta-agnóstica | bloco que depende do conteúdo da resposta anterior |
| Variável em áudio | nome, cidade ou qualquer campo dentro de áudio |
| Valor fora do lugar | qualquer áudio ou texto de cobrança, lembrete ou remarketing citando valor |
| Agnóstico | termo, cena, nome ou exemplo de outro nicho (nome do mecanismo, cena da dor, nome do narrador) dentro do workflow novo ou dentro dos arquivos do squad |
| Troca do narrador | nome fictício ou fato pessoal fora da lista de troca |
| Mídia de autoridade | bloco de prova sem pedido de mídia descrito |
| JSON | gerado sem aprovação, ou com URL de mídia preenchida |
| Pix | chave do áudio, chave do balão e chave do analisador divergentes |
| Promessa cumprida | áudio que anuncia algo (vídeo, link, arquivo) que não vem logo depois |
| Último é último | qualquer mensagem de cobrança depois do toque "último" |
| Sem downsell | qualquer oferta de valor menor depois da oferta principal |
| Só o front | qualquer bloco de upsell, order bump, grupo ou oferta depois da compra |
| Sem ramo por resposta | bloco que separa caminho por sim, não ou dúvida |
| Depoimento | roteiro para alguém gravar fingindo ser cliente |
| Compliance do nicho | promessa proibida no nicho da entrada (em saúde, "cura" e promessa médica), ameaça, humilhação |
| Voz e tom | travessão, dois-pontos, gênero errado, tom fora do público |
| Anti-cópia | frase de um funil anterior reaproveitada num nicho novo |

---

## 12 · Decisões já tomadas

Todas em 21/10/2026, pelo usuário.
- Squad agnóstico de nicho e de mecanismo.
- JSON só depois da aprovação, com mídia vazia.
- "Contribuição" livre.
- Cobrança sem valor.
- Narrador fictício, com mídia de autoridade pedida ao parceiro.
- Sem downsell.
- Só o produto do front, sem upsell e sem grupo (o grupo abre o workflow de upsell).
- Qualquer resposta avança, e quem diz "não" recebe o material.
- Dúvidas fora do roteiro (só recebo dia X, filho faz o Pix, chave dá erro) ficam com o agente paralelo, não viram ramo.
- O squad tem um segundo modo, a auditoria de JSON já existente (seção 13).
- A entrada é o template fixo de 5 perguntas (seção 8).
- O teste de preço é sempre feito no front, de R$ 9,90 a R$ 49,90 (seção 6).

---

## 13 · Segundo modo · auditar um workflow que já existe

`*auditar-workflow {json}` recebe um export do macawchat (feito pelo squad e mexido à mão depois, ou feito do zero na plataforma) e devolve um relatório de problemas. Ele não altera o JSON. Corrigir é uma decisão do usuário, e a correção volta pelo fluxo normal (`*refazer-bloco` ou edição direta no Macaw).

**Por que existe.** Os problemas da seção 9 não aparecem olhando o editor. Uns só aparecem seguindo as conexões caso a caso. Outros só aparecem comparando o que o áudio fala com o balão ou o nó seguinte. E os fluxos são ajustados à mão depois que o JSON é colado, então o que o squad entregou pode não ser mais o que está no ar.

**Passos**
1. **Ler o mapa.** Monta a lista de nós e conexões e percorre todos os caminhos possíveis a partir de cada gatilho (respondeu, não respondeu, cada ramo do sorteio, positivo e negativo do analisador).
2. **Transcrever os áudios.** O JSON só guarda a URL de cada áudio. O squad baixa e transcreve cada um, para saber o que é falado. Sem transcrição a auditoria fica só estrutural e avisa isso no relatório. (No ambiente atual a transcrição usa a `GEMINI_API_KEY` do `.env`, com rotação de modelos quando a cota acaba.)
3. **Ver as imagens.** Abre cada imagem para saber o que ela mostra e se combina com o bloco.
4. **Rodar as checagens** abaixo.
5. **Entregar o relatório**, cada problema com o nó (`ref`), o caminho em que acontece, o que o lead vive na prática e a correção sugerida, do mais grave para o menos grave.

**Checagens de estrutura (só o JSON)**
| Checagem | Exemplo encontrado no fluxo de referência |
|---|---|
| Resposta em texto que cai num beco (fluxo para ou espera dias e a régua some) | Durante a cobrança, qualquer texto vai para o analisador, dá negativo, recebe "vou continuar aguardando" e os toques restantes não saem mais |
| Etapa do CRM marcada fora da hora | Lead vai para "Combinado" na primeira resposta, antes de ver o preço |
| Ordem dos itens dentro do nó | Os quatro áudios do pós-pagamento saem antes dos textos e links a que se referem |
| Mais de uma pergunta por bloco | Oferta com três perguntas seguidas |
| Mensagem depois do toque "último" | Desconto 1 h depois do "esse é o meu último áudio" |
| Downsell | Balão de R$ 9,90 no `mensagem_11` |
| Sorteio | Rótulos fora de ordem (C → 49,90, D → 39,90), pesos que não somam 100 |
| Gatilhos | Gatilho de mídia sem filtro manda imagem de qualquer contato para o analisador |
| Variável em áudio, nó sem saída, espera sem timeout, nó solto | — |
| Pixel e analisador | Valor mínimo do analisador abaixo do menor preço, Purchase sem o valor lido |

**Checagens de conteúdo (precisam da transcrição)**
| Checagem | Exemplo encontrado no fluxo de referência |
|---|---|
| Áudio contradiz balão | Áudio diz "a chave é um CNPJ, escolhe CNPJ", balão manda chave celular |
| Áudio promete o que não vem | "Aqui vai o seu outro vídeo" sem vídeo depois. "Encaminha a mensagem aí de cima" sem a mensagem |
| Valor na cobrança ou valor errado para o ramo do teste | "Não é pelos 19,90" saindo para quem recebeu oferta de 49,90 |
| Chave do áudio, do balão e do analisador divergentes | CNPJ no áudio e no analisador, celular no balão |
| Gênero e tom do público | "Pode ficar tranquilo" para público feminino |
| Par áudio e texto ausente ou texto copiando o áudio | Explicativo, Pix e cobrança só em áudio |
| Os gates da seção 11 que dependem do que é falado | — |

**Relatório**
- Resumo no topo com quantos problemas existem, quantos afetam venda direto (Pix, cobrança parada, valor errado) e se a transcrição foi feita.
- Um item por problema, com o nó, o caminho, a fala ou o balão citado e a correção sugerida.
- No fim, a lista do que está certo e deve ser mantido.

---

## 14 · Arquitetura sugerida (ponto de partida para o squad-creator-pro decidir)

Funções que o squad precisa cobrir. O squad-creator-pro decide quantos agentes e com quais mentes.

- **Chief/orquestrador** · recebe a entrada, roda as etapas, aplica checkpoints.
- **Intake** · lê as 5 respostas da entrada, confere o que é obrigatório e deriva o resto como proposta (narrador, tom, detalhe secreto, escada de benefícios, segurança). Se o usuário mandar a VSL junto, ela é fonte extra, nunca obrigatória.
- **Arquiteto do fluxo** · desenha o mapa de nós, tempos, sorteio de preço, CRM, analisador e pixel.
- **Roteirista de áudio** · escreve a fala de cada bloco no tom do narrador.
- **Redator de texto** · escreve a versão curta de cada bloco, sem copiar o áudio.
- **Especialista em Pix e cobrança** · E5 e E6.
- **Produtor de entregáveis** · escopo dos PDFs pela escada de benefícios, roteiro do vídeo bônus, pedidos de mídia de autoridade, lista de troca do narrador.
- **Auditor** · roda os gates da seção 11.
- **Montador do JSON** · só roda na fase 2, depois da aprovação.

Já existe material para alimentar esses papéis no repo. Os clones de Sugarman, Ry Schwartz, Kennedy e Carlton em `aiox-copy/agents/` e o Sexy Canvas em `aiox-ad-writer/`.

Modos de operação sugeridos
- `*novo-workflow` · entrada de 5 perguntas → workflow para leitura (fase 1), e para no checkpoint
- `*variar-preco` · gera as variantes de oferta e confere que a cobrança não cita valor
- `*refazer-bloco {id}` · reescreve um bloco mantendo o resto
- `*gerar-json` · só com workflow aprovado, gera o JSON do macawchat com as mídias vazias (fase 2)
- `*trocar-narrador {nome}` · aplica o nome do especialista parceiro e lista os áudios a regravar
- `*auditar-workflow {json}` · lê um export já existente e devolve o relatório de problemas (seção 13)

A auditoria pede um papel a mais, o **auditor de JSON**, que percorre os caminhos do fluxo, transcreve os áudios e cruza fala, balão e conexões. Pode ser o mesmo auditor dos gates, se o squad-creator-pro achar melhor.

---

## Anexo A · O fluxo de referência, nó a nó (estrutura)

A copy foi retirada desta versão. Fica a estrutura, que é o que o squad replica. Ícones · 💬 texto · 🎙️ áudio · 🖼️ imagem · 📄 documento. Os nomes dos nós são os `ref` do JSON.

### Entrada
- Gatilho 1 · mensagem de WhatsApp contendo a palavra-chave → `uma_vez_1` (primeira vez → coluna **Novos** → `mensagem_1`; repetição → fim)
- Gatilho 2 · qualquer mídia recebida → `analise_1` (analisador de comprovante)

### E1+E2 · `mensagem_1`
- 💬 abertura curta ("já estou aqui, vou te mandar um áudio"), com 15 s de "digitando"
- 🎙️ pergunta-espelho, cenas da dor, quem é a narradora e o loop aberto (o detalhe que quase ninguém conta)
- 🎙️ apresenta o material pelo nome do mecanismo e fecha em "você quer ter acesso?"
- 💬 💬 versão curta dos dois áudios
- 💬 "Posso te enviar aqui?"

Espera 5 min. Respondeu → coluna **Combinado** → sorteio. Não respondeu → `mensagem_2` (lembrete curto) → espera 10 min → `mensagem_4` (lembrete com o primeiro nome) → espera 1 dia → fim.

### Sorteio de preço · `sorteio_5`
4 × 25%, medido por venda, fixo por contato. A → `mensagem_3` (19,90) · B → `mensagem_30` (29,90) · C → `mensagem_32` (49,90) · D → `mensagem_31` (39,90).

### E3 · oferta (`mensagem_3`, `_30`, `_31`, `_32`, iguais fora o preço)
- 🎙️ prova pessoal (quanto já gastou tentando), honestidade ("não vou te prometer milagre"), âncora de preço, "fica X, uma vez só", "eu te mando tudo primeiro"
- 🖼️ imagem de prova (ver 9.12)
- 💬 o que tem no material
- 💬 a regra da casa e "posso contar com a sua honestidade?"
- 💬 "Posso te enviar por R$ X?"

Espera 3 min. Respondeu (qualquer coisa) → coluna **Entrega** → `mensagem_7`. Não respondeu → `mensagem_5` (ficou dúvida sobre o material ou o valor?) → 3 min → `mensagem_6` → 1 dia → fim.

### E4+E5 · entrega e Pix · `mensagem_7`
- 📄 × 5, um PDF por degrau da escada de benefícios
- 🎙️ fecha o loop ("lembra do detalhe? é esse aqui") com o modo de fazer
- 🎙️ onde achar os ingredientes
- 🎙️ Pix · cita o valor para os quatro ramos (bug 9.1), explica o nome da empresa no banco, diz que a chave é CNPJ (bug 9.2) e "pode ficar tranquilo" para público feminino (bug 9.11)
- 🎙️ "consegue fazer agora?" e "encaminha a mensagem aí de cima", que não existe no nó (bug 9.4)
- 💬 "enviei tudinho, falta a contribuição para o bônus"
- 💬 chave Pix (celular) + nome da empresa + "vou mandar a chave sozinha"
- 💬 a chave sozinha

### E6 · cobrança (cada resposta vai para o analisador)
| Espera antes | Nó | Conteúdo |
|---|---|---|
| 15 min | `mensagem_10` | 🎙️ lembrete leve ("a chave tá aí em cima") · 🎙️ identidade, citando "19,90" |
| 15 min | `mensagem_13` | 🎙️ prova social ("quase todas já me mandaram o comprovante, só falta o seu") |
| 15 min | `mensagem_14` | 🎙️ "não é pelos 19,90, é pela palavra", "faz agora e me manda o comprovante" |
| 30 min | `mensagem_15` | 🎙️ "esse é o meu último áudio, não vou mais te cobrar" |
| 1 h | `mensagem_11` | 🎙️ identidade · 💬 downsell de R$ 9,90 com a chave (bug 9.3) |
| 1 h | fim | |

### E7 · validação · `analise_1` e `analise_2`
Imagem ou PDF. Positivo só se for comprovante Pix legível, concluído, valor acima de R$ 9,00 e recebedor igual ao CNPJ ou ao nome da empresa. "Uma mensagem dizendo que pagou não substitui o comprovante."
- Positivo → `mensagem_9` + Purchase no pixel com o valor lido + coluna **Cliente** + etiqueta "Comprou Oferta Principal"
- Negativo → `mensagem_12` 💬 "vou continuar aguardando o seu comprovante" → espera 1 dia → resposta vai para `analise_2` (negativo volta para a mesma espera) → sem resposta, fim

### E8 · pós-pagamento · `mensagem_9`
- 🎙️ agradecimento pela confiança
- 🎙️ confere se os arquivos abriram e ensina a abrir
- 🎙️ como usar (horário, tempo, frequência, teste de segurança)
- 🎙️ convite ao grupo, "o link tá aqui embaixo" (fora de ordem, bug 9.7)
- 💬 obrigada · 💬 bônus no YouTube · 💬 link · 💬 grupo · 💬 link do grupo
- 🎙️ "aqui vai o seu outro vídeo" (nenhum vídeo depois, bug 9.4)

### Nós do CRM usados
Colunas do funil · Novos (Apresentação) · Combinado · Entrega · Cliente. Etiqueta · Comprou Oferta Principal.

---

## Anexo B · A segunda instância (E1, E2 e E3 separados)

É o mesmo fluxo aplicado a homem 55+, e é o melhor exemplo das etapas E1, E2 e E3 em blocos separados (padrão do squad).
- **Bloco 1** · o narrador conta a cena da dor na primeira pessoa, abre o loop do mecanismo com uma pista curta e pede só **um número** sobre a dor ("quantas vezes isso aconteceu essa semana?"). Balão · "Me manda só o número."
- **Bloco 2** · abre com "seja qual for o número", aprofunda a dor, explica por que o jeito comum não funciona e pede o compromisso escrito. Balão · pede uma frase curta de compromisso, em maiúsculas, para ele escrever. Saída honesta, "se for só curiosidade, não precisa me responder".
- **Bloco 3** · abre com "tá dito, então", explica que manda tudo primeiro, a contribuição uma vez só, o motivo verdadeiro da cobrança, e pede "recebendo, você faz o Pix na hora? responde COMBINADO".
- **Pix** · "eu te perguntei e você me respondeu", porque a automação não sabe o que ele escreveu.

---

## Anexo C · Esquema do export macawchat (para o montador do JSON, fase 2)

Na fase 2 os itens `audio`, `image` e `video` saem com `url` e `url_alternativa` vazios. O usuário sobe as mídias na plataforma depois de colar o JSON.

```
{ "macawchat_flow": 1, "nome": "...",
  "fluxo": { "nodes": [...], "edges": [{source, sourceHandle, target}] },
  "dependencias": [{tipo: "tag"|"etapa", id, nome, funil}] }
```

Tipos de nó (`data.kind`) encontrados
| kind | Campos | Saídas (`sourceHandle`) |
|---|---|---|
| `trigger` | `triggers[]` com `type` (`dm`, `media_message`), `canais`, `keyword`, `operator` | o `id` de cada gatilho |
| `once` | `period` | `first`, `repeat` |
| `message` | `items[]` · `text` (`text`, `digitando_segundos`, `buttons`), `audio` (`url`, `url_alternativa` .m4a, `gravado`), `image` (`url`), `document` (`url`, `filename`) | `default` |
| `wait_reply` | `timeout_amount`, `timeout_unit` (`minutes`, `hours`, `days`) | `replied`, `timeout` |
| `random` | `branches[]` (`id`, `label`, `weight`), `medir_por`, `random_every_time` | o `id` de cada ramo |
| `action` | `actions[]` · `move_column` (`column_id`, `column_name`), `add_tag` (`tag_id`, `tag_name`) | `default` |
| `media_analyzer` | `tipos` (`imagem`, `pdf`), `preset` (`pagamento`), `confianca`, `instrucao`, `rastreio_integration_id` | `sim`, `nao` |
| `meta_pixel` | `evento`, `valor` (`{{analise_1.dados.valor}}`), `moeda`, `pixel_id` | — |
| `end` | — | — |

O campo `apelidos_usados` do gatilho lista também `escolha_1`, `horario_1`, `espera_1..3` e `analise_3..4`, que não estão no fluxo. Sugere que a plataforma tem nós de escolha (botões) e de horário, e o de horário pode resolver a pausa noturna. [Confirmar na plataforma.]

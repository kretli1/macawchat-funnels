# O que o MCP do MacawChat ainda não faz

> **Item 14 atendido em 16/11/2026.** O MCP ganhou `criar_integracao_de_pagamento` (nome, até 80 caracteres; devolve id e nome; com o mesmo nome devolve a existente, `ja_existia: true`) e `editar_integracao_de_pagamento` (id e nome; os blocos guardam o id). O `rastreio` não cria sozinho, de propósito. A integração da XPAG não é renomeada pelo MCP. Nada pendente.
>
> O pedido, como foi enviado:
> - **Hoje:** o MCP não cria nem renomeia integração. O `validar_fluxo` responde "a integração de 'Trackear vendas' '…' não existe no seu CRM, crie e selecione no bloco". Criada no app (bloco Análise de mídia → Trackear vendas), ela recebe o nome do fluxo onde está o bloco, sem como escolher. Exemplo real: "Análise de mídia: 05 · Produto X - Front · Comprovante".
> - **Pedido:** uma ferramenta `criar_integracao_de_pagamento` (tipo análise de mídia, `nome`) que devolva id e nome, e um `editar_integracao_de_pagamento` para renomear. A listagem já vem no `catalogo`. Alternativa: o campo `rastreio` do `media_analyzer` criar a integração com aquele nome quando ela não existe.
> - **Por quê:** cada produto precisa da sua integração para o painel de vendas separar os produtos (regra 49 do squad). Hoje o dono precisa entrar no app a cada produto novo, e o nome sai com o do fluxo.
> - **Não pedimos agora** o gatilho "Saiu da etapa" nem o carrossel no MCP. O squad não usa nenhum dos dois.

> **Status em 14/11/2026 · atendido (itens 1 a 13).** O MacawChat entregou os itens 1 a 8 e 10 a 13 (o 9, exportar/importar, foi trocado pelo FlowSpec ampliado). Nos fluxos de produção o `ler_fluxo` passou a devolver 0 blocos `manter`. O squad deixou de usar o fluxo-modelo e cria tudo pelo `criar_fluxo`. Ficou de fora: o servidor não converte áudio para .ogg (o squad converte), template de cobrança em carrossel só no app, gatilho "Saiu da etapa". Correção: o gatilho do upsell do Tomate é "Tag adicionada: Front Truque do Tomate", não "Tag removida".

Levantado em 14/11/2026 a partir de dois fluxos de produção (um front e um upsell), comparando o `ler_fluxo` com o export completo do app e com o manual `como_montar_fluxo`.

## Contexto

Montamos fluxos de venda no WhatsApp pelo MCP (`criar_fluxo`, `editar_fluxo`), com material entregue antes do Pix, leitor de comprovante, Pixel de compra, funil no Kanban e tags de comprador. No fluxo de referência do front, **17 dos 43 blocos** voltam do `ler_fluxo` como `{"kind": "manter"}`. No upsell, 11 dos 22. Esses blocos podem ser religados, mas não criados nem editados. Para montar um funil inteiro pelo MCP, pedimos o seguinte, em ordem de prioridade.

## Pedidos

1. **Bloco "Analisar mídia com IA" (`media_analyzer`) no FlowSpec.** Criar e editar com os campos `tipos` (imagem, pdf), `preset` (pagamento), `modelo`, `confianca`, `instrucao`, `webhook_url`, `webhook_quando` e a integração de rastreio (`rastreio_integration_id`). Saídas `sim` e `nao`. Documentar as variáveis de saída, como `{{analise_1.dados.valor}}`. É o leitor de comprovante Pix, e sem ele o fluxo de venda não fecha.

2. **Bloco "Pixel da Meta" (`meta_pixel`) no FlowSpec.** Campos `evento` (Purchase e os outros eventos padrão), `valor` (aceitando variável), `moeda` e o pixel por nome ou id. Saída `default`.

3. **Áudio como mensagem de voz gravada.** Item de áudio com `gravado: true` e `url_alternativa`, ou seja, um .ogg/opus para aparecer como áudio gravado no WhatsApp e um .m4a de reserva, como o app já faz. Hoje toda mensagem com áudio gravado volta como `manter`, e o FlowSpec só aceita um `url` de áudio AAC/M4A, que chega ao lead como arquivo de áudio e não como áudio gravado.

4. **Gatilhos por tag e por etapa.** "Tag adicionada", "Tag removida" e "Entrou na etapa do funil". O upsell de referência começa por "Tag removida: Comprou Upsell". Sem esses gatilhos, o fluxo de upsell não liga sozinho depois da compra do front.

5. **Opções do gatilho.**
   - Escolher em quais números ou contas conectadas o fluxo escuta. No export aparece como `contas_fora`.
   - Definir a etapa de entrada no próprio gatilho (`entry_column_id`).
   - Filtrar o gatilho de mídia (`media_message`) por tag ou etapa, para o leitor não receber mídia de quem nunca entrou no fluxo.

   Hoje um gatilho com essas opções volta como `manter`.

6. **Nome do arquivo do documento.** Item `document` com `filename`, que é o nome que o lead vê no PDF.

7. **Sorteio completo.** Campos `medir_por` (ex.: venda) e `random_every_time` no bloco `random`.

8. **Ações por id.**
   - Aceitar `tag_id` e `column_id` além do nome. Isso evita a ambiguidade de etapas com o mesmo nome em funis diferentes, como "Novos" e "Cliente".
   - Explicar por que uma ação simples (add_tag + move_column) voltou como `manter` no fluxo de referência (bloco `acoes_1` do front).

9. **Ler e gravar o fluxo completo.** Uma destas opções:
   - o `ler_fluxo` devolver os campos completos dos blocos que hoje viram `manter`;
   - ferramentas `exportar_fluxo` e `importar_fluxo` no formato de export do app (`macawchat_flow: 1`).

   Isso sozinho destrava quase tudo acima enquanto o FlowSpec não cresce.

10. **Subir mídia no armazenamento do MacawChat.** Uma ferramenta que recebe uma URL ou um arquivo (imagem, áudio, PDF, vídeo) e devolve a URL https no storage do app. Para áudio, deve converter para voz gravada (.ogg) quando pedido. Hoje só existe `enviar_midia_para_anuncio`.

11. **Listar recursos da conta.** Pixels (id e nome), integrações do analisador e números ou contas conectados. Hoje nada disso aparece no `catalogo`.

12. **Etapa de entrada do funil.** Definir ou alterar qual etapa é a de entrada (`entrada_padrao`) depois que o funil já existe. O `editar_etapa` não tem esse campo.

13. **Agentes de follow-up e de cobrança pelo MCP.** Hoje o MCP só cria agentes de conversa; follow-up e cobrança ficam só no app.
14. **Criar e renomear integração de pagamento "Análise de mídia" pelo MCP.** Cada produto tem a sua, para o painel de vendas separar os produtos. Hoje o `validar_fluxo` responde "crie e selecione no bloco", e o app dá à integração o nome do fluxo onde ela foi criada, sem como escolher o nome.

## O que já funciona e usamos

- `criar_funil` com etapas e descrição, `criar_etapa`, `criar_tag`, `criar_pasta`, `mover_fluxo`
- `duplicar_fluxo`, `validar_fluxo`, `editar_fluxo` mantendo e religando blocos `manter`
- Mensagens de texto, imagem e PDF
- `wait_reply`, `once`, `random`, `goto_node`
- `action` com add_tag e move_column ("Funil: Etapa")
- Gatilhos dm, media_message e ad

## Como era contornado antes do atendimento

- Leitor de comprovante e Pixel vinham de um fluxo-modelo duplicado a cada workflow. Não é mais usado.
- A mídia continua num storage próprio (Supabase `meta-cdn`); o `subir_midia` do MCP é uma alternativa.

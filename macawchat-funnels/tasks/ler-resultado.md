# Ler resultado (teste A/B, funil e vendas)

**Task ID:** `ler-resultado`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Ler Resultado |
| **status** | `pending` |
| **responsible_executor** | macaw-publisher (coleta pelo MCP) + funnels-chief (leitura) |
| **execution_type** | `Hybrid` (MCP só de leitura + `scripts/resultado-ab.mjs`) |
| **input** | produto (nome do funil), período em dias (padrão 7), a tabela de ramos do workflow (ângulo e combo de cada versão, e os 5 preços) |
| **output** | `output/{slug}/coleta-{data}.json`, `output/{slug}/RESULTADO-{data}.md`, uma linha nova em `docs/aprendizados.md` |
| **action_items** | 5 passos |
| **acceptance_criteria** | conversão e receita por lead de cada versão, vencedora apontada (ou "amostra pequena"), funil por coluna, linha registrada |

Comando `*ler-resultado {produto}`. Rodar a partir de 3 a 7 dias de fluxo publicado e de novo a cada semana. Só leitura no MacawChat: não muda nada.

## Passos

1. **IDs.** `catalogo` → id das tags `AB {Produto} A` a `E` e `Front {Produto}`, id do funil `{Produto}` e das etapas.
2. **Coletar pelo MCP** (só leitura, paginando 20 por página até acabar):
   - `buscar_contatos` por tag `AB {Produto} V`, para cada versão (quem entrou no ramo);
   - `buscar_contatos` por tag `Front {Produto}` (quem comprou);
   - `buscar_contatos` por etapa (`funil_id` + `etapa_id`) para Novos, Oferta, Entrega, Não pagou e Front (contagem de quem está parado em cada uma);
   - `estatisticas_do_fluxo` do `{Produto} - Front` e `numeros_dos_anuncios` (gasto e vendas do período), se houver campanha;
   - opcional: para uma amostra de compradores, `ler_contato` para achar quanto tempo depois do Pix a compra aconteceu (`compras_minutos_apos_pix`).
3. **Gravar** tudo em `output/{slug}/coleta-{data}.json` no formato descrito no topo de `scripts/resultado-ab.mjs`. Teste fatorial (padrão desde 15/11/2026) · `angulos` com os contatos de cada tag `AB {Produto} {V}` (e o ângulo e o combo do workflow aprovado) e `precos` com os contatos de cada tag `Preço {Produto} {P}`. O script cruza os dois e lê por ângulo, por preço e pelas 25 combinações.
4. **Calcular.** `node macawchat-funnels/scripts/resultado-ab.mjs macawchat-funnels/output/{slug}/coleta-{data}.json --out macawchat-funnels/output/{slug}/RESULTADO-{data}.md --registrar macawchat-funnels/docs/aprendizados.md`
   - **Vencedora:** a de maior **receita por lead** (conversão × preço), porque ela paga o tráfego.
   - **Amostra pequena:** ramo com menos de 30 leads não decide nada.
5. **Dizer ao dono**, em 5 linhas:
   - a versão vencedora (ângulo, combo e preço);
   - onde o lead mais para;
   - o toque que mais converte;
   - o custo por venda;
   - a recomendação, que é uma destas:
     - deixar rodar mais (amostra pequena);
     - cortar as 2 piores e redistribuir o peso (`editar_fluxo` só com o "sim");
     - fixar o ângulo vencedor e testar só o preço.

## Veto conditions

- Decidir com ramo de amostra pequena → não declara vencedora.
- Mudar peso, publicar ou pausar sem o "sim" do dono → VETO.

## Completion criteria

- [ ] `RESULTADO-{data}.md` gravado
- [ ] Linha nova em `docs/aprendizados.md`
- [ ] Recomendação dada ao dono

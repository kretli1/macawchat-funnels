# Biblioteca dos funis que rodam

**Task ID:** `biblioteca-funis`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Biblioteca de Funis |
| **status** | `pending` |
| **responsible_executor** | workflow-auditor (leitura da estrutura) + macaw-publisher (coleta) |
| **execution_type** | `Hybrid` (MCP só de leitura) |
| **input** | os fluxos publicados da conta (`listar_fluxos`, status ativo) |
| **output** | `docs/biblioteca-funis/{fluxo}.md` por fluxo e a tabela-resumo em `docs/biblioteca-funis/README.md` |
| **action_items** | 4 passos |
| **acceptance_criteria** | estrutura, números e "o que levar / o que não levar" de cada fluxo ativo |

Comando `*biblioteca`. Só leitura. Rodar uma vez agora e de novo a cada mês ou quando um fluxo novo for ao ar. O `flow-architect` consulta a biblioteca antes de desenhar o mapa.

## Passos

1. **Listar.** `listar_fluxos` → os ativos (front e upsell).
2. **Estrutura.** `ler_fluxo` de cada um. Registrar:
   - os blocos por etapa;
   - os tempos de espera;
   - quantos toques de cobrança e de quanto em quanto tempo;
   - onde ficam o leitor de comprovante e o Pixel, e o que acontece no "não" do leitor;
   - se tem sorteio e como mede;
   - as colunas e tags usadas;
   - gatilho e filtro.
   
   Os problemas conhecidos (como o beco no "não" do leitor) entram também.
3. **Números.** `estatisticas_do_fluxo` (entraram, concluíram, no meio, falharam, em 30 dias) e os compradores pela tag Front do produto (`buscar_contatos`, contagem) = conversão aproximada.
4. **Gravar** `docs/biblioteca-funis/{fluxo}.md` com três seções: estrutura, números e **o que levar / o que não levar** para os próximos workflows. Só estratégia: nunca frase, nome de narrador ou cena (regra de não copiar outro nicho). Atualizar a tabela do `README.md` da pasta.

## Veto conditions

- Copiar frase de um fluxo para a biblioteca → tira (a biblioteca guarda estrutura, não texto).
- Alterar qualquer fluxo → VETO (só leitura).

## Completion criteria

- [ ] Um arquivo por fluxo ativo
- [ ] Tabela-resumo atualizada

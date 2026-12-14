# Criar agentes (dúvidas e cobrança) no MacawChat

**Task ID:** `criar-agentes`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Criar Agentes |
| **status** | `pending` |
| **responsible_executor** | macaw-publisher |
| **execution_type** | `Hybrid` (MCP: `como_montar_agente`, `criar_agente`, `adicionar_texto_na_base`, `criar_agente_de_cobranca`) |
| **input** | `BASE-DUVIDAS.md`, workflow aprovado (narrador, tom, regras do Pix), funil e tags do produto, `docs/aprendizados.md` (voz do lead) |
| **output** | agente `{Produto} - Dúvidas` em rascunho com a base carregada; opcional `{Produto} - Cobrança` em rascunho; registro em `MACAW.md` |
| **action_items** | 7 passos |
| **acceptance_criteria** | agentes em rascunho, cada ferramenta ligada com o seu "nunca", nada ligado a etapa nem publicado sem o "sim" do dono |

Roda dentro do `*subir-macawchat`, depois do fluxo criado. O agente de cobrança é decisão do checkpoint 1.

## Passos

1. **Manual.** `como_montar_agente` (o contrato muda; ler sempre). Para o agente de cobrança, o MCP precisa estar reconectado (`/mcp`) para mostrar `criar_agente_de_cobranca`.
2. **Agente de dúvidas** com `criar_agente`, nome `{Produto} - Dúvidas`:
   - **identidade:** o narrador do workflow, como pessoa comum (regra 26). O papel é responder o que ficou fora do roteiro e devolver o lead para o comprovante.
   - **voz e postura:** o tom do público, agressivo de venda (regra 38). Resposta curta, de 1 a 2 balões.
   - **jornada:** de 5 a 10 etapas, cada uma com pelo menos 5 falas de exemplo: acolher a dúvida, responder com a força do mecanismo, quebrar a objeção, lembrar a palavra dada e pedir o comprovante agora.
   - **situações:** uma por dúvida da `BASE-DUVIDAS.md` e uma por objeção da voz do lead.
   - **limites:**
     - `nuncaFaca`: as 4 linhas de segurança (regras 11, 13 e 14), citar valor diferente do ramo do lead, oferecer outro dia para pagar, desconto.
     - `sempreFaca`: terminar puxando o comprovante.
   - **ferramentas:** `search_knowledge`, `add_tag`, `move_column`, `handoff`, `end_conversation`, com alvo liberado (tags Front/Upsell do produto, etapas do funil do produto). Em `condicoes`, cada uma com `quando` e `nunca`. Exemplo: `move_column` nunca para Front, porque quem decide Front é o leitor de comprovante.
3. **Base de conhecimento.** `adicionar_texto_na_base` com a `BASE-DUVIDAS.md` inteira, título `{Produto} · dúvidas`, e outro texto com o resumo do produto (mecanismo, o que vem nos 5 ebooks, como funciona o "recebe antes"). Conferir com `buscar_na_base` em 3 perguntas reais.
4. **Agente de cobrança** (se aprovado). `criar_agente_de_cobranca`, nome `{Produto} - Cobrança`. Ele não recebe instruções de texto (conferido em 19/11/2026). Ele escuta a promessa de pagar depois, confirma a data e, no dia, manda um **template aprovado pela Meta** do número oficial. Configurar:
   - `etapas: ["{Produto}: Não pagou"]`, `contas_fora` = as outras contas, `modo: confirmar`, `hora: 9`, `junto_com_fluxo: false`;
   - `templates`: um por número, tirado de `templates_do_whatsapp`. Sem template aprovado, o agente fica em rascunho com "Escolha o template do número X", e o MCP não cria template. Avisar o dono para criar e aprovar o template no app; o texto do template segue a régua (palavra, identidade, presente esperando, sem valor, linha de segurança 4).
5. **Ler e conferir.** `ler_agente` de cada um → `falta_para_publicar`. Toda ferramenta ligada precisa do seu "nunca" (`editar_agente` com `condicoes`).
6. **Etapas (só com o "sim").** Propor ao dono: dúvidas em `{Produto}: Entrega` e `{Produto}: Não pagou`, cobrança em `{Produto}: Não pagou`. `colocar_agente_na_etapa` e `publicar_agente` pedem confirmação: mostrar o resumo e esperar.
7. **Registrar** no `MACAW.md` os links, o que cada agente faz e o que falta para ligar.

## Idioma (regra 48)

O agente de dúvidas (e o de cobrança, se houver) responde sempre no idioma do lead; as instruções do agente dizem isso de forma explícita.

## Veto conditions

- Agente ligado a etapa ou publicado sem o "sim" do dono → VETO.
- Ferramenta ligada sem "nunca" → não entrega.
- Agente dizendo valor de outro ramo do teste ou oferecendo desconto → reescreve.

## Completion criteria

- [ ] `{Produto} - Dúvidas` em rascunho, com a base carregada e testada
- [ ] `{Produto} - Cobrança` em rascunho (se aprovado)
- [ ] Nada ligado a etapa nem publicado sem confirmação

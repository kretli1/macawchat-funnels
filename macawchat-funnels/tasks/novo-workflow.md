# Novo Workflow (fase 1)

**Task ID:** `novo-workflow`
**Pattern:** WZ-TP-001 (Task Anatomy)
**Version:** 1.0.0
**Governance Protocol:** `squad-creator/protocols/ai-first-governance.md`

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Novo Workflow |
| **status** | `pending` |
| **responsible_executor** | funnels-chief |
| **execution_type** | `Hybrid` (agentes escrevem, usuário aprova no checkpoint) |
| **input** | `templates/entrada-workflow.md` respondido (6 perguntas) e, se houver, a VSL como fonte extra |
| **output** | `macawchat-funnels/output/{slug}/WORKFLOW-ZAP-{SLUG}-v1.md`, `BASE-DUVIDAS.md`, `flow-spec.json` (rascunho), e o léxico em `macawchat-funnels/lexicos/{slug}.json` |
| **action_items** | 10 passos |
| **acceptance_criteria** | 37 gates WZ-QG em PASS e o squad parado no checkpoint |

## Overview

Pipeline da fase 1. Transforma as 6 respostas no workflow completo para leitura e para no checkpoint. Nunca gera JSON.

## Elicitação

O chief pede só o template de entrada (`templates/entrada-workflow.md`), para o usuário copiar, responder e colar. Volta a perguntar **apenas** se faltar algo obrigatório.

| Obrigatório | Pergunta |
|---|---|
| sim | 1 · Quem é o público |
| sim | 2 · Qual é a dor principal |
| sim | 3 · Nome chiclete do mecanismo e o que é em uma frase |
| sim | 4 · O que ele recebe antes do Pix |
| sim | 5 · Chave e tipo, nome que aparece no banco |
| sim | 6 · Idioma do lead e país principal do público. Sem os dois o chief pergunta antes de tudo (regra 48) |
| não | todo o resto. O squad propõe |

## Passos

1. **Intake** · `intake-strategist` lê `docs/aprendizados.md` (o que já venceu) e roda `tasks/derivar-propostas.md`. Saída, a seção 1 e 2 do workflow, o léxico do produto e o `idioma` (`nome`, `pais`, `codigo` BCP-47 com a região, `iso`) na linha "Idioma · {idioma} · país {país} ({codigo})" do topo e no `flow-spec.json`. Daqui em diante, todo agente escreve as falas no idioma e no jeito do país do lead e, fora do português, põe a tradução `> _pt-BR: …_` logo abaixo de cada fala (regra 48).
2. **Mapa** · `flow-architect` consulta `docs/biblioteca-funis/` e roda `tasks/desenhar-mapa.md` a partir do `templates/flow-spec-tmpl.json`. Saída, seção 3 e o `flow-spec.json` com `aprovacao.aprovado: false`.
3. **Áudios** · `audio-scriptwriter` roda `tasks/roteirizar-audios.md` para E1 (5 versões, regra 37), E3, E4 e E8 (sem E2, regra 36).
4. **Pix e cobrança** · `pix-closer` roda `tasks/escrever-pix-cobranca.md` para E5, E6 e os lembretes do E9.
5. **Textos** · `text-writer` roda `tasks/escrever-textos.md` para todos os blocos, depois dos áudios.
6. **Preço** · `pix-closer` roda `tasks/variar-preco.md`. Saída, seção 5.
7. **Entregáveis** · `deliverables-producer` roda `tasks/produzir-entregaveis.md`. Saída, seções 6, 7, 8 e 10 e o `BASE-DUVIDAS.md`.
8. **Analisador e CRM** · `flow-architect` preenche a seção 9 com `data/analisador-e-crm.md`.
9. **Auditoria** · `workflow-auditor` roda `tasks/auditar-gates.md`. Gate em FAIL volta ao dono do bloco, que conserta, e o auditor roda de novo. Máximo de 3 voltas. Na terceira o chief mostra o gate pendente ao usuário em vez de esconder.
10. **Revisão Diamand** · `diamand-reviewer` roda `tasks/revisar-diamand.md` (regra 39): um Power Combo por ângulo, texto reescrito para ativar os gatilhos, Mapa Sexy Canvas por bloco. Sai a v{N+1}, e o auditor confere de novo só os gates estruturais e a linha de segurança.
11. **Checkpoint** · o chief monta a seção 12 com `checklists/checkpoint-aprovacao.md`, entrega o arquivo e **para**.

## Veto conditions

- Entrada sem alguma das 6 obrigatórias → não começa, pede o que falta.
- Qualquer passo usando frase de um workflow anterior como base → volta ao passo (WZ-QG-24).
- Gate WZ-QG em FAIL → não vai ao checkpoint.
- Pedido de JSON nesta task → recusa e explica que o JSON é a fase 2, depois da aprovação.
- Bloco de upsell, grupo, order bump ou downsell dentro do front → corta (WZ-QG-18, WZ-QG-19) (o upsell é a modalidade separada `*novo-upsell`, regra 17).

## Output example (trecho do E1 de um workflow fictício)

```
### E1 · Ele se reconhece e responde · ref e1_conexao

Estrutura, não frase para copiar (regras 25 a 28).

💬 Abertura (15 s digitando)
> Oi, {{primeiro_nome}}! Aqui é o {nome fictício}. {o que o lead pediu, como gente fala}. {aviso do áudio}

🎙️ A01 · Quem eu sou e o que eu descobri (cerca de 40 s) · Direção · feliz de contar, pausa depois da cena
> {quem é, a cena da dor dele} ... {o que ele descobriu e o que mudou na vida dele, contado como história}

🎙️ A02 · O detalhe, a identificação e o pedido (cerca de 30 s) · Direção · baixa a voz no detalhe
> {o detalhe que ninguém conta, sem revelar} ... {o lead se reconhece} ... {posso te mandar aqui?}

💬 Versão escrita (4 s)
> {a mesma ideia, outras palavras, sem venda}

💬 Pergunta (3 s)
> Posso te mandar aqui?
```

## Completion criteria

- [ ] Arquivo do workflow com as 12 seções do `templates/workflow-fase1-tmpl.md`
- [ ] Linha "Idioma ·" no topo; falas no idioma do lead e, fora do português, com a tradução `_pt-BR:` abaixo (regra 48, WZ-QG-37)
- [ ] Todo bloco com par áudio+texto e uma pergunta só
- [ ] Tabela de variantes com 5 ramos
- [ ] Lista de produção, pedidos de mídia de autoridade e lista de troca do narrador
- [ ] `BASE-DUVIDAS.md`, `flow-spec.json` e `lexicos/{slug}.json` gravados
- [ ] 37 gates em PASS no relatório do auditor
- [ ] Squad parado no checkpoint, com a pergunta de aprovação

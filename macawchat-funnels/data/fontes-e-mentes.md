# Fontes e mentes

## Fonte canônica

- `macawchat-funnels/docs/BRIEFING-SQUAD-WORKFLOW-ZAP.md`, de 21/10/2026, com as regras, a espinha, os gates e o esquema do macawchat. Vence qualquer outra fonte em conflito (`data/regras-inegociaveis.md`).
- `macawchat-funnels/docs/TEMPLATE-ENTRADA.md`, copiado sem mudança em `templates/entrada-workflow.md`.
- `macawchat-funnels/tests/fixtures/`, com o export ao vivo de referência e a transcrição dos áudios. É usado só como caso de teste do auditor (`tests/scripts.test.mjs`). As frases dele não entram em nenhum arquivo do squad.

## Fontes de craft (estrutura, tempos e funções, nunca frases)

Ficam no repo Pessoal, fora deste repositório. O que o squad precisava delas já está condensado em `data/`.

- `output/template-funil-x1/` · template X1 low ticket, escada de benefícios, tempos, prompt do analisador e checklist técnico.
- `output/workflow-zap-*/` · as instâncias já produzidas. Os `_rascunho-{mente}.md` de cada pasta mostram como cada lente abaixo escreveu E1 a E3.

Os termos e frases de cada nicho já produzido, que não podem ser reaproveitados em outro, ficam em `macawchat-funnels/lexicos/{slug}.json` (`scripts/check-agnostico.mjs`).

## Por que estas quatro mentes

O squad-chief exige elite minds com framework documentado e clone já validado. Quatro delas já estão clonadas em `aiox-copy/agents/` e foram usadas, cada uma por conta própria, para reescrever a abertura de duas instâncias anteriores. As quatro chegaram à mesma estrutura de E1, E2 e E3 (o número fácil, o compromisso escrito com saída honesta, o preço só depois da palavra dada). É essa convergência que sustenta a espinha. Nenhum clone novo foi feito. Em 14/11/2026 o dono tirou o E2 (o compromisso escrito derrubava o fluxo): a dor funda foi para o E1 e a palavra dada fica só no acordo do E3 (regra 36).

| Agente | Lente | Framework documentado usado | Clone de origem |
|---|---|---|---|
| `intake-strategist` | John Carlton | One-Legged Golfer (achar o detalhe específico que vira gancho), Simple Writing System | `aiox-copy/agents/john-carlton.md` |
| `audio-scriptwriter` | Ry Schwartz | Coaching The Conversion (ajudar o lead a se tornar o comprador), Forgiveness First (o que ele precisa se perdoar), conversa a dois | `aiox-copy/agents/ry-schwartz.md` |
| `text-writer` | Joe Sugarman | Slippery Slide (cada frase puxa a seguinte), gatilhos de curiosidade, consistência do compromisso | `aiox-copy/agents/joe-sugarman.md` |
| `pix-closer` | Dan Kennedy | Take-away (a porta aberta torna o sim verdadeiro), follow-up em régua, urgência genuína ("agora") | `aiox-copy/agents/dan-kennedy.md` |

| `diamand-reviewer` | André Diamand | Sexy Canvas: 7 pecados capitais + 7 sensações da criança interior = 14 gatilhos, Power Combos, 7 arquétipos, 5 camadas. Modo zero compliance de copy (regra 38), só com as 4 linhas de segurança | `aiox-ad-writer/agents/sexy-canvas-writer.md` + `aiox-ad-writer/data/sexy-canvas-kb.md` (lente emprestada, 14/11/2026) |

Os outros cinco agentes (`funnels-chief`, `flow-architect`, `deliverables-producer`, `workflow-auditor`, `json-assembler`) são papéis funcionais e não têm clone. Pela árvore de decisão do squad-chief, papel funcional vai direto para criação.

## O que cada lente NÃO traz

- Nenhuma lente traz prova inventada vendida como real (regra 13): número, depoimento ou credencial que não existe. Promessa forte, sim (regra 38).
- Nenhuma lente muda a espinha. Ela escreve dentro da função da etapa.

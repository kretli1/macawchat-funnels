# Auditar Workflow (segundo modo)

**Task ID:** `auditar-workflow`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Auditar Workflow |
| **status** | `pending` |
| **responsible_executor** | workflow-auditor |
| **execution_type** | `Hybrid` (scripts + leitura) |
| **input** | `{json}`, um export macawchat existente (feito pelo squad e mexido à mão, ou feito do zero na plataforma) |
| **output** | `AUDITORIA-{nome}-{aaaa-mm-dd}.md` no formato de `templates/relatorio-auditoria-tmpl.md` |
| **action_items** | 5 passos |
| **acceptance_criteria** | relatório completo e o JSON intocado |

## Regra de ouro

**Não altera o JSON.** Nem para corrigir um erro óbvio. Corrigir é decisão do usuário, e volta pelo `*refazer-bloco` ou por edição direta no macawchat.

## Passos

1. **Ler o mapa.** Montar a lista de nós e conexões e percorrer os caminhos de cada gatilho (respondeu, não respondeu, cada ramo do sorteio, positivo e negativo do analisador). O script faz isso.
2. **Transcrever os áudios.**
   `node macawchat-funnels/scripts/transcribe-audios.mjs {json} --out {pasta}/transcricoes.json`
   Precisa de `GEMINI_API_KEY` no `.env` e roda modelo após modelo quando a cota acaba. É retomável. Sem a chave, a auditoria segue estrutural e o relatório diz isso no topo.
3. **Ver as imagens.** Baixar e abrir cada `image` do JSON e anotar o que mostra e se combina com o bloco (WZ-AU-19).
4. **Rodar as checagens.**
   `node macawchat-funnels/scripts/audit-macawchat.mjs {json} --transcricoes {pasta}/transcricoes.json --genero {feminino|masculino} --out {pasta}/AUDITORIA-{nome}-{aaaa-mm-dd}.md`
   Depois, ler o relatório do script e acrescentar os gates de conteúdo de `checklists/auditoria-json.md` (WZ-AU-17 a WZ-AU-20). Achado do script que não for problema real fica em "Revisados, não são problema", com o motivo.
5. **Entregar** o relatório do mais grave para o menos grave, com o resumo no topo e a lista do que está certo no fim.

## Elicitação

- Caminho do JSON (obrigatório).
- Gênero do público, se não der para inferir com segurança dos áudios.
- Se o usuário quer a transcrição (ela manda os áudios ao Gemini). Padrão, sim, porque sem ela metade das checagens não roda.

## Idioma (regra 48)

Export em outro idioma: `transcribe-audios.mjs --idioma {codigo}` (sem a flag, transcreve no idioma em que foi falado) e `audit-macawchat.mjs --idioma {codigo}`, que avisa que o valor falado só é reconhecido em português.

## Veto conditions

- Qualquer escrita no JSON auditado → proibido.
- Relatório sem dizer se a transcrição foi feita → incompleto.
- Problema sem nó, caminho e correção sugerida → incompleto.

## Output example

```
### 1. [ALTO] Resposta em texto cai num beco · `resposta_12`
- Caminho · gatilho --palavra--> ... --timeout--> cobranca_1 --default--> resposta_12
- O que o lead vive · Se ele escreve "a chave dá erro", vai para o analisador, dá negativo
  e os toques cobranca_2 e cobranca_3 não saem mais.
- Correção sugerida · No negativo do analisador, voltar para a espera de onde parou.
```

## Completion criteria

- [ ] Relatório gravado, JSON intocado (conferir o tamanho e a data do arquivo antes e depois)
- [ ] Topo com total, afetam venda e status da transcrição
- [ ] Lista do que está certo

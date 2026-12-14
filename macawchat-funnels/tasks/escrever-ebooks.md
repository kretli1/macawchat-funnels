# Escrever Ebooks

**Task ID:** `escrever-ebooks`
**Pattern:** WZ-TP-001

## Task Anatomy

| Field | Value |
|---|---|
| **task_name** | Escrever Ebooks |
| **status** | `pending` |
| **responsible_executor** | ebook-author |
| **execution_type** | `Agent` |
| **input** | workflow aprovado (seções 1, 2, 4, 6, 8), `BASE-DUVIDAS.md`, `data/guia-ebooks.md`, `data/escada-beneficios.md`, `data/tom-por-publico.yaml`, pasta de ebooks prontos (opcional) |
| **output** | `output/{slug}/ebooks/md/D01.md` a `D05.md`; `producao.json → ebooks[]` com título, subtítulo, camada; pedidos de ilustração `E-D0N-k` em `producao.json → imagens[]` |
| **action_items** | 6 passos |
| **acceptance_criteria** | 5 ebooks, um degrau por ebook, `checklists/ebooks.md` (parte de texto) em PASS |

## Passos

1. **Ebooks prontos.** Se o dono apontou uma pasta, para cada arquivo decidir o D0N que ele ocupa (pelo título e pelo escopo da seção 6). PDF entra como está (`arquivo: "ebooks/prontos/<nome>.pdf"`). Markdown é normalizado para o formato do guia. Só se escreve o que faltar para fechar 5.
2. **Plano da coleção.** Uma linha por ebook: id, título como o lead vê, subtítulo (a promessa curta), degrau, 4 a 7 capítulos. Títulos e escopo vêm da seção 6 aprovada.
3. **D01 inteiro.** Método completo, com força de venda, o detalhe do E1 explicado com o porquê e, se o produto se ingere, dose e sinal de parar.
4. **D02 a D05.** Um degrau cada, com as dúvidas da `BASE-DUVIDAS.md` respondidas no ebook certo.
5. **Sem imagem** (14/11/2026). Apoio visual só com tabela, lista e checklist. Conferir o tamanho: até 20 páginas por ebook.
6. **Conferir.** `node macawchat-funnels/scripts/check-agnostico.mjs macawchat-funnels/output/{slug}/ebooks/md --atual {slug}` e a linha de segurança de `checklists/ebooks.md` (WZ-EB-04).

## Idioma (regra 48)

Ebook inteiro no idioma do lead (título, subtítulo, capítulos, caixas de cuidado), com medidas, exemplos e referências do país do público. Nunca tradução literal de um ebook em português.

## Veto conditions

- Promessa fora do workflow aprovado, mandar parar remédio ou cura de doença grave → reescreve. Promessa forte e garantia ficam (regra 38).
- Depoimento ou número inventado → corta.
- Termo de outro nicho → reescreve.

## Completion criteria

- [ ] 5 arquivos em `ebooks/md/` (ou prontos do dono no lugar)
- [ ] `producao.json` com os 5 ebooks preenchidos
- [ ] Ilustrações pedidas com id e lugar

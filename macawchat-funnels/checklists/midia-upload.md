# Gates da mídia e da subida (WZ-MU)

Rodados pelo `macaw-publisher` antes de entregar o rascunho. Decisão do dono de 14/11/2026.

| ID | Gate | Reprova quando | Como checar | Dono do conserto |
|---|---|---|---|---|
| WZ-MU-01 | Custo aprovado | API paga chamada sem a estimativa aprovada no checkpoint 1 | registro da aprovação no workflow | funnels-chief |
| WZ-MU-02 | Fala final | áudio gerado de texto que não é final ou difere do aprovado além de ajuste de leitura | `producao.json → audios[].final` e `audios/geracao-log.json` | media-producer |
| WZ-MU-03 | Formato | áudio sem o par .ogg (voz gravada) + .m4a (reserva), imagem fora de JPG/PNG, documento fora de PDF, vídeo fora de MP4 | auto, `upload-supabase.mjs` só sobe esses tipos | media-producer |
| WZ-MU-04 | Manifest completo | `midia_id` do `flow-spec.json` sem URL no `midias-manifest.json` | auto, `build-flowspec.mjs` recusa | macaw-publisher |
| WZ-MU-05 | URL no ar | URL que não responde 200/206 ou responde outro tipo | auto, `upload-supabase.mjs` testa cada uma | macaw-publisher |
| WZ-MU-06 | URL só do manifest | URL de mídia no FlowSpec que não veio do manifest | auto, `build-flowspec.mjs` só usa o manifest | macaw-publisher |
| WZ-MU-07 | Leitor e Pixel | fluxo sem leitor de comprovante ou sem Pixel, ou com pixel, integração ou conta de outro produto | `build-flowspec.mjs` recusa sem `--pixel`; conferir conta, pixel e integração no `MACAW.md` contra o checkpoint | macaw-publisher |
| WZ-MU-08 | FlowSpec válido | `validar_fluxo` não compila, ou ciclo, ou saída solta, ou balão acima de 1000 bytes | auto, `build-flowspec.mjs` e `validar_fluxo` | macaw-publisher |
| WZ-MU-09 | Rascunho | fluxo publicado, ou ação confirmada, sem o "sim" do dono | histórico de ações em Integrações > MCP | macaw-publisher |
| WZ-MU-11 | Áudio revisado | áudio sem passar pelo `revisar-audios.mjs`, ou com divergência acima de 8% entre o que foi mandado gerar e o que o Scribe ouviu | auto, `audios/REVISAO-AUDIOS.md` | media-producer |
| WZ-MU-12 | Distribuição dos fluxos | workflow subido num fluxo só, fluxo sem o número do nível na frente do nome (`NN · `) ou grupo fora do seu nível, parte com mais de 60 blocos, tag técnica `Cobrança {N} {Produto}` faltando na conta, ou `MACAW.md` sem a tabela dos fluxos e a ordem de publicar (apoio antes do Front) (regra 44) | `split-flowspec.mjs` sem erro, `macaw-mcp.mjs criar-fluxo --validar` em cada parte com `compila: true` | macaw-publisher |
| WZ-MU-10 | Entrega | `MACAW.md` sem link, sem `falta_para_publicar` ou sem os testes antes de ligar | ler o `MACAW.md` | macaw-publisher |

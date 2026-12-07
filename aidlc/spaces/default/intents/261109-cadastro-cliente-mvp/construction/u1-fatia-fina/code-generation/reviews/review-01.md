## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T01:59:49Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/construction/u1-fatia-fina/code-generation/code-summary.md > Decisões de implementação, item "Redefinição de senha inicial"; infra/terraform/ecs.tf > acesso_redefinicao | A tarefa temporária `acesso_redefinicao` existe no Terraform (entrypoint `sleep infinity`, sem segredos), mas o script de redefinição da senha inicial não foi escrito. O passo 6 da recuperação do banco (reliability-design) depende dele. A lacuna só aparece no code-summary.md; o traceability.json não tem nenhuma linha marcada Deferred para ela. | Registrar a redefinição no traceability.json como Deferred, com o motivo e o dono, e criar o script antes do primeiro teste de restauração em homologação. | New |
| R-02 | Minor | apps/negocio/src/publicacao/publicador-kafka.ts; apps/negocio/src/operacao/topico.ts; apps/negocio/src/operacao/tarefa.ts | Cobertura medida: publicador-kafka 48% das linhas, `topico.ts` e `tarefa.ts` 0%. O total do projeto passa no piso (82,52% das linhas), mas o caminho real de publicação e a recuperação, que são o ponto crítico de aceite e publicação, só foram verificados por leitura. | Antes do primeiro uso real, executar `verificar-esqueleto` com `KAFKA_BROKERS` e anexar o resultado. Considerar testes do publicador com um cliente simulado para tirá-lo dos 48%. | New |
| R-03 | Minor | apps/negocio/src/operacao/verificar-saude.ts:17; apps/interfaces/src/servidor/verificar-saude.ts:12 | Os health checks usam `rejectUnauthorized: false`. Os demais clientes TLS usam `true` ou `verify-full`. A chamada vai a `localhost` dentro do contêiner, então o risco é baixo, mas é a única exceção à regra de TLS verificado. | Comentar no código que a exceção só vale para o endereço local, ou fixar o host em `127.0.0.1` por constante, para que ela não seja reaproveitada em outro contexto. | New |
| R-04 | Minor | infra/terraform/*.tf; apps/*/Dockerfile; compose.yaml | Terraform (`fmt`, `validate`, `plan`), builds de imagem, `compose` e Kafka real não puderam ser executados nesta máquina. O julgamento sobre `dados.tf` (RDS Single-AZ, cifrado, backup de 7 dias, proteção contra exclusão) foi só por leitura e bate com a infrastructure-specification.md. Este é um aviso para a pessoa, não um defeito. | Rodar `terraform fmt -check`, `validate` e `plan`, e construir as imagens, em uma máquina com as ferramentas, antes de aplicar. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run --passWithNoTests packages/contratos/test apps/negocio/test apps/interfaces/test` | PASS: 14 arquivos, 124 testes | Confere com unit-test-instructions.md e com o code-summary.md. |
| `npx vitest run --passWithNoTests --coverage ...` | PASS: linhas 82,52%, instruções 80,47%, ramos 78,83%, funções 81,88% | O piso de 80% das linhas foi atingido. `vitest.config.ts` mantém `thresholds: { lines: 80 }` com aviso de não reduzir, então nenhuma meta foi relaxada. |
| `node scripts/verificar-esqueleto.mjs --topico-simulado` | APROVADO COM RESSALVA: 11 etapas ok | O resultado diz que a publicação real não foi comprovada, como esperado. O script cobre login com troca da senha inicial, consulta de CPF, envio, fila, aceite e recusa do segundo aceite. |
| Leitura de segurança | OK | Cookie `__Host-sessao` (`packages/contratos/src/c1.ts`) com `Secure; HttpOnly; SameSite=Strict`. Proteção contra requisição forjada por `Origin`, cabeçalho próprio e tipo `application/json` em todo pedido que não é GET. Não há SQL montado por interpolação (busca sem resultado). Há papéis de banco por função com GRANTs por coluna em `002_permissoes.sql`. Prazos do banco e índices (`usuario_login_uk`, `processo_um_aberto_uk`, `processo_fila_idx`) estão presentes. O registrador de logs usa lista fechada de campos. Nenhum log de CPF, senha ou cookie foi encontrado. |
| Arquivos da pessoa | OK | Dos arquivos preexistentes, só `.gitignore` mudou (previsto). `.claude/skills/painel-andamento/` aparece como novo, mas não está no source-manifest.json. |

### Summary

A fatia fina está implementada e passa nas três verificações: 124 testes verdes, 82,52% das linhas de cobertura sem relaxar o piso, e a verificação de ponta a ponta aprovada com ressalva, dizendo que a publicação real não foi comprovada. Os controles de segurança e as restrições de banco conferem com os desenhos. Restam quatro pontos menores. A redefinição de senha inicial (usada na recuperação do banco) não foi escrita e falta no traceability.json. O publicador Kafka e a recuperação não têm cobertura. Os health checks aceitam certificado não verificado em `localhost`. Terraform, Docker e Kafka só foram avaliados por leitura.

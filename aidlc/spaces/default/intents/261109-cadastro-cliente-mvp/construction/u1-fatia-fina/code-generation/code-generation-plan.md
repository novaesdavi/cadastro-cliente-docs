# Plano de Geração de Código — u1-fatia-fina

## Summary

- Builds: a fatia fina em TypeScript: entrar, consultar CPF, cadastrar e enviar, ver a fila, aceitar e publicar no tópico
- Touches: novas pastas apps/, packages/, scripts/ e infra/, arquivos de projeto na raiz e linhas novas no .gitignore
- Tests: cerca de 80 testes unitários e de integração e 1 verificação de ponta a ponta; sem Docker aqui, o tópico real não é testado nesta máquina

## Fontes e escopo

Implementa US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2 e US6.1 (`unit-of-work.md`), conforme `functional-spec.md`, `rules.md` e `entities.md`. Segue os contratos C1 e C2 de `contract-summary.md` **com os ajustes** de `functional-spec.md`, `security-design.md` e `reliability-design.md`, e os prazos, índices e limites de `performance-design.md`. A infraestrutura segue `infrastructure-specification.md`. Requisitos de origem: `requirements.md` (NFR9 para a qualidade).

Fica de fora: o que pertence a U2 a U7; os arquivos de pipeline de CI (etapa CI Pipeline); qualquer publicação em AWS.

## Estrutura proposta [assumption]

| Pasta | Conteúdo |
|---|---|
| `packages/contratos/` | Tipos e esquemas de C1 e C2, códigos de erro, validação de CPF |
| `apps/negocio/` | Programa de negócio (Fastify): acesso, clientes, processos, historico, publicacao, migrações |
| `apps/interfaces/` | Servidor de interfaces (Fastify) e aplicação React com Vite |
| `scripts/` | Certificados de desenvolvimento, carga de contas, tarefas de operação, verificação de ponta a ponta |
| `infra/terraform/` | Terraform dos ambientes publicados |

## Arquivos da pessoa que este plano altera

- `.gitignore`: acrescentar, fora do bloco do AI-DLC, `node_modules/`, `dist/`, `coverage/`, `*.tsbuildinfo`, `.env*` (menos o exemplo), `.certs/`, `.terraform/`, `*.tfstate*` e `*.tfplan`. Nenhuma linha existente muda. Os demais arquivos que já existiam ficam como estão.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementar cada camada testável aplicável e, em seguida, escrever e executar os testes dessa camada.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Ordering**: Implementar cada camada testável aplicável e, em seguida, escrever e executar os testes dessa camada.\n- **Methodology evidence**: Resposta da pessoa na Q4 (opção A): teste depois, ou seja, implementar cada camada e escrever os testes dela em seguida.\n- Piso de cobertura de 80% das linhas e execução dos testes em CI antes do merge (Q5, opção A)."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:b37aa52e7947abd3a30892e23189608cbe9f5c0dddb1af39d7532b273bbf0c9f",
  "contract_sha256": "sha256:e748616eb5b3ab384490240a93a801552bd2145942ff920a3b341027c43ec876"
}
```

## Passos

- [x] **Step 1 — Estrutura e configuração** (todas as histórias). `package.json` com workspaces `apps/*` e `packages/*`, versões fixadas e arquivo de trava; TypeScript estrito; Prettier; ESLint com a proibição de HTML cru; linhas novas no `.gitignore`; esqueleto dos três pacotes; configuração por variáveis de ambiente validada na partida, sem segredo no repositório (NFR4.8, NFR9.2).
- [x] **Step 2 — Executor de testes.** Vitest com cobertura V8 e piso de 80% das linhas; PostgreSQL de teste por `TEST_DATABASE_URL` ou, sem ela, pelo pacote `embedded-postgres`, que dispensa Docker [assumption]; conferir que o comando de `unit-test-instructions.md` roda antes do primeiro teste.
- [x] **Step 3 — Contratos compartilhados** (`packages/contratos`; US2.1, US3.1, US6.1). Esquemas fechados de C1 ajustado e de C2, códigos de `Erro` (com `SERVICO_OCUPADO`, `SERVICO_INDISPONIVEL`, `ERRO_INTERNO` e `RESULTADO_DESCONHECIDO`), CPF (BR2.1) e validações de campos (BR3.1 a BR3.4). Em seguida, escrever e rodar os testes.
- [x] **Step 4 — Banco: implementar** (US1.1, US3.1, US4.1, US5.2). Migrações `node-pg-migrate` para as entidades de `entities.md` (com `ultimaTentativaEm`), identificadores `bigint`, restrições únicas (CPF, um processo aberto por cliente, consulta por sessão), índices de `performance-design.md`; script de preparo dos quatro papéis com as permissões de `security-design.md`.
- [x] **Step 5 — Banco: testar.** Restrições, um processo aberto por cliente, histórico sem `UPDATE` nem `DELETE` para a aplicação e colunas proibidas à carga externa (NFR4.15, NFR5.1).
- [x] **Step 6 — Acesso a dados: implementar.** Conjunto de conexões e prazos (conexão 1 s, comando 2 s, trava 1,5 s), transação que não envia `COMMIT` com prazo vencido, repositórios por bloco, SQL só com parâmetros, erro do banco registrado só com código e restrição.
- [x] **Step 7 — Acesso a dados: testar.** Repositórios, concorrência no envio, prazo vencido antes do `COMMIT`, colisão de identificador com uma repetição.
- [x] **Step 8 — Regras de negócio: implementar** (US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2, US6.1). Acesso (Argon2id, limitador de 2 cálculos com fila de 20, entrada e bloqueio com releitura, sessão de 15 minutos, troca de senha); Clientes; Processos (envio em uma transação, fila, marca condicionada, aceite na ordem de BR5.2); Historico (BR6.6); Publicacao (mensagem C2 com chave `idCliente`, `acks=all`, produtor idempotente, 10 s, no máximo 5 ao mesmo tempo, TentativaPublicacao; modo IAM obrigatório quando publicado); limpeza de hora em hora. Publicacao fica atrás de uma interface, para os testes sem tópico.
- [x] **Step 9 — Regras de negócio: testar.** BR1.x a BR6.x, incluídos o intercalamento de aceites, a falha do tópico sem mudança de status, o relógio substituível e a mensagem publicada conferida contra o esquema C2.
- [x] **Step 10 — API do negócio: implementar.** Rotas `/api/v1` ajustadas (`POST /sessoes`, `DELETE /sessoes`, `POST /senhas/troca`, `POST /clientes/consultas`, `GET /processos`, `GET /processos/{idProcesso}`, `POST /processos` com `acao: enviar`, `POST /processos/{idProcesso}/decisoes` só com aceitar); autorização declarada por rota, que impede a partida se faltar; contrato de erro e classe grava ou consulta; limite de 32 KiB; logs com lista fechada de campos; `/saude/vivo` e `/saude`; HTTPS na porta 3443; parada em até 20 s; script de health check do contêiner.
- [x] **Step 11 — API do negócio: testar.** Integração das rotas com o banco: matriz de rota por perfil, contrato de erro, saúde com banco ou tópico em falha, logs sem CPF, senha nem cookie (NFR4.10).
- [x] **Step 12 — Servidor de interfaces: implementar e testar.** Repasse sem repetição, com HTTPS e certificado conferido; cookie `__Host-sessao`; proteção contra requisição forjada; cabeçalhos de segurança; `idPedido` e `idConsulta`; prazos de 14,5 s e 8 s; 502 conforme a classe da rota; saúde própria. Depois, os testes dessa camada.
- [x] **Step 13 — Telas: implementar** (US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2). Login e troca de senha, consulta de CPF que junta as duas chamadas, cadastro sem "Salvar", fila, análise e aceite; menu por perfil; mensagens de erro e de resultado desconhecido; formulário preservado após novo login; `data-testid` nos elementos interativos.
- [x] **Step 14 — Telas: testar.** Vitest com Testing Library: as telas e os resultados da consulta de F2, resposta antiga ignorada, botão desativado, ações escondidas por perfil.
- [x] **Step 15 — Execução local e verificação de ponta a ponta** (todas). Certificados de desenvolvimento, carga de contas de exemplo com dados fictícios e Argon2id, arquivo de composição com PostgreSQL e Kafka para quem tiver Docker, e `scripts/verificar-esqueleto`: sobe os dois programas e percorre entrar, consultar, cadastrar, enviar, fila e aceitar. Com `KAFKA_BROKERS`, publica de verdade e lê a mensagem de volta. Sem tópico, **falha**; só roda com tópico simulado quando se passa `--topico-simulado`, e o resultado diz que a publicação real não foi comprovada.
- [x] **Step 16 — Imagens e infraestrutura.** Dockerfiles dos dois programas e das tarefas de operação (preparo do banco, migrações, tópico, recuperação) e Terraform de `infrastructure-specification.md`: rede, balanceador e regras, ECS com health checks e implantação, Cloud Map, RDS com grupo de parâmetros e proteções, MSK Serverless, segredos sem valores, ECR, logs, verificador com o código dele, painel e estado em S3. Nada é aplicado. Sem Terraform e Docker nesta máquina, esses arquivos ficam **sem validação**, e o resumo diz isso.
- [x] **Step 17 — Documentação e rastreabilidade.** Guia de execução em `apps/README.md`; especificações C1 e C2 atualizadas junto do código do negócio (o dono dos contratos); `code-summary.md`, `source-manifest.json` e `traceability.json`.

## Pontos para sua atenção

- **Tópico real:** sem Docker nem broker aqui, a publicação é testada contra um substituto. A prova do esqueleto de ponta a ponta precisa de um Kafka acessível.
- **Biblioteca do Kafka:** `@confluentinc/kafka-javascript`; se não instalar nesta máquina ou não renovar o token IAM, usa-se KafkaJS, alternativa já prevista, e a troca é registrada.
- **Custo do MSK Serverless em São Paulo:** ainda não estimado. Escrever o Terraform não gera custo; aplicar, sim.
- **Separação de funções:** até a U4, quem envia pode aceitar o próprio envio.

## Assumptions & Open Questions

- [assumption] Estrutura de pastas, `embedded-postgres`, `selfsigned` para certificados de desenvolvimento e `argon2` como biblioteca de senha são escolhas deste plano.
- [assumption] Os valores marcados como premissa nos desenhos continuam como premissa no código e ficam configuráveis onde o desenho pede.
- Pergunta aberta: onde haverá um Kafka para a verificação real do esqueleto.

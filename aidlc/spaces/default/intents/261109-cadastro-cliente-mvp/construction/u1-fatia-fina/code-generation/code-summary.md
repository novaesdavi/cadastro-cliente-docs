# Resumo da Geração de Código — u1-fatia-fina

## O que foi construído

A fatia fina inteira em TypeScript estrito (Node 24 executa os `.ts` direto): entrar com troca da senha inicial, consultar CPF, cadastrar e enviar ao Backoffice, abrir a fila e a análise, aceitar e publicar no tópico. Os 17 passos de `code-generation-plan.md` estão feitos e marcados. O guia de execução está em `apps/README.md`.

## Arquivos criados e alterados

A lista exata está em `source-manifest.json` (134 caminhos). Por área:

| Área | Conteúdo |
|---|---|
| Raiz | `package.json` (workspaces, versões fixas), `package-lock.json`, `tsconfig*.json`, `vitest.config.ts` (piso de 80% das linhas), `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.dockerignore`, `.env.example`, `compose.yaml`; no `.gitignore`, só as linhas novas do plano |
| `packages/contratos` | Esquemas fechados de C1 e C2, códigos de `Erro`, CPF, validação de campos, leitura de configuração, registrador de logs com lista fechada de campos, gerador das especificações |
| `apps/negocio` | Blocos Acesso, Clientes, Processos, Historico e Publicacao; API Fastify por HTTPS com autorização declarada por rota; banco com prazos; migrações; publicador Kafka (IAM) e em memória; rotinas de operação (`preparar-banco`, `migrar`, `criar-topico`, `carregar-contas`, `recuperar`); limpeza periódica; `contratos/c1-openapi.yaml` e `c2-asyncapi.yaml` |
| `apps/interfaces` | Servidor Fastify (HTTPS, repasse sem repetição, cookie `__Host-sessao`, proteção contra requisição forjada, cabeçalhos de segurança, aplicação estática pré-comprimida) e a aplicação React: login, troca de senha, consulta, cadastro, fila e análise |
| `scripts` | Certificados de desenvolvimento, preparo local, geração dos contratos, compressão da aplicação web, verificação de ponta a ponta |
| Imagens e infraestrutura | Dockerfiles do negócio, das interfaces e das rotinas; `infra/terraform` (rede, balanceador e regras de `/saude`, ECS com health checks e implantação, Cloud Map, RDS com grupo de parâmetros e proteções, MSK Serverless, segredos sem valores, ECR, logs, verificador em Lambda, painel, bootstrap do estado em S3) |

## Decisões de implementação

- **Aceite em três momentos:** marca `publicacaoIncerta` (só vale se o processo ainda está em Enviado para Backoffice), publica e conclui numa transação. Publicação não confirmada não muda nenhum status; publicação confirmada com gravação final falha deixa a marca e registra `aceite.publicadoSemGravacao`.
- **Resultado desconhecido:** o repasse das interfaces devolve 502, nunca 504; rota que grava com resposta perdida vira `RESULTADO_DESCONHECIDO`, rota de consulta ou falha antes do envio vira `SERVICO_INDISPONIVEL`. Nunca há repetição automática.
- **Prazos:** 14 s no aceite e 7 s nas demais no negócio; 14,5 s e 8 s nas interfaces; 15 s e 10 s no navegador.
- **Formulário guardado:** quando a sessão acaba com o formulário preenchido, ele fica só na memória da página; se a mesma pessoa entra de novo, o CPF é consultado sozinho e o formulário volta, e se entra outra pessoa ele é descartado. Nada vai para armazenamento do navegador.
- **Contratos gerados dos esquemas:** C1 e C2 em YAML saem dos mesmos esquemas que validam as entradas, e um teste falha se os arquivos versionados ficarem defasados.
- **Verificação de ponta a ponta honesta:** sem tópico ela falha; só roda com tópico em memória quando pedido (`--topico-simulado`) e então diz que a publicação real não foi comprovada.
- **Redefinição de senha inicial:** a tarefa de acesso temporário existe no Terraform, mas o script de redefinição da imagem (hash Argon2id lido da entrada da tarefa) não foi escrito; o plano não o listava.

## Testes e cobertura

- Comando da unidade: `npx vitest run --passWithNoTests packages/contratos/test apps/negocio/test apps/interfaces/test`, 14 arquivos e 124 testes, todos passando.
- Com `--coverage`: **linhas 82,52%** (piso de 80% mantido), instruções 80,47%, ramos 78,83%, funções 81,88%. Fora do piso (0% de cobertura): `main.ts` dos dois programas, `tarefa.ts`, `topico.ts`, `verificar-saude.ts` e `main.tsx`, que são pontos de entrada ou dependem de serviço externo.
- `format:check`, `lint` e `typecheck` (servidor e aplicação web) passam.
- `node scripts/verificar-esqueleto.mjs --topico-simulado`: aprovado com ressalva (11 etapas, banco temporário, dois programas por HTTPS, tópico em memória).
- Sem `--topico-simulado` e sem `KAFKA_BROKERS` o script sai com código 2, como esperado.

## Escrito mas não executado nesta etapa

| Item | Motivo |
|---|---|
| Build das três imagens e subida do `compose.yaml` | Sem Docker nesta máquina |
| Todo o Terraform (`fmt`, `validate`, `plan`) | Sem Terraform nesta máquina; nada foi aplicado |
| Publicação real no Kafka e leitura de volta (`verificar-esqueleto` com `KAFKA_BROKERS`) | Sem Kafka nesta máquina; o publicador real só foi testado contra um endereço sem conexão |
| Renovação do token IAM do MSK pela biblioteca `@confluentinc/kafka-javascript` | Depende de MSK real |
| Rotinas `criar-topico`, `recuperar` (leitura do tópico) e `preparar-banco` (Secrets Manager) contra serviços reais | Dependem de Kafka e AWS reais |
| Teste de carga, teste de restauração, calibração do Argon2id em produção, teste de logs do banco | São gates de produção em homologação (`cicd-pipeline.md`) |

## Desvios do plano

- `contexto.tsx` virou `contexto.ts` (não tem JSX).
- Os contratos C1 e C2 são gerados por `scripts/gerar-contratos.mjs` e por `packages/contratos/src/especificacoes.ts`, em vez de escritos à mão.
- Acrescentados fora da lista do plano, por necessidade: `apps/negocio/src/operacao/recuperacao.ts`, `contas.ts`, `topico.ts` e `tarefa.ts` (as rotinas de operação), `scripts/apoio/ambiente-local.ts` e `scripts/preparar-local.mjs`.
- `traceability.json` marca `N/A`, com o motivo, as metas que só o teste de carga ou a CI comprovam (NFR1.1, NFR2.3, NFR3.1, NFR3.2, NFR3.4, NFR3.5, NFR4.12) e a pendência da LGPD (NFR6.1).
- O `AC6.3.2` (mensagem de erro que orienta aceitar de novo) ficou como `OK` na tela de análise; o desenho funcional o tinha como `N/A`.

## Pendências para produção (de `infrastructure-specification.md`)

Domínio e certificado ACM, conta e CIDR, endereço do MSK em `topico_brokers`, estimativa de custo em `sa-east-1` antes do primeiro `apply`, pessoas responsáveis pelas rotinas (sem nome), papéis IAM das pessoas que acionam carga e redefinição, comprovação das réplicas sincronizadas do tópico, áreas consumidoras e U4 entregue.

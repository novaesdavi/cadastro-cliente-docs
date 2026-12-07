# Pipeline de Entrega — u1-fatia-fina

## Fontes e limites

O processo segue `team.md`: testes, tipos, formatador e linter rodam em CI antes do merge; a publicação de cada ambiente é manual; produção exige aprovação de quem conduz o PRD, ainda sem nome; no congelamento de dezembro e início de janeiro só se publicam correções urgentes aprovadas. A unidade usa Terraform, ECS/Fargate, RDS PostgreSQL e MSK Serverless em `sa-east-1`. Os gates e a recuperação respeitam `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md`, `logical-components.md`, `functional-spec.md`, `components.md` e `contract-summary.md`.

Esta etapa define o fluxo e os controles; não escolhe o provedor de CI nem escreve arquivos de pipeline. Provedor, repositório e papéis IAM da CI ficam para CI Pipeline. A CI verifica e prepara artefatos, e não publica em nenhum ambiente.

## Fluxo de integração contínua

1. Validar formatação (Prettier), lint (ESLint, incluída a proibição de HTML cru) e tipos estritos.
2. Testes unitários e de integração, com cobertura de linhas de pelo menos 80% (NFR9.1), incluídas as permissões negadas do banco.
3. Auditoria de dependências e verificação de segredos; falha com vulnerabilidade crítica (NFR4.12).
4. Construir as imagens de interfaces, negócio e rotinas de operação, com tag imutável por commit. A publicação no ECR acontece só depois dos testes, na execução do ramo principal.
5. Terraform `fmt` e `validate`; gerar o plano para revisão, sem `apply` automático.
6. Bloquear o merge quando qualquer verificação obrigatória falhar.

## Publicação manual por ambiente

| Stage | Ação | Gate |
|---|---|---|
| 1. Selecionar versão | Escolher imagens imutáveis aprovadas e a revisão do Terraform | Operador confirma commit e ambiente |
| 2. Infraestrutura | `terraform plan` do ambiente, revisão e `apply` | Aprovação manual do plano, com atenção a mudanças destrutivas e de rede; no primeiro ambiente publicado, custo estimado e modelo de MSK confirmados; um `apply` por vez |
| 3. Preparo inicial (só na primeira vez) | Gravar certificados internos nos segredos; tarefa de preparo do banco (papéis) | Tarefas encerradas com sucesso |
| 4. Tópico | Tarefa avulsa cria, configura e descreve o tópico | Partições, retenção e réplicas conferidas e registradas |
| 5. Migrações | Tarefa avulsa com o papel Migração, antes de qualquer tráfego para a versão nova | Sucesso; compatível com a versão anterior |
| 6. Aplicação | Atualizar as definições de tarefa: primeiro o negócio, depois as interfaces | Tarefas `HEALTHY`, serviço estável e `/saude` dos dois em 200; sem isso, o circuit breaker reverte |
| 7. Contas (primeira vez e atualizações) | Carga externa pelo acesso temporário auditado | Antes da primeira carga: calibração do Argon2id aprovada |
| 8. Verificação | Fumaça conforme o ambiente (abaixo) | Parar a promoção com erro, saúde falhando ou métrica pior |

Na primeira vez, os serviços são criados sem tarefas em execução e só recebem tarefas depois dos passos 3 a 5.

### Fumaça por ambiente

| Ambiente | O que se executa |
|---|---|
| Homologação | Jornada completa com dados fictícios: entrar, consultar, cadastrar, enviar, abrir a fila, aceitar e confirmar a publicação no tópico (leitura com a identidade de recuperação) |
| Produção | **Sem escrita e sem publicação:** página inicial por HTTPS com certificado válido; `GET /processos` sem sessão recusado com 401; `/saude` fora do verificador respondendo 404; verificador registrando os dois programas disponíveis; health checks do ECS e alvo do balanceador saudáveis |

Em produção não se cria cliente de teste: o histórico não se apaga e as áreas leem o tópico.

### Gate de produção

Produção só é publicada com **todos** os itens, registrados:

| Item | Origem |
|---|---|
| U4 entregue. A U1 não vai para produção com usuários reais antes da U4 | NFR4.6 |
| Teste de carga aprovado em homologação com o dimensionamento de produção, MSK real, 1.000 cadastros fictícios e as condições de `performance-design.md`, antes da primeira produção | NFR3.4 |
| Amostras do teste de carga também para a leitura da sessão atual (até 1 s) e a fila com remetente (até 2 s) | NFR3.5 |
| Testes de aceites simultâneos nas duas ordens, de gravação final derrubada depois da publicação confirmada e de publicação confirmada entre 9 e 10 s | NFR8.4, NFR8.5 |
| Calibração do Argon2id (até 150 ms por cálculo) e teste da rajada de entradas, antes da primeira carga de contas | NFR3.2, NFR4.14 |
| Restauração testada, com o tempo medido, antes da primeira produção e dentro dos últimos 6 meses | NFR2.2, NFR2.3 |
| Teste de logs sem dados pessoais, incluídos os do banco | NFR4.10 |
| Evidência, feita em homologação, do teste das rotas `/saude` no listener (404 fora do verificador, sem contornar a regra por maiúsculas, barra final ou codificação) e do teste de TLS com validação do certificado interno | NFR4.1, NFR4.7 |
| Teste de redefinição de senha inicial em conta fictícia, com o evento de registro sem dados pessoais | NFR4.15 |
| Réplicas sincronizadas, líder não sincronizado e tolerância à perda de um nó comprovados | NFR8.1 |
| Áreas consumidoras, caminho de rede e contrato C2 definidos | C2 |
| Pendência da LGPD registrada, com a situação conhecida por quem aprova | NFR6.1 |
| Aprovação de quem conduz o PRD e responsáveis operacionais nomeados | `team.md` |

Sem a pessoa aprovadora nomeada, produção continua bloqueada. Homologação e produção são acionadas manualmente, sem promoção automática após o merge. Cada ambiente tem estado, variáveis, IAM e segredos próprios. Dados de produção nunca vão para outros ambientes (NFR6.3).

## Implantação, estratégia e segredos

- Cada serviço ECS troca a tarefa com mínimo saudável de 100% e máximo de 200%, circuit breaker com reversão e `stopTimeout` de 30 s. O critério de saúde é o health check de contêiner em `/saude/vivo` nos dois serviços; nas interfaces, também o alvo do balanceador. O negócio não está atrás do balanceador. Não há blue/green nem canary.
- Publicar fora do horário da meta quando possível: a troca do negócio pode causar alguns segundos de erros enquanto o DNS atualiza.
- Respeitar o congelamento do fim do ano e a exceção para correção urgente aprovada.
- Segredos são lidos em tempo de execução. A CI assume um papel IAM temporário; nenhuma chave permanente, senha ou token entra em código, imagem, log, variável versionada, estado ou plano do Terraform.
- Migração destrutiva exige plano de recuperação aprovado.
- Mudanças no tópico ou no esquema C2 são combinadas com os consumidores.

## Rollback

1. Parar a promoção. O circuit breaker já mantém ou restaura a última revisão estável quando a tarefa nova não fica saudável.
2. Se o problema aparecer depois, voltar às definições de tarefa e imagens anteriores, o negócio e as interfaces na ordem compatível com o contrato C1; conferir health checks, `/saude` e a fumaça do ambiente (em produção, só a fumaça sem escrita).
3. Se a causa for o Terraform, voltar à revisão aprovada, revisar novo `plan` e aplicar manualmente.
4. Não remover nem recriar banco, cluster, tópico, estado ou dados como rollback de rotina. Com alteração incompatível ou perda de dados, seguir a restauração de `reliability-design.md` e os passos de `infrastructure-specification.md` antes de liberar o uso.
5. Registrar versões, ambiente, quem aprovou, quem operou, resultado e ação; revisar depois quando houver impacto.

## Assumptions & Open Questions

- Provedor de CI e plataforma de repositório ainda não definidos.
- Quem conduz o PRD e aprova produção continua sem nome.
- Confirmar o calendário anual do congelamento (`team.md`) com quem aprova.
- Plano de compatibilidade e rollback das migrações: detalhar em CI Pipeline.

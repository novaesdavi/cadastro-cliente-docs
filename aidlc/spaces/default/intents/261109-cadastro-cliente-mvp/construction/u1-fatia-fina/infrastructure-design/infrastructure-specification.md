# Especificação de Infraestrutura — u1-fatia-fina

## Contexto e fontes

Este desenho implementa a fatia fina definida em `functional-spec.md`, os nove blocos de `components.md`, os contratos C1/C2 de `contract-summary.md` e as decisões de `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`. As escolhas confirmadas para esta etapa são: interfaces públicas por HTTPS; ECS com Fargate para os dois programas; Amazon MSK Serverless; Terraform; região AWS `sa-east-1`. O dimensionamento e as configurações que dependem de validação da oferta AWS permanecem como pendências, não como capacidades presumidas.

O volume inicial é de até 20 usuários e 50 cadastros por dia, com uma instância de cada programa e um banco (NFR1.2). Crescimento acima desses limites exige rever capacidade e metas (NFR1.3). A meta é 99% de disponibilidade entre 8h e 19h, horário de Brasília, em cada janela de 30 dias [assumption]; paradas fora do horário são permitidas (NFR2.1).

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Região | `sa-east-1` | Escolhida para produção; também será a região inicial dos recursos de aplicação. |
| Compute model | Duas aplicações Node.js em serviços ECS com Fargate: servidor de interfaces e programa de negócio; uma tarefa de cada serviço, sem auto scaling | Atende ao volume e à decisão de uma instância por programa (NFR1.2). Fargate evita administrar instâncias EC2; tarefas são reiniciadas pela plataforma após falha (NFR2.8). |
| Ingress | Application Load Balancer público em sub-redes públicas, HTTPS na porta 443 e certificado ACM; timeout de requisição acima de 15 segundos, sem repetição automática | Interfaces acessíveis pela internet com tráfego cifrado, sem cortar o prazo máximo do cliente HTTP nem repetir operações. O domínio e a validação do certificado ainda precisam ser definidos. |
| Networking topology | VPC em `sa-east-1`, sub-redes públicas para o balanceador e privadas para Fargate, PostgreSQL e MSK; sem endereço público nas tarefas e no banco | O banco e o tópico não têm acesso público. Regras de security groups limitam cada fluxo ao chamador necessário. |
| Egress | Saída controlada das tarefas privadas para ECR, Secrets Manager, CloudWatch Logs e MSK IAM. Comparar VPC endpoints com NAT durante o plano Terraform, registrando custo e tráfego; não criar NAT por zona sem justificar o custo | Permite buscar imagens, segredos e enviar logs sem expor serviços de dados. NAT e endpoints têm custo fixo/por tráfego; a seleção final é validada pelo `terraform plan`. |
| Application routing | O balanceador encaminha tráfego de aplicação somente ao servidor de interfaces. O servidor de interfaces é o único chamador do programa de negócio. O endpoint público de saúde `/saude` é permitido somente ao verificador; `/saude/vivo` é usado pelo balanceador para health checks | Mantém o negócio privado e distingue processo vivo de dependências indisponíveis (NFR7.3). O verificador externo deve usar autenticação/restrição de origem; o mecanismo e sua origem são definidos em Observability Setup. |
| Storage strategy | Amazon RDS for PostgreSQL, instância Single-AZ privada, armazenamento cifrado e backup automatizado diário retido por 7 dias | PostgreSQL implementa as transações e restrições da aplicação. Uma única instância e ausência de réplica são riscos aceitos no desenho de escalabilidade; a recuperação deve atingir até 19h do dia útil seguinte (NFR2.2, NFR2.3). |
| Environments | Desenvolvimento local com PostgreSQL e Kafka em contêineres; ambientes AWS não produtivos usam dados gerados. Produção segue o mesmo desenho lógico, com dimensões e credenciais próprias | Mantém paridade sem copiar dados pessoais de produção (NFR6.1 e `tech-stack-decisions.md`). A quantidade e os nomes dos ambientes AWS ainda não foram definidos. |
| IaC approach | Terraform, com módulos e variáveis por ambiente, `terraform fmt`, `validate`, plano revisado e estado remoto cifrado, versionado e bloqueado em S3 | Escolha confirmada. O bucket de estado é bootstrap separado, com acesso restrito; não armazenar valores secretos no código, estado ou plano compartilhado. |
| Resource sizing | Iniciar com a menor configuração AWS suportada que passe os testes de carga e de senha; fixar CPU, memória, PostgreSQL e limites de conexão após medir | A carga é pequena, mas o Argon2id impõe limite de CPU e concorrência. Não presumir tamanho sem medição em ambiente representativo. |
| Recovery | Backups diários do RDS; teste de restauração antes da primeira publicação em produção e a cada seis meses; roteiro reconcilia processos restaurados com mensagens do tópico e encerra sessões | Atende ao RPO de até um dia e ao procedimento pós-restauração já aprovado (NFR2.2–NFR2.4). |

### Fluxos de rede e controles

| Origem | Destino | Acesso |
|---|---|---|
| Usuário externo | Application Load Balancer | HTTPS 443; HTTP redirecionado para HTTPS, sem encaminhar conteúdo sensível em endereços. |
| Verificador de disponibilidade | Application Load Balancer e endpoints privados de saúde | HTTPS; liberar `/saude` apenas para a identidade/origem aprovada do verificador. |
| Application Load Balancer | Serviço ECS de interfaces | Porta do servidor de interfaces; somente pelo security group do balanceador. |
| Serviço ECS de interfaces | Serviço ECS de negócio | HTTPS C1; somente pelo security group das interfaces. |
| Serviço ECS de negócio | RDS PostgreSQL | TLS com validação do certificado; somente pelo security group do negócio. |
| Serviço ECS de negócio | Tópico MSK Serverless | TLS e autenticação IAM temporária; permissão de escrita restrita ao tópico C2. |
| Tarefas ECS | Secrets Manager, ECR e CloudWatch Logs | Identidades de tarefa com menor privilégio; sem chaves AWS estáticas. |
| Rotina de backup/restauração | RDS e MSK | Identidade operacional separada, acesso temporário e ações registradas; escopo final definido no procedimento de operação. |

Banco e MSK não recebem tráfego público. Não habilitar logging de corpos, cookies, credenciais, CPF ou dados pessoais nos componentes intermediários (NFR4.10).

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Amazon ECS / AWS Fargate | Hospedagem dos programas de interfaces e negócio | Um serviço e uma tarefa inicial por programa; tarefas em sub-redes privadas; implantação gradual controlada pelo ALB e health checks | Sem auto scaling inicial (NFR1.2). Configuração de CPU/memória é definida após teste, não por estimativa. |
| Application Load Balancer | Entrada HTTPS e distribuição para interfaces | Público, HTTPS 443, certificado ACM; timeout acima de 15 segundos; sem repetição de pedidos; health check `/saude/vivo`; nenhuma rota direta para o serviço de negócio | Domínio DNS e endereço ainda não fornecidos. |
| Amazon RDS for PostgreSQL | Banco de clientes, processos, sessões e histórico | Single-AZ, privado, TLS, criptografia em repouso, cópia diária, retenção de 7 dias; papéis separados para migração, aplicação, carga externa e recuperação; aplicação sem permissão de schema e com histórico somente leitura/acréscimo | Sem réplica de leitura ou Multi-AZ nesta versão; coerente com o risco de instância única aceito (NFR1.2 e `scalability-design.md`). Fixar versão principal compatível com `tech-stack-decisions.md`. |
| Amazon MSK Serverless | Tópico de cadastros aceitos C2 | Região `sa-east-1`; TLS e IAM; criar o tópico contratual com três partições, chave `idCliente` e retenção de 14 dias [assumption]; criação automática de tópicos desligada | A confirmação de entrega e idempotência do produtor seguem NFR8.1. Validar que Serverless suporta a retenção, a tolerância a falha e a configuração exigida antes de provisionar; confirmar o canal e as identidades dos consumidores antes de produção. |
| AWS Secrets Manager | Segredos de conexão e credenciais operacionais | Segredos lidos em runtime pelas tarefas; acesso separado por função; nenhuma senha em Terraform, imagem, log ou repositório | Rotação e responsáveis são definidos na operação. |
| Amazon ECR | Imagens dos dois programas | Repositórios separados, tags imutáveis por versão/commit, leitura só pelas funções ECS; verificação de imagem no fluxo de build | Política de retenção de imagens ainda precisa ser definida, preservando versões necessárias para rollback. |
| Amazon CloudWatch Logs | Coleta de logs estruturados | Os dois programas enviam JSON sem dados pessoais; falhas e `idProcesso` das publicações não confirmadas são registrados conforme NFR7.1/NFR7.2 | Prazo de retenção e custo ainda dependem da decisão de retenção operacional; não presumir retenção ilimitada. |
| Amazon CloudWatch metrics/alarms | Métricas de plataforma | Saúde de tarefas, balanceador, banco e MSK; métricas de aplicação derivadas dos eventos definidos em `observability-design.md` | Metas do sistema não são substituídas por métricas de infraestrutura. Alarmes e destinatários aguardam Observability Setup e a nomeação de responsáveis. |
| Amazon S3 | Estado remoto do Terraform | Bucket dedicado, bloqueio de acesso público, criptografia, versionamento e locking habilitado; acesso administrativo restrito | Não guardar artefatos de dados da aplicação neste bucket. O bootstrap e o procedimento de recuperação do estado são documentados antes do primeiro `apply`. |
| Amazon VPC | Isolamento de rede | Sub-redes públicas para ALB e privadas para tarefas, banco e MSK; security groups com regras mínimas | Quantidade de zonas e custo de egress devem ser confirmados no plano da conta. |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Programa de negócio em ECS/Fargate | U1 (`u1-fatia-fina`) | U2–U7, que ampliam os mesmos programas (`tech-stack-decisions.md`) | Somente interfaces e monitoramento aprovados; IAM de tarefa próprio. |
| Programa de interfaces em ECS/Fargate e ALB | U1 (`u1-fatia-fina`) | U2–U7, que ampliam os mesmos programas | ALB público expõe apenas interfaces; tarefas em sub-redes privadas. |
| PostgreSQL em RDS | U1 (`u1-fatia-fina`) | U2–U7, para entidades compartilhadas do sistema | Security group apenas dos serviços e rotinas autorizados; papéis de banco separados. |
| Tópico MSK Serverless C2 | U1 (`u1-fatia-fina`) | Consumidores externos ainda não identificados; U5 estende os pedidos publicados | Escrita somente pelo serviço de negócio; leitores recebem identidade própria e permissão limitada. |
| Logs, segredos e estado Terraform | U1 (`u1-fatia-fina`) | Unidades posteriores e equipe operacional | Acesso IAM por função, mínimo necessário; sem segredo de aplicação no estado Terraform. |

## Decisões pendentes antes do primeiro ambiente publicado

- Confirmar domínio DNS e titularidade do certificado ACM para as interfaces HTTPS.
- Confirmar em qual conta AWS e em quais ambientes (desenvolvimento/homologação/produção) os recursos serão criados.
- Validar limites, compatibilidade e custo do MSK Serverless com autenticação IAM, três partições e os requisitos de entrega; identificar as áreas consumidoras e acordar o contrato C2.
- Escolher o verificador de disponibilidade, sua identidade/origem permitida e quem recebe alarmes. Não há destinatário nomeado; a U1 não envia alertas por e-mail.
- Definir o tamanho inicial do RDS e das tarefas após teste de carga, além da retenção dos logs e das imagens.
- Planejar o bootstrap protegido do bucket de estado Terraform e quem pode executar `plan` e `apply`.

## Rollback e recuperação

- Para falha de aplicação, interromper a promoção manual e restaurar a revisão anterior da definição de tarefa ECS e da imagem imutável. Conferir health checks e as jornadas de login, consulta, cadastro e publicação.
- Para mudança de infraestrutura, reverter a configuração Terraform para a revisão aprovada anterior e revisar `terraform plan` antes de aplicar. Não destruir banco, MSK, tópico ou dados persistentes como parte de rollback de rotina.
- Para migração de banco incompatível ou perda de dados, parar a promoção, seguir o procedimento de restauração do backup e reconciliação do tópico documentado em `reliability-design.md`; essa recuperação pode exigir endpoint restaurado e validação humana antes de reabrir o acesso.
- Alterações de rede ou certificado só são concluídas depois de verificar acesso HTTPS e saúde dos dois programas. Nenhuma publicação é automática: cada ambiente é publicado manualmente, e o congelamento de dezembro/início de janeiro permite somente correções urgentes aprovadas.

## Assumptions & Open Questions

- [assumption] O balanceador público termina TLS e encaminha apenas para o servidor de interfaces; domínio e certificado ainda dependem de informação da empresa.
- [assumption] O banco AWS será RDS for PostgreSQL Single-AZ porque o desenho aceita uma instância de banco e não pede replicação; perda do banco segue o RPO/RTO aprovados.
- [assumption] Um serviço ECS com uma tarefa por programa é a primeira implantação; CPU, memória e conexão com o banco serão dimensionados por medição.
- A configuração de três partições e a tolerância a falha em MSK Serverless devem ser verificadas contra a oferta/região antes de provisionar.
- A identidade de leitura para recuperação e as identidades de leitura das áreas consumidoras permanecem pendentes.
- O responsável pela operação de backup, restauração e publicação em produção ainda não foi nomeado.

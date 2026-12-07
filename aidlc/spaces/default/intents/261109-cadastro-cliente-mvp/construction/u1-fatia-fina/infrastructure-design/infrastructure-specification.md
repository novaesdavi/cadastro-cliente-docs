# Especificação de Infraestrutura — u1-fatia-fina

## Contexto e fontes

Este desenho implementa a fatia fina definida em `functional-spec.md`, os nove blocos de `components.md`, os contratos C1/C2 de `contract-summary.md` (com os ajustes de `security-design.md` e `reliability-design.md`) e as decisões de `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md` e `logical-components.md`. As escolhas confirmadas para esta etapa são: interfaces públicas por HTTPS; ECS com Fargate para os dois programas; Amazon MSK Serverless; Terraform; região AWS `sa-east-1`.

O volume inicial é de até 20 usuários e 50 cadastros por dia, com uma instância de cada programa e um banco (NFR1.2). Crescimento acima desses limites exige rever capacidade e metas (NFR1.3). A meta é 99% de disponibilidade entre 8h e 19h, horário de Brasília, em cada janela de 30 dias [assumption]; paradas fora do horário são permitidas (NFR2.1).

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Região e zonas | `sa-east-1`, com sub-redes em duas zonas de disponibilidade | O balanceador e o grupo de sub-redes do banco pedem pelo menos duas zonas; o MSK Serverless recebe as mesmas duas [assumption]. As tarefas e o banco continuam em instância única. |
| Compute model | Dois serviços ECS com Fargate (interfaces e negócio), uma tarefa por serviço, sem auto scaling; rotinas de operação como tarefas avulsas | Atende NFR1.2 sem servidores a manter. |
| Ingress | Application Load Balancer público, HTTPS 443 com certificado ACM, HTTP redirecionado, tempo ocioso de 60 s, sem log de acesso do balanceador | O tempo fica acima dos 15 s do navegador (`reliability-design.md`). O balanceador não repete pedidos nem registra corpo ou cookie. Domínio e certificado ainda precisam ser definidos. |
| TLS interno | Balanceador → interfaces: alvo HTTPS na porta 3443. Interfaces → negócio: HTTPS na porta 3443, com validação do certificado | Cobre os quatro trechos de NFR4.7. Ver "Endereço e certificados internos". |
| Networking topology | VPC `10.40.0.0/16` [assumption], 2 sub-redes públicas (balanceador e NAT) e 2 privadas (tarefas, banco, MSK, verificador); sem IP público em tarefas e banco | NFR4.13. O CIDR precisa ser confirmado para não se sobrepor ao de redes que venham a consumir o tópico. |
| Egress | Um NAT Gateway em uma zona e um endpoint de gateway para S3 (camadas das imagens do ECR) [assumption] | Atende ECR, Secrets Manager, CloudWatch, STS e a saída do verificador com endereço fixo. Endpoints de interface foram recusados nesta versão: são vários, cobrados por zona, e não dão ao verificador um endereço de saída. A zona única do NAT é um ponto único de falha, coerente com a instância única. |
| Storage strategy | Amazon RDS for PostgreSQL Single-AZ, privado, 20 GB gp3 [assumption], cifrado, cópia automática diária retida por 7 dias | PostgreSQL dá as transações e restrições da aplicação. A instância única é risco aceito; a recuperação segue NFR2.2 e NFR2.3. |
| Environments | Local (PostgreSQL e Kafka em contêineres, HTTPS com certificado de desenvolvimento), homologação e produção [assumption] | Ambientes fora de produção usam só dados fictícios (NFR6.3). Homologação tem a mesma topologia, com cluster MSK próprio; para o teste de carga, usa o mesmo dimensionamento de produção. |
| IaC approach | Terraform, com módulos e variáveis por ambiente e estado separado por ambiente, em S3 cifrado, versionado e com bloqueio pelo arquivo de trava do próprio S3 (`use_lockfile`) | Escolha confirmada. O bucket de estado é um bootstrap separado, com acesso restrito. |
| Resource sizing (valores iniciais) [assumption] | Interfaces: 0,5 vCPU e 1 GB. Negócio: 1 vCPU e 2 GB. Banco: `db.t4g.small`. Todos são variáveis do Terraform | Ponto de partida para escrever o Terraform e rodar os testes; não é capacidade comprovada. O processador do negócio sobe se o Argon2id passar de 150 ms (NFR4.14). |
| Recovery | Teste de restauração antes da primeira produção e a cada 6 meses, pelo roteiro de `reliability-design.md` | NFR2.2 e NFR2.3. |

### Endereço e certificados internos

| Item | Decisão |
|---|---|
| Endereço do negócio | Descoberta de serviço com AWS Cloud Map em DNS privado: `negocio.<ambiente>.interno`, registro A, TTL de 10 s [assumption]. O ECS registra e remove o IP de cada tarefa, que muda a cada reinício. |
| Alternativas recusadas | Balanceador interno (custo fixo de mais um balanceador para uma única tarefa) e ECS Service Connect (acrescenta um proxy em cada tarefa, e o TLS dele depende de uma autoridade privada paga na AWS) [assumption]. |
| Onde o TLS termina | Em cada programa Node.js: negócio na porta 3443 e interfaces na porta 3443. |
| Autoridade e certificados | Autoridade interna própria por ambiente, só para estes dois certificados [assumption]. A chave da autoridade não fica na nuvem em uso corrente nem no estado do Terraform. Chave e certificado de cada programa ficam no Secrets Manager, gravados fora do Terraform. Validade de 13 meses, com troca anual por uma pessoa responsável (ainda sem nome). |
| Confiança | As interfaces recebem o certificado da autoridade e validam cadeia e nome (`negocio.<ambiente>.interno`); a validação nunca é desligada. |
| Balanceador → interfaces | HTTPS. O balanceador cifra o trecho, mas não valida o certificado do alvo; o alvo só aceita conexões do security group do balanceador. |

### Fluxos de rede e controles

| Origem | Destino e porta | Acesso |
|---|---|---|
| Usuário externo | Balanceador, 443 (80 só redireciona) | HTTPS. |
| Balanceador | Interfaces, 3443 | HTTPS, só do security group do balanceador. |
| Interfaces | Negócio, 3443 | HTTPS C1; o security group do negócio admite só interfaces e verificador. |
| Verificador | Balanceador, 443 (pelo endereço público, saindo pelo NAT) | `/saude` das interfaces liberado só para o IP fixo do NAT. |
| Verificador | Negócio, 3443 | `/saude` do negócio, pela rede privada. |
| Negócio | RDS, 5432 | TLS com `verify-full`. |
| Negócio | MSK Serverless, 9098 | TLS e IAM. |
| Tarefas de operação | RDS 5432 e/ou MSK 9098 | Conforme "Rotinas de operação". |
| Tarefas e verificador | Secrets Manager, ECR, CloudWatch, STS | Pelo NAT (S3 pelo endpoint de gateway); sem chaves AWS estáticas. |

### Regras do listener público

| Prioridade | Condição | Ação |
|---|---|---|
| 1 | Caminho `/saude` e origem igual ao IP do NAT | Encaminhar às interfaces |
| 2 | Caminho `/saude` ou `/saude/*` | Resposta fixa 404 |
| Padrão | Demais caminhos | Encaminhar às interfaces |

A verificação de alvo do balanceador chama `/saude/vivo` direto na tarefa e não passa por essas regras. As rotas de saúde da aplicação são exatas (maiúsculas, barra final e codificações diferentes não casam), para não contornar a regra 2; um teste em homologação confere isso. Quem não é o verificador recebe 404 (NFR4.1). Não há rota do balanceador para o negócio. Como várias origens saem pelo mesmo NAT, qualquer tarefa da VPC também passa na regra 1; a resposta só traz estados.

### Saúde, reinício e implantação no ECS

| Item | Interfaces | Negócio |
|---|---|---|
| Health check de contêiner | Script Node.js da imagem chama `https://127.0.0.1:3443/saude/vivo`, validando o certificado pela autoridade interna, com o nome esperado | O mesmo, com o nome do negócio |
| Intervalo, prazo, tentativas, carência [assumption] | 15 s, 5 s, 3, 60 s | 15 s, 5 s, 3, 60 s |
| Verificação adicional | Alvo do balanceador em `/saude/vivo` | Não há balanceador |
| Implantação [assumption] | Mínimo saudável 100%, máximo 200% | Mínimo saudável 100%, máximo 200% |
| Falha na implantação | Circuit breaker do ECS com reversão automática | Circuit breaker do ECS com reversão automática |
| Tempo de parada | `stopTimeout` de 30 s | `stopTimeout` de 30 s |

O ECS substitui a tarefa cujo health check de contêiner falha, também quando o processo está travado (NFR2.8, NFR7.3). O health check não olha banco nem tópico. A tarefa nova sobe antes de a antiga parar; o programa antigo espera até 20 s os pedidos em andamento. O negócio é considerado implantado quando a tarefa nova fica `HEALTHY`, o serviço estabiliza e o `/saude` privado responde 200. Na troca do negócio, o DNS pode apontar por alguns segundos para a tarefa antiga e gerar erros 502, sem repetição automática; por isso a publicação é preferida fora do horário da meta.

### Rotinas de operação

Banco e tópico são privados. Na coluna de rede, "só RDS" ou "só MSK" indica o destino principal; todas as rotinas também têm saída 443 pelo NAT para Secrets Manager, ECR, CloudWatch e, nas rotinas com ECS Exec (carga e redefinição), SSM. Tudo o que precisa deles fora dos dois serviços roda como tarefa ECS avulsa nas sub-redes privadas, com security group e papel IAM próprios. As pessoas que acionam ainda não têm nome; cada acionamento fica no CloudTrail.

| Rotina | Rede (security group próprio) | Papel IAM e credencial | Quem aciona | Quando |
|---|---|---|---|---|
| Preparo do banco: criar os cinco papéis (Migração, Aplicação, Carga externa, Recuperação e Redefinição de senha inicial) | Só RDS | Lê a senha mestra e grava as senhas geradas no Secrets Manager | Operador de infraestrutura | Uma vez, após o primeiro `apply` |
| Tópico: criar, configurar e conferir | Só MSK | Identidade "Infraestrutura" | Operador de infraestrutura | Após o `apply` e a cada mudança do tópico |
| Migrações | Só RDS | Segredo do papel Migração | Operador da publicação | Antes de cada tráfego para versão nova; nunca na partida |
| Carga externa de contas (NFR4.15) | Tarefa temporária de acesso, com ECS Exec; só RDS | A pessoa assume o papel IAM "Carga", que só permite abrir encaminhamento de porta pelo Session Manager até o banco nessa tarefa. No banco, usa o papel Carga externa, com TLS `verify-full` contra o nome do banco | Quem opera a carga externa | Antes do primeiro login, a cada atualização de contas e na restauração. A tarefa é encerrada ao fim |
| Recuperação | RDS e MSK | Identidade "Recuperação" no tópico e papel Recuperação no banco; o `UPDATE` da marca `publicacaoIncerta` leva a condição de status Enviado para Backoffice no próprio comando (NFR8.4) | Pessoa autorizada, só durante a recuperação | Passos 3 e 5 do roteiro de `reliability-design.md` |
| Redefinição de senha inicial | Só RDS | A pessoa assume o papel IAM "Redefinição", que só abre o encaminhamento de porta como na carga; no banco usa o papel Redefinição de senha inicial, com `UPDATE` só em `senhaProtegida` e `senhaTemporaria`, TLS `verify-full` | Pessoa autorizada da equipe de operação (sem nome) | Passo 6 do roteiro de restauração, para quem não conseguir entrar com a senha anterior à cópia. **Registro:** a própria tarefa grava um evento no grupo de logs da rotina com `idUsuario` da conta, instante e a pessoa que assumiu o papel IAM (da sessão), sem login, senha nem hash; o CloudTrail registra só o papel e a sessão. O hash Argon2id vem de um script da imagem da aplicação, com os mesmos parâmetros configurados, que lê a senha nova da entrada da tarefa e nunca a imprime. Teste de produção: redefinir uma conta fictícia em homologação e conferir o evento sem dados pessoais |

A carga entrega as senhas iniciais em Argon2id com os parâmetros configurados; a calibração (NFR3.2) acontece antes da primeira carga.

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| Amazon ECS / AWS Fargate | Os dois programas e as tarefas avulsas | Tarefas em sub-redes privadas, um papel IAM de tarefa por programa e por rotina | Sem auto scaling (NFR1.2). |
| Application Load Balancer | Entrada HTTPS das interfaces | Conforme Ingress e regras do listener | Domínio DNS ainda não fornecido. |
| AWS Cloud Map | Descoberta do negócio | Namespace DNS privado por ambiente | Ver "Endereço e certificados internos". |
| Amazon RDS for PostgreSQL | Banco | Single-AZ, versão principal compatível com `tech-stack-decisions.md`, TLS obrigatório (`rds.force_ssl=1`), armazenamento e cópias cifrados, grupo de parâmetros próprio, proteção contra exclusão, snapshot final na exclusão, cópias automáticas preservadas se a instância for removida, `prevent_destroy`, Performance Insights desligado [assumption] | Papéis Migração, Aplicação, Carga externa, Recuperação e Redefinição de senha inicial com as permissões de `security-design.md`: aplicação sem alterar esquema e com histórico só de leitura e acréscimo; carga externa com `UPDATE` só nas colunas permitidas. |
| Amazon MSK Serverless | Tópico C2 | IAM obrigatório, TLS, porta 9098; `prevent_destroy` no cluster | Ver "Tópico C2". |
| AWS Secrets Manager | Segredos | Senha mestra gerenciada pelo próprio RDS no Secrets Manager. O Terraform cria só os recipientes dos demais segredos; os valores (senhas dos papéis, chaves e certificados) são gravados fora dele | Assim nenhum valor secreto entra no código, no estado ou no plano. Os programas leem na partida; o endereço do banco também vem do segredo. |
| Amazon ECR | Imagens | Um repositório por programa, tags imutáveis, verificação de imagem | Retenção de imagens a definir, preservando as versões de rollback. |
| Amazon CloudWatch Logs | Logs | Grupos por programa, rotina, verificador e banco (`postgresql`), com retenção de 30 dias [assumption] | A retenção inicial evita guarda sem prazo e precisa ser confirmada pelo responsável de privacidade. |
| CloudWatch (métricas e painel) e verificador | Medição | Filtros de métrica, consultas salvas, painel e função Lambda agendada | Ver `monitoring-design.md`. |
| Amazon S3 | Estado do Terraform | Bucket dedicado, sem acesso público, cifrado, versionado, com arquivo de trava, `prevent_destroy` | Sem dados da aplicação. |
| NAT Gateway e endpoint S3 | Saída | Um NAT e um endpoint de gateway | Ver Egress. |

### Parâmetros de log do PostgreSQL

Grupo de parâmetros próprio, aplicado à instância e a toda instância restaurada (NFR4.10):

| Parâmetro | Valor |
|---|---|
| `log_statement` | `none` |
| `log_min_duration_statement` | `-1` |
| `log_error_verbosity` | `terse` |
| `log_min_error_statement` | `panic` |
| `log_min_duration_sample` | `-1` [assumption] |
| `log_transaction_sample_rate` | `0` [assumption] |
| `log_parameter_max_length_on_error` | `0` [assumption] |
| Extensões de auditoria (`pgaudit` e afins) | não carregadas |
| `rds.force_ssl` | `1` |

Só o log `postgresql` vai para o CloudWatch. Antes de produção, o teste de `security-design.md` (CPF, nome, login recusado e senha conhecidos, com CPF repetido e queda do banco) procura esses valores também nos logs do banco.

### Tópico C2

Nome: `cadastro.clientes.publicados`, o nome provisório do contrato, adotado como definitivo [assumption]; cada ambiente tem o próprio cluster. A tarefa "Tópico" cria e configura; a criação automática fica desligada.

| Configuração (NFR8.1, NFR2.5) | Valor exigido | Quem define | Como se comprova |
|---|---|---|---|
| Partições | 3 [assumption], chave `idCliente` | Projeto, na criação | Descrição do tópico |
| Retenção (`retention.ms`) | 14 dias [assumption] | Projeto: é configurável no MSK Serverless, com padrão de 7 dias e sem limite máximo ([configuração do MSK Serverless](https://docs.aws.amazon.com/msk/latest/developerguide/serverless-config.html)) | Configuração do tópico |
| Fator de replicação | 3 | AWS: não é configurável pelo projeto | Descrição do tópico (réplicas por partição) |
| Mínimo de réplicas sincronizadas | 2 | AWS: não é configurável; a página consultada não informa o valor | Consulta da configuração efetiva do tópico |
| Líder não sincronizado | desligado | AWS: não é configurável; a página consultada não informa o valor | Consulta da configuração efetiva |
| Confirmação e idempotência | `acks=all`, produtor idempotente | Programa de negócio | Teste de integração |
| Publicação com um nó fora | continua | AWS gerencia os brokers; o projeto não consegue derrubar um nó | Sem teste próprio possível; depende de evidência documental da AWS |

Pendência que bloqueia produção: se as réplicas sincronizadas, o líder não sincronizado ou a tolerância à perda de um nó não puderem ser comprovados, a escolha do modelo de MSK volta para decisão.

| Identidade IAM | Ações `kafka-cluster:` | Recursos |
|---|---|---|
| Programa de negócio | `Connect`, `WriteDataIdempotently`; `DescribeTopic`, `WriteData` | Cluster; o tópico |
| Recuperação | `Connect`; `DescribeTopic`, `ReadData`; `DescribeGroup`, `AlterGroup` | Cluster; o tópico; o grupo `recuperacao-u1` |
| Infraestrutura | `Connect`; `CreateTopic`, `DescribeTopic`, `DescribeTopicDynamicConfiguration`, `AlterTopicDynamicConfiguration` | Cluster; o tópico |
| Cada área consumidora | `Connect`; `DescribeTopic`, `ReadData`; `DescribeGroup`, `AlterGroup` | Cluster; o tópico; o grupo próprio da área |

### Acesso das áreas consumidoras

O MSK Serverless exige IAM e é alcançado de forma privada (PrivateLink), em até 5 VPCs clientes por cluster ([cotas](https://docs.aws.amazon.com/msk/latest/developerguide/limits.html)). Este desenho não prevê acesso público.

| Onde está o consumidor | Opção | Situação |
|---|---|---|
| Mesma conta AWS | Incluir a VPC dele entre as VPCs clientes do cluster; CIDR sem sobreposição se as redes se ligarem | Dentro das 5 VPCs |
| Outra conta AWS | Hipótese: peering ou Transit Gateway com resolução de DNS, ou conexão privada entre contas, mais permissão IAM entre contas | Não confirmado na documentação consultada |
| Fora da AWS | Hipótese: VPN ou conexão dedicada até a VPC, ou um serviço intermediário; o consumidor ainda precisa autenticar com IAM | Não confirmado; custo e componente novos |

Se as opções não atenderem a uma área, a alternativa é o MSK provisionado, o que reabre a escolha do modelo. Pendência que bloqueia a produção: identificar as áreas, onde rodam e o caminho de rede. Quem deve levar isso é quem conduz o PRD, ainda sem nome. A fatia fina em homologação não depende dessa resposta.

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Programa de negócio em ECS/Fargate | U1 (`u1-fatia-fina`) | U2–U7, que ampliam os mesmos programas (`tech-stack-decisions.md`) | Só interfaces e verificador; IAM de tarefa próprio. |
| Programa de interfaces em ECS/Fargate e balanceador | U1 (`u1-fatia-fina`) | U2–U7 | O balanceador expõe só as interfaces. |
| PostgreSQL em RDS | U1 (`u1-fatia-fina`) | U2–U7 | Só os serviços e as rotinas autorizados; papéis separados. |
| Tópico MSK Serverless C2 | U1 (`u1-fatia-fina`) | Áreas externas ainda não identificadas; U5 estende os pedidos publicados | Escrita só pelo negócio; cada leitor com identidade própria. |
| Logs, segredos, painel e estado Terraform | U1 (`u1-fatia-fina`) | Unidades posteriores e equipe operacional | IAM por função, com o mínimo necessário. |

## Custo

| Item | Referência | Situação |
|---|---|---|
| MSK Serverless, horas de cluster | US$ 0,75 por cluster-hora em US East, cerca de US$ 548 por mês por cluster, mesmo sem tráfego ([preços do MSK](https://aws.amazon.com/msk/pricing/)). Há ainda cobranças por partição, dados e armazenamento | **Não é o preço de São Paulo**, que não foi verificado |
| Homologação e produção ligadas o mês todo | Dois clusters: cerca de US$ 1.100 por mês só de horas de cluster, pela mesma referência | Mesma ressalva |
| MSK provisionado, Fargate, RDS, balanceador, NAT, Secrets Manager, CloudWatch, Lambda, ECR e S3 | Sem valor | Não estimados: calcular em `sa-east-1` na calculadora de preços da AWS |

A escolha do MSK Serverless foi feita sem esse número. Antes do primeiro `apply` de um ambiente publicado, é obrigatório montar a estimativa mensal por ambiente em `sa-east-1`, comparando Serverless e provisionado, e confirmar a escolha com a pessoa. Para o volume previsto (até 50 mensagens por dia), a cobrança fixa tende a ser a parte dominante do custo do tópico [assumption].

## Decisões pendentes antes do primeiro ambiente publicado

- Estimativa de custo em `sa-east-1` e confirmação do modelo de MSK (ver "Custo").
- Domínio DNS e certificado ACM das interfaces.
- Conta AWS dos ambientes e o CIDR da VPC.
- Pessoas que operam infraestrutura, publicação, carga externa, recuperação, troca dos certificados internos e conferência de backups; nenhuma tem nome.

## Pendências que bloqueiam a produção

- U4 entregue (separação entre quem envia e quem aceita, NFR4.6).
- Áreas consumidoras identificadas, caminho de rede definido e contrato C2 combinado.
- Réplicas sincronizadas, líder não sincronizado e tolerância à perda de um nó comprovados para o tópico.
- Análise da LGPD: segue pendente e sem responsável. No MVP não há mascaramento, prazo de guarda dos dados do sistema nem exclusão automática (NFR6.1).

## Rollback e recuperação

- **Aplicação:** voltar à revisão anterior da definição de tarefa e à imagem imutável anterior; conferir os health checks. Jornadas completas só são exercitadas fora de produção.
- **Infraestrutura:** voltar à revisão aprovada do Terraform, revisar novo `terraform plan` e aplicar. Rollback de rotina não destrói banco, cluster, tópico, estado nem dados.
- **Banco:** a restauração cria outra instância, com outro endereço, fora do estado do Terraform. Ela é criada com o mesmo grupo de sub-redes, security group, grupo de parâmetros, cifra e proteções. Depois de validada, é importada no estado no lugar da antiga, com `plan` sem substituições; o endereço no segredo é atualizado e os serviços são reiniciados. A instância antiga fica isolada até a validação. O uso só é liberado depois dos passos de sessões, carga de contas, comparação com o tópico e aviso sobre as senhas de `reliability-design.md`.
- **Publicação:** cada ambiente é publicado manualmente; o congelamento de dezembro e início de janeiro permite só correções urgentes aprovadas.

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho: zonas, CIDR, NAT único, dimensionamento inicial, descoberta de serviço, autoridade interna, parâmetros de implantação e de health check, nome e partições do tópico, retenções e ambientes.
- A página de cotas e de configuração do MSK Serverless não informa os valores de réplicas sincronizadas e de líder não sincronizado.
- O preço em `sa-east-1` não foi verificado.
- O acesso ao tópico por outra conta ou por fora da AWS não foi confirmado.

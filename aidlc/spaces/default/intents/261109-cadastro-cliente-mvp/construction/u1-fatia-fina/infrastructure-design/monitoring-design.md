# Desenho de Monitoramento — u1-fatia-fina

## Contexto e fontes

Este desenho põe em prática `observability-design.md` na AWS escolhida: interfaces públicas por HTTPS, dois serviços ECS/Fargate, PostgreSQL no RDS, MSK Serverless, Terraform e `sa-east-1`. Considera também `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `logical-components.md`, `components.md`, `functional-spec.md` e os contratos de `contract-summary.md`. O plano deste intent não tem etapas de operação; por isso o verificador, a coleta, as métricas e o painel mínimo são definidos aqui.

## Metrics & KPIs

As métricas de aplicação saem dos logs JSON no CloudWatch. "Filtro" é um filtro de métrica do CloudWatch Logs sobre os campos do JSON; "Consulta" é uma consulta salva do Logs Insights, rodada por uma pessoa e usada no painel.

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Disponibilidade no horário de NFR2.1 | Métrica por minuto do verificador, por programa | 99% em 30 dias [assumption]; atenção com 1 hora acumulada | NFR2.1 |
| Quantidade e taxa de erro por operação | Filtro no evento de fim de pedido, com dimensões `programa` e `operacao` | Ver erros inesperados | NFR7.4 |
| Percentil 95 por operação | Filtro que publica `duracaoMs`, com as mesmas dimensões; estatística p95 | Ver as linhas abaixo | NFR7.4 |
| Enviar cadastro (`POST /processos`), abrir a fila (`GET /processos`) e abrir a análise (`GET /processos/:idProcesso`) | p95 nas interfaces | 95% em até 2 s | NFR3.1 |
| Consultar CPF (duas chamadas, uma ação) | Consulta: para cada `idConsulta`, do início da primeira chamada ao fim da última nas interfaces (só a única, sem a segunda); percentil 95 sobre essas durações | 95% em até 2 s | NFR3.1 |
| Entrada (`POST /sessoes`) | p95 nas interfaces | 95% em até 2 s | NFR3.2 |
| Aceite (`POST /processos/:idProcesso/decisoes`) | p95 nas interfaces | 95% em até 3 s com o tópico normal | NFR3.3 |
| Erros inesperados | Filtro: respostas 5xx, exceto `PUBLICACAO_FALHOU`, sobre o total; inclui `SERVICO_OCUPADO` | Menos de 1% no dia; atenção em 0,5% [assumption] | Falhas não esperadas |
| Excedentes do limitador de senha | Filtro em `seguranca.limiteDeSenha` e `SERVICO_OCUPADO`, mostrado em separado | Sem limiar | Capacidade de entrada |
| Publicações tentadas e não confirmadas | Filtros em `publicacao.tentada` e `publicacao.naoConfirmada` | Toda não confirmação é registrada com `idProcesso`, instante e `motivoTecnico` | NFR7.2 |
| Aceites publicados sem gravação final | Filtro em `aceite.publicadoSemGravacao` (nível alto, sem dados pessoais; também entra em erros inesperados) | Todo evento é registrado com `idProcesso` e instante | NFR7.6, NFR8.5 |
| Aceites recusados por simultaneidade | Filtro em `aceite.recusado` com `PROCESSO_JA_DECIDIDO` ou `CONFLITO_DE_VERSAO` | Sem limiar | NFR7.6 |
| Leitura da sessão atual (`GET /sessoes/atual`) e fila com remetente | p95 nas interfaces | Leitura da sessão: 95% em até 1 s; fila: 95% em até 2 s | NFR3.5 |
| Entradas, recusas, bloqueios e acessos negados | Filtros em `seguranca.entrada`, `seguranca.recusa`, `seguranca.bloqueio` e `seguranca.acessoNegado` | Sem limiar até haver linha de base | NFR7.4, NFR7.5 |
| Usuários distintos ativos por dia | Consulta: contagem distinta de `idUsuario` nos fins de pedido | Rever NFR1 e NFR3 acima de 20 | NFR1.3 |
| Envios por dia | Filtro no fim de pedido de envio com sucesso | Rever NFR1 e NFR3 acima de 50 | NFR1.3 |
| Tamanho da fila | Filtro que publica `contagem` do evento `fila.tamanho` | Atenção acima de 200 pendentes | Gatilho de paginação |
| Base de cadastros | Soma dos envios com sucesso desde a primeira publicação, mais a base inicial; conferida todo mês por uma pessoa [assumption] | Repetir o teste de carga acima de 1.000 | NFR1.3 |
| Plataforma | Métricas nativas de ECS, balanceador, RDS e MSK; eventos do ECS de tarefa parada ou não saudável | Linha de base a definir | Esgotamento e reinícios |
| Cópias do banco | Eventos de backup e estado das cópias do RDS | Uma a cada 24 horas, retida por 7 dias; conferida a cada dia útil | NFR2.2 |

## Alerts

Na U1 **ninguém é avisado automaticamente** (`observability-design.md`). As condições abaixo aparecem no painel e são conferidas por pessoas a cada dia útil. O e-mail de falha de publicação é da U2 e o sinal de alerta, da U7.

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Programa ou banco indisponível | Minuto indisponível no horário da meta | Alta | Painel; responsável operacional sem nome |
| Disponibilidade em risco | Mais de 1 hora acumulada em 30 dias | Alta | Painel; responsável operacional sem nome |
| Erros inesperados | Acima de 0,5% no dia [assumption] | Média | Painel; responsável técnico sem nome |
| Ações lentas | Menos de 97% das ações em até 2 s no dia [assumption] | Média | Painel; responsável técnico sem nome |
| Publicação não confirmada | Evento `publicacao.naoConfirmada` | Alta | O Backoffice vê o erro na tela; painel |
| Aceite publicado sem gravação final | Evento `aceite.publicadoSemGravacao` | Alta | O Backoffice vê a orientação de aceitar de novo; painel; responsável técnico sem nome |
| Backup ausente ou com falha | Sem cópia concluída em 24 horas | Alta | Conferência da equipe técnica a cada dia útil |
| Acesso suspeito | Aumento de recusas, bloqueios ou acessos negados | Média | Painel; responsável de segurança sem nome |
| Verificador sem medida | Minutos esperados sem registro | Média | Painel |

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Minutos disponíveis ÷ minutos medidos no horário de NFR2.1, por programa, com o negócio exigindo o banco | 99% [assumption] | 30 dias, segunda a sexta [assumption], 8h–19h de Brasília |
| Ações de NFR3.1 em até 2 s, nas interfaces | 95% | 30 dias em uso real; a meta completa, com o desenho da tela, é comprovada no teste de carga |
| Entrada em até 2 s | 95% | Teste de carga de NFR3.4 |
| Aceite em até 3 s com o tópico normal | 95% [assumption] | Teste de carga de NFR3.4 |
| Erros inesperados por pedido | Menos de 1% [assumption] | Dia |
| Recuperação do banco | Até as 19h do dia útil seguinte [assumption] | Por incidente |
| Cópia restaurável | Uma por dia, 7 dias; restauração testada antes da primeira produção e a cada 6 meses | Diária e semestral |

Uma parada só sai do cálculo de disponibilidade quando há restauração de cópia, do instante da falha ao da liberação, os dois registrados por uma pessoa. Qualquer outra queda do banco entra no cálculo.

## Logs & Tracing

| Origem | Coleta | Conteúdo permitido |
|---|---|---|
| Os dois programas | Saída padrão → CloudWatch Logs pelo driver `awslogs`, em modo não bloqueante, para a escrita de log não travar a resposta | JSON de uma linha, só com a lista fechada de campos de `observability-design.md` (NFR7.1) |
| Tarefas de operação | CloudWatch Logs, grupo por rotina | Etapa, resultado e identificadores permitidos; a carga não registra o conteúdo das contas |
| Verificador | CloudWatch Logs | Minuto, programa, estados e código HTTP |
| PostgreSQL | Log `postgresql` exportado | Conforme o grupo de parâmetros de `infrastructure-specification.md` |
| Alterações na AWS | CloudTrail | Função IAM, ação e recurso, inclusive acionamento de rotinas e sessões de acesso |

- Retenção inicial dos grupos: 30 dias [assumption], a confirmar com o responsável de privacidade.
- `idPedido` liga as chamadas das interfaces e do negócio; `idConsulta` une as duas chamadas da consulta de CPF. Não há rastreamento distribuído.
- Nunca se registram corpo, cabeçalhos, cookies, senha, login digitado, CPF, endereço completo, SQL com valores ou mensagem original de erro (NFR4.10).
- O balanceador não grava log de acesso.

### Painel mínimo

Um painel do CloudWatch por ambiente publicado, definido no Terraform:

| Quadro | Conteúdo |
|---|---|
| Disponibilidade | Minutos disponíveis, indisponíveis e sem medida por programa; acumulado de 30 dias |
| Tempo por ação | p95 de enviar, fila, análise, entrada, aceite e leitura da sessão atual; consulta salva da consulta de CPF |
| Erros | Taxa de erros inesperados, `SERVICO_OCUPADO` em separado |
| Publicação | Tentadas e não confirmadas; aceites publicados sem gravação final; aceites recusados por simultaneidade |
| Segurança | Entradas, recusas, bloqueios, acessos negados e excedentes do limitador |
| Volume | Usuários distintos e envios por dia; tamanho da fila |

## Health checks and probes

| Rota | Quem chama | Efeito |
|---|---|---|
| `/saude/vivo` dos dois programas | Health check de contêiner do ECS | Reinicia a tarefa; não olha dependências |
| `/saude/vivo` das interfaces | Alvo do balanceador | Tira o alvo não saudável |
| `/saude` das interfaces | Verificador, pelo endereço público | 503 se não alcança o negócio |
| `/saude` do negócio | Verificador, pela rede privada | Informa banco e tópico; 503 só com banco em falha |

**Verificador** [assumption]: função AWS Lambda nas sub-redes privadas, acionada pelo EventBridge Scheduler a cada minuto, de segunda a sexta, das 8h às 19h no fuso `America/Sao_Paulo`.

- Chama as interfaces pelo mesmo endereço, balanceador e certificado dos usuários, saindo pelo NAT; o listener libera `/saude` só para esse IP.
- Chama o negócio por `negocio.<ambiente>.interno:3443`, validando o certificado; o security group admite o verificador.
- Prazo de 10 s por chamada, sem repetição.
- Publica por minuto, para cada programa, 1 (resposta 200 dentro do prazo) ou 0. Para o negócio, 200 significa banco alcançável; tópico em falha não conta como indisponível (NFR2.6), mas é publicado em métrica separada.
- Minuto sem registro é "sem medida", mostrado à parte e analisado por uma pessoa antes de fechar o cálculo.

Limites da medida: uma queda só na rede de um grupo de usuários não é percebida; o verificador usa a mesma região e o mesmo NAT da carga, então uma falha do NAT aparece como indisponibilidade das interfaces mesmo que os usuários ainda entrem.

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho, inclusive o tipo de verificador, os dias medidos e a retenção dos logs.
- Responsáveis operacional, técnico e de segurança ainda não têm nome.
- A retenção de logs e o acesso operacional a eles precisam ser confirmados antes de produção.

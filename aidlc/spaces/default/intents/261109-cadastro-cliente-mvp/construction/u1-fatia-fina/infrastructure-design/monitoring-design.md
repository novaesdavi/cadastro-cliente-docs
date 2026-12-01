# Desenho de Monitoramento — u1-fatia-fina

## Contexto e fontes

Este desenho operacionaliza `observability-design.md` na AWS escolhida: interfaces públicas por HTTPS, dois serviços ECS/Fargate, PostgreSQL no RDS, MSK Serverless, Terraform e região `sa-east-1`. Ele também considera o desenho de desempenho em `performance-design.md`, os controles de `security-design.md`, os limites de escala de `scalability-design.md`, os procedimentos de recuperação de `reliability-design.md`, os domínios de falha de `logical-components.md` e os blocos de `components.md`. Métricas de infraestrutura complementam, mas não substituem, as métricas de negócio.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Disponibilidade no horário comercial, 8h–19h BRT, por janela móvel de 30 dias | Verificador externo chamando `/saude` dos dois programas pelo caminho aprovado; registro de cada verificação | SLO: 99% [assumption]; aviso após 1 hora acumulada de indisponibilidade [assumption] | NFR2.1. O período de recuperação do banco é medido separadamente; indisponibilidade do tópico não derruba a saúde do negócio. |
| Disponibilidade do banco vista pelo negócio | Verificação `/saude` do programa de negócio e métricas do RDS | Qualquer falha de conexão ou estado indisponível gera evento operacional; o cálculo do SLO segue NFR2.1 | Distingue falha do PostgreSQL de falha do tópico (NFR7.3). |
| Disponibilidade do tópico vista pelo negócio | Estado de dependência da rota `/saude` e métricas MSK | Falha do tópico gera métrica/evento de publicação; não marca o negócio indisponível | Em falha do tópico, o restante do sistema continua atendendo (NFR2.6). |
| Percentil 95 das ações de consulta de CPF, salvar e abrir status | Logs JSON de interfaces com duração e `idPedido`; consulta de CPF é agregada por `idConsulta` | 95% em até 2 s no teste de carga do volume NFR1; aviso operacional se abaixo de 97% em um dia [assumption] | NFR3.1 e NFR7.4. No ambiente real, o tempo é medido no servidor; a aceitação completa é comprovada pelo teste de carga. |
| Taxa e quantidade de erros por operação | Logs JSON dos dois programas | Aviso acima de 0,5% em um dia; meta abaixo de 1% [assumption] | Detecta falhas inesperadas sem misturar `PUBLICACAO_FALHOU`, medido separadamente. |
| Publicações tentadas e não confirmadas | Eventos estruturados `publicacao.tentada` e `publicacao.naoConfirmada`; métricas da aplicação e MSK | Cada não confirmação é registrada; ação operacional conforme responsável a definir | Requisito de registro NFR7.2. O e-mail automático é da U2; não criar alerta por e-mail na U1. |
| Eventos de autenticação e autorização | Eventos de segurança estruturados da aplicação | Monitorar entrada, recusa, bloqueio e acesso negado; limiares para alarmes serão definidos pelo responsável de segurança | NFR7.5. Login digitado, senha, cookie e CPF não são registrados. |
| Usuários distintos ativos e cadastros por dia | Métricas derivadas dos eventos de fim de pedido | Rever capacidade ao exceder 20 usuários ou 50 cadastros/dia | Gatilhos de revisão de NFR1.3. |
| Saúde de tarefas, ALB e RDS | Métricas nativas ECS, ALB, RDS e CloudWatch | Tarefa sem health check, alvos não saudáveis, conexões/saturação do banco; valores de aviso definidos após baseline | Identifica indisponibilidade da plataforma e esgotamento de recursos. |
| Resultado das cópias do banco | Eventos de backup e status do RDS | Uma cópia concluída a cada 24 horas, retida por 7 dias; revisão pela equipe técnica em cada dia útil até existir aviso automático | NFR2.2. |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Indisponibilidade de programa ou banco | Verificação de saúde falha durante o horário comercial | Alta | Responsável operacional ainda não nomeado; configurar somente após definir canal e plantão. |
| Degradação de disponibilidade | Mais de 1 hora acumulada indisponível na janela de 30 dias | Alta | Responsável operacional a definir. |
| Erros inesperados | Taxa diária acima de 0,5% [assumption] | Média | Responsável técnico a definir. |
| Tópico não confirma publicação | Evento `publicacao.naoConfirmada` | Alta para triagem do Backoffice; sem notificação automática nesta unidade | Backoffice vê o erro; e-mail é entregue pela U2 e sinal para alerta pela U7. |
| Backup não concluído | Cópia diária ausente ou falha | Alta | Equipe técnica faz conferência em cada dia útil; destinatário automático ainda não foi definido. |
| Credenciais ou acesso suspeitos | Aumento de recusas, bloqueios ou acessos negados | Média | Responsável de segurança a definir; não inferir limiar sem baseline. |

Os limiares e destinos que dependem de pessoas ou canais não nomeados ficam deliberadamente sem integração de notificação nesta unidade. A criação do painel e do roteamento final fica para Observability Setup.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Disponibilidade de interfaces e negócio no horário comercial, com banco alcançável; recuperação de banco contabilizada separadamente | 99% [assumption] | 30 dias, segunda a sexta, 8h–19h BRT |
| Ações NFR3.1 concluídas em até 2 segundos | 95% | Teste de carga no volume de até 20 usuários e 50 cadastros/dia; em operação, tendência diária e por janela de 30 dias |
| Erros inesperados por pedido | Menos de 1% [assumption] | Dia, agregado e por operação |
| Recuperação de banco | Retorno até 19h do dia útil seguinte à falha [assumption] | Por incidente; medição separada da disponibilidade |
| Backup restaurável | Uma cópia por dia, retenção de 7 dias; restauração testada antes da primeira publicação em produção e a cada 6 meses | Diário para execução; semestral para ensaio de restauração |

## Logs & Tracing

- Aplicações emitem JSON de uma linha para CloudWatch Logs. Campos permitidos seguem a lista fechada de `observability-design.md`; erros incluem apenas tipo/código e motivo técnico seguro.
- `idPedido` correlaciona as chamadas de interfaces e negócio. `idConsulta` agrega as duas chamadas da consulta de CPF. O rastreamento distribuído completo não é necessário para os dois programas.
- Nunca registrar corpo, cabeçalhos sensíveis, cookies, senha, CPF, endereço completo, SQL com valores ou mensagem original de erro que possa conter dados pessoais (NFR4.10).
- O prazo de retenção dos logs precisa ser definido pelo responsável de privacidade/operação. A ausência atual de política de retenção para dados do sistema não deve ser interpretada como autorização para manter logs indefinidamente.
- Logs de CloudTrail e eventos de alteração da infraestrutura devem permitir identificar a função IAM, a ação e o recurso, sem copiar segredos para o registro.

## Health checks and probes

- ALB chama `/saude/vivo` do servidor de interfaces. O processo responde sem verificar dependências, evitando reinício em cascata quando banco ou tópico ficam indisponíveis.
- A verificação privada do negócio consulta `/saude` para distinguir PostgreSQL e MSK; MSK indisponível não torna a verificação de vida do processo negativa.
- Um verificador externo chama as rotas `/saude` dos dois programas uma vez por minuto entre 8h e 19h BRT, pelo caminho definido em `observability-design.md`. O acesso de saúde pelo ALB deve ser restrito ao verificador aprovado e não pode expor detalhes, versões, endpoints internos ou mensagens de erro.
- O destinatário e a identidade/origem permitida ao verificador precisam ser decididos em Observability Setup antes de ativar alarmes externos.

## Assumptions & Open Questions

- [assumption] Os limiares de 99%, 0,5%, 1 hora acumulada e 97% ao dia são os definidos nos requisitos/desenhos e permanecem marcados como premissas onde os documentos assim os classificam.
- A equipe técnica, responsável operacional e responsáveis por segurança ainda não têm nomes ou destinos de alerta.
- A retenção de logs e a política de acesso operacional precisam ser definidas antes do ambiente de produção.
- O painel, o agendamento definitivo do verificador e a integração de notificação pertencem às etapas de operação.

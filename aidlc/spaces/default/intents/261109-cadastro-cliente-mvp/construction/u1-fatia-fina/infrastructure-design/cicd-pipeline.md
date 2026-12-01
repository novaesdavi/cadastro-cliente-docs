# Pipeline de Entrega — u1-fatia-fina

## Fontes e limites

O processo segue `team.md`: testes, tipos, formatador e linter executam em CI antes do merge; publicações de ambiente são manuais; produção exige aprovação de quem conduz o PRD, ainda sem nome; durante o congelamento de dezembro e início de janeiro só correções urgentes podem ser publicadas com aprovação. A unidade escolheu Terraform, ECS/Fargate, RDS PostgreSQL e MSK Serverless em `sa-east-1`. Os gates e a recuperação também respeitam `performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md`, `logical-components.md`, `functional-spec.md`, `components.md` e `contract-summary.md`.

Esta etapa define o fluxo e seus controles, não escolhe o provedor de CI nem implementa arquivos de pipeline. O provedor, a plataforma de repositório e os papéis IAM de CI serão definidos em CI Pipeline. A CI verifica e prepara artefatos, mas não publica automaticamente em nenhum ambiente.

## Fluxo de integração contínua

1. Validar formatação (`Prettier`), lint (`ESLint`) e tipos estritos TypeScript.
2. Executar testes unitários e de integração; manter cobertura de linhas igual ou superior a 80% (NFR9.1).
3. Executar auditoria de dependências e verificação de segredos; a CI falha em vulnerabilidades críticas (NFR4.12).
4. Construir as imagens separadas de interfaces e negócio, aplicar tags imutáveis de versão/commit e publicar no ECR apenas após os testes.
5. Validar Terraform (`fmt`, `validate`) e gerar um plano para revisão. Não executar `apply` automaticamente.
6. Bloquear o merge quando verificações, cobertura ou auditoria obrigatórias falharem.

## Publicação manual por ambiente

| Stage | Ação | Gate |
|---|---|---|
| Selecionar versão | Escolher imagens imutáveis aprovadas e revisão Terraform | Operador confirma commit e ambiente alvo |
| Planejar infraestrutura | Executar `terraform plan` no workspace/estado do ambiente e revisar alterações destrutivas ou de rede | Aprovação manual antes de `apply` |
| Aplicar infraestrutura | Operador autorizado executa `terraform apply` para o ambiente selecionado | Não executar em paralelo no mesmo estado; registrar quem aprovou e aplicou |
| Publicar aplicação | Atualizar as definições ECS para as imagens aprovadas; o ALB só encaminha para tarefas saudáveis | Operador confere health checks e fumaça funcional |
| Verificação | Exercitar login, consulta, cadastro, fila e aceite/publicação conforme ambiente e unidade disponível | Interromper promoção se houver erro, health check falhar ou métricas piorarem |
| Produção | Publicar somente após aprovação manual de quem conduz o PRD e confirmação de prontidão operacional | A pessoa aprovadora ainda não foi nomeada; sem ela, produção permanece bloqueada |

Homologação e produção são acionadas manualmente por decisão da equipe; não há promoção automática após merge. Cada ambiente deve ter estado Terraform, variáveis, IAM e segredos isolados. Dados pessoais de produção não são copiados para ambientes não produtivos.

## Implantação, estratégia e segredos

- ECS executa revisão imutável da tarefa e a troca é controlada pelo health check do ALB. Com uma tarefa por serviço, a estratégia inicial é substituir a tarefa e manter a versão anterior disponível para rollback; não há blue/green nem canary automatizado.
- A publicação manual pode ocorrer fora do horário comercial; respeitar o congelamento de mudanças do fim do ano e sua exceção para correção urgente aprovada.
- Os segredos são obtidos em runtime do Secrets Manager pelas funções das tarefas. CI usa federação/assunção de papel IAM temporário; nenhuma chave AWS permanente, senha, token ou valor secreto é incorporado ao código, imagem, log, variável versionada ou estado/plano Terraform.
- Migrações PostgreSQL são executadas como etapa explicitamente revisada antes de direcionar tráfego à versão nova. Mudanças devem manter compatibilidade com a versão anterior durante a janela de rollback; migração destrutiva exige plano de recuperação aprovado.
- A alteração do tópico e do esquema C2 é coordenada com os consumidores externos. Terraform não remove tópicos nem dados persistentes em rollback de aplicação.

## Rollback

1. Interromper a promoção manual e manter o tráfego na última revisão saudável, se disponível.
2. Restaurar a definição ECS e as imagens imutáveis anteriores; verificar `/saude/vivo`, `/saude` e as jornadas de fumaça.
3. Se a mudança Terraform causou a falha, reverter à revisão de configuração aprovada anterior, gerar e revisar novo `terraform plan`, então aplicar manualmente.
4. Não remover nem recriar RDS, tópicos, estado Terraform ou dados persistentes como rollback rotineiro. Se houve alteração de dados incompatível ou perda do banco, seguir a restauração e reconciliação de `reliability-design.md`; validar os registros e a saúde antes de liberar o uso.
5. Registrar versão anterior/nova, ambiente, aprovador, operador, resultado da verificação e ação tomada; executar revisão posterior quando houver impacto.

## Assumptions & Open Questions

- Provedor de CI, plataforma de repositório, ambientes AWS existentes e padrão de aprovação automatizada ainda não foram definidos.
- O responsável que conduz o PRD e aprova produção continua sem nome; sua aprovação é condição para publicar em produção.
- O período exato do congelamento de mudanças segue a decisão registrada em `team.md` (dezembro e início de janeiro); confirmar calendário anual com quem aprova.
- Definir o plano de compatibilidade e rollback das migrações na etapa de CI Pipeline.

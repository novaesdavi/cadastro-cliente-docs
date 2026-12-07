# ECS/Fargate: dois serviços (uma tarefa cada, sem auto scaling), descoberta do negócio por Cloud Map
# e rotinas de operação como definições de tarefa avulsas, cada uma com papel IAM e rede próprios.
resource "aws_ecs_cluster" "principal" {
  name = local.nome
  setting {
    name  = "containerInsights"
    value = "disabled"
  }
}

# --- Descoberta do negócio: negocio.<ambiente>.interno, registro A, TTL de 10 s ---
resource "aws_service_discovery_private_dns_namespace" "interno" {
  name = local.dominio_interno
  vpc  = aws_vpc.principal.id
}

resource "aws_service_discovery_service" "negocio" {
  name = "negocio"
  dns_config {
    namespace_id   = aws_service_discovery_private_dns_namespace.interno.id
    routing_policy = "MULTIVALUE"
    dns_records {
      ttl  = 10
      type = "A"
    }
  }
  health_check_custom_config {
    failure_threshold = 1
  }
}

locals {
  segredo = { for k, v in aws_secretsmanager_secret.s : k => v.arn }
  mestre  = aws_db_instance.banco.master_user_secret[0].secret_arn

  ambiente_comum = {
    AMBIENTE = var.ambiente
    HOST     = "0.0.0.0"
    PORTA    = "3443"
  }
  ambiente_do_banco = {
    BANCO_NOME    = "cadastro"
    BANCO_PORTA   = "5432"
    BANCO_TLS     = "verify-full"
    AWS_REGION    = var.regiao
    TOPICO_NOME   = var.topico_nome
    TOPICO_BROKERS      = var.topico_brokers
    TOPICO_AUTENTICACAO = "iam"
  }
  segredos_do_banco = {
    BANCO_HOST = local.segredo["banco-endereco"]
    BANCO_CA   = local.segredo["banco-ca"]
  }

  kafka_infra = [{
    acoes    = ["kafka-cluster:Connect"]
    recursos = [local.arn_do_cluster]
    }, {
    acoes = [
      "kafka-cluster:CreateTopic", "kafka-cluster:DescribeTopic",
      "kafka-cluster:DescribeTopicDynamicConfiguration", "kafka-cluster:AlterTopicDynamicConfiguration",
    ]
    recursos = [local.arn_do_topico]
  }]
  kafka_negocio = [{
    acoes    = ["kafka-cluster:Connect", "kafka-cluster:WriteDataIdempotently"]
    recursos = [local.arn_do_cluster]
    }, {
    acoes    = ["kafka-cluster:DescribeTopic", "kafka-cluster:WriteData"]
    recursos = [local.arn_do_topico]
  }]
  kafka_recuperacao = [{
    acoes    = ["kafka-cluster:Connect"]
    recursos = [local.arn_do_cluster]
    }, {
    acoes    = ["kafka-cluster:DescribeTopic", "kafka-cluster:ReadData"]
    recursos = [local.arn_do_topico]
    }, {
    acoes    = ["kafka-cluster:DescribeGroup", "kafka-cluster:AlterGroup"]
    recursos = [local.arn_do_grupo]
  }]
  acesso_temporario = [{
    # ECS Exec da tarefa de acesso (encaminhamento de porta pelo Session Manager).
    acoes    = ["ssmmessages:CreateControlChannel", "ssmmessages:CreateDataChannel", "ssmmessages:OpenControlChannel", "ssmmessages:OpenDataChannel"]
    recursos = ["*"]
  }]

  # Cada carga: imagem, tamanho, ambiente, segredos (variável => ARN), permissões da tarefa e rede.
  cargas = {
    negocio = {
      imagem   = var.imagem_negocio
      cpu      = var.cpu_negocio
      memoria  = var.memoria_negocio
      grupo    = "negocio"
      servico  = true
      ambiente = merge(local.ambiente_comum, local.ambiente_do_banco, { BANCO_USUARIO = "cadastro_aplicacao" })
      segredos = merge(local.segredos_do_banco, {
        BANCO_SENHA     = local.segredo["banco-aplicacao"]
        TLS_CERTIFICADO = local.segredo["tls-negocio-cert"]
        TLS_CHAVE       = local.segredo["tls-negocio-chave"]
      })
      politica = local.kafka_negocio
    }
    interfaces = {
      imagem  = var.imagem_interfaces
      cpu     = var.cpu_interfaces
      memoria = var.memoria_interfaces
      grupo   = "interfaces"
      servico = true
      ambiente = merge(local.ambiente_comum, {
        ORIGEM_PUBLICA  = var.origem_publica
        NEGOCIO_URL     = "https://negocio.${local.dominio_interno}:3443"
        NEGOCIO_NOME_TLS = "negocio.${local.dominio_interno}"
      })
      segredos = {
        TLS_CERTIFICADO = local.segredo["tls-interfaces-cert"]
        TLS_CHAVE       = local.segredo["tls-interfaces-chave"]
        NEGOCIO_CA      = local.segredo["tls-ca"]
      }
      politica = []
    }
    preparar_banco = {
      imagem   = var.imagem_operacao
      cpu      = 256
      memoria  = 512
      grupo    = "operacao"
      comando  = ["preparar-banco"]
      rede     = "op_banco"
      ambiente = { AMBIENTE = var.ambiente, AWS_REGION = var.regiao, BANCO_NOME = "cadastro", SEGREDOS_PREFIXO = local.prefixo }
      segredos = merge(local.segredos_do_banco, {
        BANCO_ADMIN_USUARIO = "${local.mestre}:username::"
        BANCO_ADMIN_SENHA   = "${local.mestre}:password::"
      })
      politica = [{
        acoes    = ["secretsmanager:PutSecretValue"]
        recursos = [for n in ["migracao", "aplicacao", "carga", "recuperacao", "redefinicao"] : local.segredo["banco-${n}"]]
      }]
    }
    migrar = {
      imagem   = var.imagem_operacao
      cpu      = 256
      memoria  = 512
      grupo    = "operacao"
      comando  = ["migrar"]
      rede     = "op_banco"
      ambiente = merge(local.ambiente_comum, local.ambiente_do_banco, { BANCO_USUARIO = "cadastro_migracao" })
      segredos = merge(local.segredos_do_banco, { BANCO_SENHA = local.segredo["banco-migracao"] })
      politica = []
    }
    topico = {
      imagem   = var.imagem_operacao
      cpu      = 256
      memoria  = 512
      grupo    = "operacao"
      comando  = ["criar-topico"]
      rede     = "op_topico"
      ambiente = merge(local.ambiente_comum, local.ambiente_do_banco, {
        TOPICO_PARTICOES = tostring(var.topico_partidas), TOPICO_RETENCAO_MS = tostring(var.topico_retencao_ms), TOPICO_REPLICACAO = "3"
      })
      segredos = {}
      politica = local.kafka_infra
    }
    recuperacao = {
      imagem   = var.imagem_operacao
      cpu      = 256
      memoria  = 512
      grupo    = "operacao"
      comando  = ["recuperar"]
      rede     = "op_recuperacao"
      ambiente = merge(local.ambiente_comum, local.ambiente_do_banco, { BANCO_USUARIO = "cadastro_recuperacao" })
      segredos = merge(local.segredos_do_banco, { BANCO_SENHA = local.segredo["banco-recuperacao"] })
      politica = local.kafka_recuperacao
    }
    # Tarefas temporárias de acesso para a carga de contas e a redefinição de senha inicial:
    # ficam paradas esperando o ECS Exec e são encerradas ao fim. Papéis IAM das pessoas: pendentes
    # (as pessoas ainda não têm nome).
    acesso_carga = {
      imagem     = var.imagem_operacao
      cpu        = 256
      memoria    = 512
      grupo      = "operacao"
      entrypoint = ["sleep", "infinity"]
      rede       = "op_banco"
      ambiente   = { AMBIENTE = var.ambiente }
      segredos   = {}
      politica   = local.acesso_temporario
    }
    acesso_redefinicao = {
      imagem     = var.imagem_operacao
      cpu        = 256
      memoria    = 512
      grupo      = "operacao"
      entrypoint = ["sleep", "infinity"]
      rede       = "op_banco"
      ambiente   = { AMBIENTE = var.ambiente }
      segredos   = {}
      politica   = local.acesso_temporario
    }
  }
}

data "aws_iam_policy_document" "tarefas_confiam" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# Papel de execução (lê só os segredos da própria carga) e papel da tarefa (permissões do programa).
resource "aws_iam_role" "execucao" {
  for_each           = local.cargas
  name               = "${local.nome}-${replace(each.key, "_", "-")}-execucao"
  assume_role_policy = data.aws_iam_policy_document.tarefas_confiam.json
}

resource "aws_iam_role_policy_attachment" "execucao" {
  for_each   = local.cargas
  role       = aws_iam_role.execucao[each.key].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "execucao_segredos" {
  for_each = { for k, v in local.cargas : k => v if length(v.segredos) > 0 }
  name     = "segredos"
  role     = aws_iam_role.execucao[each.key].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      # O ARN do segredo são os 7 primeiros trechos; o que vem depois é a chave do JSON.
      Resource = distinct([for v in values(each.value.segredos) : join(":", slice(split(":", v), 0, 7))])
    }]
  })
}

resource "aws_iam_role" "tarefa" {
  for_each           = local.cargas
  name               = "${local.nome}-${replace(each.key, "_", "-")}-tarefa"
  assume_role_policy = data.aws_iam_policy_document.tarefas_confiam.json
}

resource "aws_iam_role_policy" "tarefa" {
  for_each = { for k, v in local.cargas : k => v if length(v.politica) > 0 }
  name     = "permissoes"
  role     = aws_iam_role.tarefa[each.key].id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [for s in each.value.politica : {
      Effect   = "Allow"
      Action   = s.acoes
      Resource = s.recursos
    }]
  })
}

resource "aws_ecs_task_definition" "c" {
  for_each                 = local.cargas
  family                   = "${local.nome}-${replace(each.key, "_", "-")}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = each.value.cpu
  memory                   = each.value.memoria
  execution_role_arn       = aws_iam_role.execucao[each.key].arn
  task_role_arn            = aws_iam_role.tarefa[each.key].arn

  runtime_platform {
    cpu_architecture        = "X86_64"
    operating_system_family = "LINUX"
  }

  container_definitions = jsonencode([merge(
    {
      name      = each.key
      image     = "${data.aws_caller_identity.atual.account_id}.dkr.ecr.${var.regiao}.amazonaws.com/${each.value.imagem}"
      essential = true
      stopTimeout = 30
      environment = [for k, v in each.value.ambiente : { name = k, value = v }]
      secrets     = [for k, v in each.value.segredos : { name = k, valueFrom = v }]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.g[each.value.grupo].name
          awslogs-region        = var.regiao
          awslogs-stream-prefix = each.key
          mode                  = "non-blocking" # a escrita de log não trava a resposta
          max-buffer-size       = "25m"
        }
      }
    },
    try(each.value.servico, false) ? {
      portMappings = [{ containerPort = 3443, protocol = "tcp" }]
      healthCheck = {
        command     = ["CMD", "node", each.key == "negocio" ? "apps/negocio/src/operacao/verificar-saude.ts" : "apps/interfaces/src/servidor/verificar-saude.ts"]
        interval    = 15
        timeout     = 5
        retries     = 3
        startPeriod = 60
      }
    } : {},
    try(each.value.comando, null) != null ? { command = each.value.comando } : {},
    try(each.value.entrypoint, null) != null ? { entryPoint = each.value.entrypoint } : {},
  )])
}

# --- Serviços: mínimo saudável 100%, máximo 200%, circuit breaker com reversão ---
resource "aws_ecs_service" "negocio" {
  name                               = "negocio"
  cluster                            = aws_ecs_cluster.principal.id
  task_definition                    = aws_ecs_task_definition.c["negocio"].arn
  desired_count                      = var.tarefas_do_negocio
  launch_type                        = "FARGATE"
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = aws_subnet.privada[*].id
    security_groups  = [local.sg["negocio"]]
    assign_public_ip = false
  }
  service_registries {
    registry_arn = aws_service_discovery_service.negocio.arn
  }
}

resource "aws_ecs_service" "interfaces" {
  name                               = "interfaces"
  cluster                            = aws_ecs_cluster.principal.id
  task_definition                    = aws_ecs_task_definition.c["interfaces"].arn
  desired_count                      = var.tarefas_das_interfaces
  launch_type                        = "FARGATE"
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200
  health_check_grace_period_seconds  = 60

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = aws_subnet.privada[*].id
    security_groups  = [local.sg["interfaces"]]
    assign_public_ip = false
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.interfaces.arn
    container_name   = "interfaces"
    container_port   = 3443
  }
  depends_on = [aws_lb_listener.https]
}

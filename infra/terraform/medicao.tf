# Medição: verificador (Lambda agendada), filtros de métrica sobre os logs JSON e painel mínimo.
# Na U1 ninguém é avisado automaticamente (observability-design.md): as condições aparecem no painel.
data "archive_file" "verificador" {
  type        = "zip"
  source_dir  = "${path.module}/verificador"
  output_path = "${path.module}/.terraform/verificador.zip"
}

data "aws_iam_policy_document" "lambda_confia" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "verificador" {
  name               = "${local.nome}-verificador"
  assume_role_policy = data.aws_iam_policy_document.lambda_confia.json
}

resource "aws_iam_role_policy_attachment" "verificador_rede" {
  role       = aws_iam_role.verificador.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_iam_role_policy" "verificador" {
  name = "permissoes"
  role = aws_iam_role.verificador.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = [local.segredo["tls-ca"]] },
      { Effect = "Allow", Action = ["cloudwatch:PutMetricData"], Resource = "*", Condition = { StringEquals = { "cloudwatch:namespace" = "Cadastro/Verificador" } } },
      { Effect = "Allow", Action = ["logs:CreateLogStream", "logs:PutLogEvents"], Resource = "${aws_cloudwatch_log_group.g["verificador"].arn}:*" },
    ]
  })
}

resource "aws_lambda_function" "verificador" {
  function_name    = "${local.nome}-verificador"
  role             = aws_iam_role.verificador.arn
  runtime          = "nodejs22.x"
  handler          = "index.handler"
  filename         = data.archive_file.verificador.output_path
  source_code_hash = data.archive_file.verificador.output_base64sha256
  timeout          = 25

  vpc_config {
    subnet_ids         = aws_subnet.privada[*].id
    security_group_ids = [local.sg["verificador"]]
  }
  environment {
    variables = {
      AMBIENTE        = var.ambiente
      URL_INTERFACES  = "${var.origem_publica}/saude"
      URL_NEGOCIO     = "https://negocio.${local.dominio_interno}:3443/saude"
      NOME_TLS_NEGOCIO = "negocio.${local.dominio_interno}"
      SEGREDO_CA      = aws_secretsmanager_secret.s["tls-ca"].name
    }
  }
  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.g["verificador"].name
  }
}

data "aws_iam_policy_document" "agenda_confia" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "agenda" {
  name               = "${local.nome}-agenda-verificador"
  assume_role_policy = data.aws_iam_policy_document.agenda_confia.json
}

resource "aws_iam_role_policy" "agenda" {
  name = "invocar"
  role = aws_iam_role.agenda.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = ["lambda:InvokeFunction"], Resource = aws_lambda_function.verificador.arn }]
  })
}

# A cada minuto, de segunda a sexta, das 8h às 18h59 (a meta vai até as 19h), no fuso de Brasília.
resource "aws_scheduler_schedule" "verificador" {
  name                         = "${local.nome}-verificador"
  schedule_expression          = "cron(* 8-18 ? * MON-FRI *)"
  schedule_expression_timezone = "America/Sao_Paulo"
  flexible_time_window { mode = "OFF" }
  target {
    arn      = aws_lambda_function.verificador.arn
    role_arn = aws_iam_role.agenda.arn
    retry_policy { maximum_retry_attempts = 0 } # sem repetição
  }
}

# --- Filtros de métrica sobre o campo `evento` dos logs JSON ---
locals {
  eventos_contados = {
    publicacao_tentada          = { grupo = "negocio", evento = "publicacao.tentada" }
    publicacao_nao_confirmada   = { grupo = "negocio", evento = "publicacao.naoConfirmada" }
    aceite_sem_gravacao_final   = { grupo = "negocio", evento = "aceite.publicadoSemGravacao" }
    aceite_recusado             = { grupo = "negocio", evento = "aceite.recusado" }
    seguranca_entrada           = { grupo = "negocio", evento = "seguranca.entrada" }
    seguranca_recusa            = { grupo = "negocio", evento = "seguranca.recusa" }
    seguranca_bloqueio          = { grupo = "negocio", evento = "seguranca.bloqueio" }
    seguranca_acesso_negado     = { grupo = "negocio", evento = "seguranca.acessoNegado" }
    seguranca_limite_de_senha   = { grupo = "negocio", evento = "seguranca.limiteDeSenha" }
  }
}

resource "aws_cloudwatch_log_metric_filter" "evento" {
  for_each       = local.eventos_contados
  name           = each.key
  log_group_name = aws_cloudwatch_log_group.g[each.value.grupo].name
  pattern        = "{ $.evento = \"${each.value.evento}\" }"
  metric_transformation {
    name      = each.key
    namespace = "Cadastro/Aplicacao"
    value     = "1"
    unit      = "Count"
  }
}

# Fim de pedido: contagem de erros 5xx e tempo (p95 pela estatística da métrica), nos dois programas.
resource "aws_cloudwatch_log_metric_filter" "erros_5xx" {
  for_each       = toset(["negocio", "interfaces"])
  name           = "erros_5xx_${each.key}"
  log_group_name = aws_cloudwatch_log_group.g[each.key].name
  pattern        = "{ $.evento = \"pedido.fim\" && $.codigoHttp >= 500 }"
  metric_transformation {
    name      = "Erros5xx"
    namespace = "Cadastro/Aplicacao"
    value     = "1"
    unit      = "Count"
  }
}

resource "aws_cloudwatch_log_metric_filter" "duracao" {
  for_each       = toset(["negocio", "interfaces"])
  name           = "duracao_${each.key}"
  log_group_name = aws_cloudwatch_log_group.g[each.key].name
  pattern        = "{ $.evento = \"pedido.fim\" }"
  metric_transformation {
    name      = "DuracaoMs_${each.key}"
    namespace = "Cadastro/Aplicacao"
    value     = "$.duracaoMs"
    unit      = "Milliseconds"
  }
}

resource "aws_cloudwatch_dashboard" "painel" {
  dashboard_name = local.nome
  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric", x = 0, y = 0, width = 12, height = 6
        properties = {
          title  = "Disponibilidade por programa (1 = respondeu)"
          region = var.regiao, stat = "Average", period = 3600
          metrics = [
            ["Cadastro/Verificador", "Disponibilidade", "programa", "interfaces", "ambiente", var.ambiente],
            ["Cadastro/Verificador", "Disponibilidade", "programa", "negocio", "ambiente", var.ambiente],
            ["Cadastro/Verificador", "TopicoDisponivel", "programa", "negocio", "ambiente", var.ambiente],
          ]
        }
      },
      {
        type = "metric", x = 12, y = 0, width = 12, height = 6
        properties = {
          title  = "Tempo dos pedidos (p95, ms)"
          region = var.regiao, stat = "p95", period = 300
          metrics = [
            ["Cadastro/Aplicacao", "DuracaoMs_interfaces"],
            ["Cadastro/Aplicacao", "DuracaoMs_negocio"],
          ]
        }
      },
      {
        type = "metric", x = 0, y = 6, width = 12, height = 6
        properties = {
          title  = "Erros 5xx"
          region = var.regiao, stat = "Sum", period = 300
          metrics = [["Cadastro/Aplicacao", "Erros5xx"]]
        }
      },
      {
        type = "metric", x = 12, y = 6, width = 12, height = 6
        properties = {
          title  = "Publicação"
          region = var.regiao, stat = "Sum", period = 300
          metrics = [
            ["Cadastro/Aplicacao", "publicacao_tentada"],
            ["Cadastro/Aplicacao", "publicacao_nao_confirmada"],
            ["Cadastro/Aplicacao", "aceite_sem_gravacao_final"],
            ["Cadastro/Aplicacao", "aceite_recusado"],
          ]
        }
      },
      {
        type = "metric", x = 0, y = 12, width = 24, height = 6
        properties = {
          title  = "Segurança"
          region = var.regiao, stat = "Sum", period = 300
          metrics = [
            ["Cadastro/Aplicacao", "seguranca_entrada"],
            ["Cadastro/Aplicacao", "seguranca_recusa"],
            ["Cadastro/Aplicacao", "seguranca_bloqueio"],
            ["Cadastro/Aplicacao", "seguranca_acesso_negado"],
            ["Cadastro/Aplicacao", "seguranca_limite_de_senha"],
          ]
        }
      },
    ]
  })
}

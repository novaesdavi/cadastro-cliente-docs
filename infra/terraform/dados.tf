# Banco (RDS PostgreSQL Single-AZ) e tópico (MSK Serverless).
resource "aws_db_subnet_group" "banco" {
  name       = local.nome
  subnet_ids = aws_subnet.privada[*].id
}

# Parâmetros de log de infrastructure-specification.md: nada de valores de comandos nos logs (NFR4.10).
resource "aws_db_parameter_group" "banco" {
  name   = "${local.nome}-postgres17"
  family = "postgres17"

  dynamic "parameter" {
    for_each = {
      "rds.force_ssl"                     = "1"
      "log_statement"                     = "none"
      "log_min_duration_statement"        = "-1"
      "log_error_verbosity"               = "terse"
      "log_min_error_statement"           = "panic"
      "log_min_duration_sample"           = "-1"
      "log_transaction_sample_rate"       = "0"
      "log_parameter_max_length_on_error" = "0"
    }
    content {
      name         = parameter.key
      value        = parameter.value
      apply_method = "immediate"
    }
  }
}

resource "aws_db_instance" "banco" {
  identifier     = local.nome
  engine         = "postgres"
  engine_version = "17"
  instance_class = var.classe_do_banco

  allocated_storage = var.armazenamento_do_banco_gb
  storage_type      = "gp3"
  storage_encrypted = true

  # Senha mestra gerenciada pelo RDS no Secrets Manager; nunca passa pelo Terraform.
  username                    = "cadastro_admin"
  manage_master_user_password = true
  db_name                     = "cadastro"

  multi_az               = false
  publicly_accessible    = false
  db_subnet_group_name   = aws_db_subnet_group.banco.name
  vpc_security_group_ids = [local.sg["banco"]]
  parameter_group_name   = aws_db_parameter_group.banco.name

  backup_retention_period   = 7
  delete_automated_backups  = false
  copy_tags_to_snapshot     = true
  deletion_protection       = true
  skip_final_snapshot       = false
  final_snapshot_identifier = "${local.nome}-final"

  performance_insights_enabled    = false
  enabled_cloudwatch_logs_exports = ["postgresql"]

  lifecycle { prevent_destroy = true }
}

resource "aws_msk_serverless_cluster" "topico" {
  cluster_name = local.nome

  vpc_config {
    subnet_ids         = aws_subnet.privada[*].id
    security_group_ids = [local.sg["topico"]]
  }

  client_authentication {
    sasl {
      iam { enabled = true }
    }
  }

  lifecycle { prevent_destroy = true }
}

locals {
  # ARNs do tópico e do grupo de recuperação a partir do ARN do cluster.
  arn_do_cluster = aws_msk_serverless_cluster.topico.arn
  arn_do_topico  = "${replace(local.arn_do_cluster, ":cluster/", ":topic/")}/${var.topico_nome}"
  arn_do_grupo   = "${replace(local.arn_do_cluster, ":cluster/", ":group/")}/recuperacao-u1"
}

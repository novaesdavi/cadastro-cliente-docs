# ECR, logs e segredos. O Terraform cria só os recipientes dos segredos: nenhum valor secreto
# entra no código, no estado nem no plano. Os valores são gravados fora dele.
resource "aws_ecr_repository" "r" {
  for_each             = toset(["negocio", "interfaces", "operacao"])
  name                 = "${local.nome}/${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration { scan_on_push = true }
}

locals {
  grupos_de_log = ["negocio", "interfaces", "verificador", "operacao"]
}

resource "aws_cloudwatch_log_group" "g" {
  for_each          = toset(local.grupos_de_log)
  name              = "/cadastro/${var.ambiente}/${each.key}"
  retention_in_days = var.retencao_dos_logs_dias
}

locals {
  segredos = [
    "banco-migracao", "banco-aplicacao", "banco-carga", "banco-recuperacao", "banco-redefinicao",
    "banco-endereco", "banco-ca",
    "tls-ca", "tls-negocio-cert", "tls-negocio-chave", "tls-interfaces-cert", "tls-interfaces-chave",
  ]
}

resource "aws_secretsmanager_secret" "s" {
  for_each                = toset(local.segredos)
  name                    = "${local.prefixo}/${each.key}"
  recovery_window_in_days = 30
}

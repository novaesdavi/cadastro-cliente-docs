# Grupos de segurança e fluxos de rede (infrastructure-specification.md, "Fluxos de rede e controles").
locals {
  grupos = [
    "balanceador", "interfaces", "negocio", "banco", "topico", "verificador",
    "op_banco",       # preparo do banco, migrações, carga e redefinição: só RDS
    "op_topico",      # criação e conferência do tópico: só MSK
    "op_recuperacao", # recuperação: RDS e MSK
  ]
}

resource "aws_security_group" "g" {
  for_each    = toset(local.grupos)
  name        = "${local.nome}-${each.key}"
  description = "${local.nome} ${each.key}"
  vpc_id      = aws_vpc.principal.id
  lifecycle { create_before_destroy = true }
}

locals {
  sg = { for k, v in aws_security_group.g : k => v.id }

  # origem, destino, porta
  entradas = {
    usuarios_https         = { destino = "balanceador", cidr = "0.0.0.0/0", porta = 443 }
    usuarios_http          = { destino = "balanceador", cidr = "0.0.0.0/0", porta = 80 }
    balanceador_interfaces = { destino = "interfaces", origem = "balanceador", porta = 3443 }
    interfaces_negocio     = { destino = "negocio", origem = "interfaces", porta = 3443 }
    verificador_negocio    = { destino = "negocio", origem = "verificador", porta = 3443 }
    negocio_banco          = { destino = "banco", origem = "negocio", porta = 5432 }
    op_banco_banco         = { destino = "banco", origem = "op_banco", porta = 5432 }
    op_recup_banco         = { destino = "banco", origem = "op_recuperacao", porta = 5432 }
    negocio_topico         = { destino = "topico", origem = "negocio", porta = 9098 }
    op_topico_topico       = { destino = "topico", origem = "op_topico", porta = 9098 }
    op_recup_topico        = { destino = "topico", origem = "op_recuperacao", porta = 9098 }
  }
}

resource "aws_vpc_security_group_ingress_rule" "e" {
  for_each          = local.entradas
  security_group_id = local.sg[each.value.destino]
  from_port         = each.value.porta
  to_port           = each.value.porta
  ip_protocol       = "tcp"
  cidr_ipv4                    = try(each.value.cidr, null)
  referenced_security_group_id = try(local.sg[each.value.origem], null)
  description                  = each.key
}

# Saídas: tudo o que sai para a internet vai pela porta 443 (NAT); o resto é fechado por destino.
resource "aws_vpc_security_group_egress_rule" "https" {
  for_each = toset([
    "interfaces", "negocio", "verificador", "op_banco", "op_topico", "op_recuperacao",
  ])
  security_group_id = local.sg[each.key]
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
  cidr_ipv4         = "0.0.0.0/0"
  description       = "Secrets Manager, ECR, CloudWatch, STS e SSM pelo NAT"
}

locals {
  saidas = {
    balanceador_interfaces = { origem = "balanceador", destino = "interfaces", porta = 3443 }
    interfaces_negocio     = { origem = "interfaces", destino = "negocio", porta = 3443 }
    verificador_negocio    = { origem = "verificador", destino = "negocio", porta = 3443 }
    negocio_banco          = { origem = "negocio", destino = "banco", porta = 5432 }
    negocio_topico         = { origem = "negocio", destino = "topico", porta = 9098 }
    op_banco_banco         = { origem = "op_banco", destino = "banco", porta = 5432 }
    op_recup_banco         = { origem = "op_recuperacao", destino = "banco", porta = 5432 }
    op_topico_topico       = { origem = "op_topico", destino = "topico", porta = 9098 }
    op_recup_topico        = { origem = "op_recuperacao", destino = "topico", porta = 9098 }
  }
}

resource "aws_vpc_security_group_egress_rule" "s" {
  for_each                     = local.saidas
  security_group_id            = local.sg[each.value.origem]
  referenced_security_group_id = local.sg[each.value.destino]
  from_port                    = each.value.porta
  to_port                      = each.value.porta
  ip_protocol                  = "tcp"
  description                  = each.key
}

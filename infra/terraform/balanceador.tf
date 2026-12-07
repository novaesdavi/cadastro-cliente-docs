# Entrada pública: HTTPS 443 com certificado ACM, HTTP redirecionado, tempo ocioso de 60 s,
# sem log de acesso. Não há rota do balanceador para o negócio.
resource "aws_lb" "publico" {
  name               = local.nome
  load_balancer_type = "application"
  internal           = false
  subnets            = aws_subnet.publica[*].id
  security_groups    = [local.sg["balanceador"]]
  idle_timeout       = 60 # acima dos 15 s do navegador (reliability-design.md)

  drop_invalid_header_fields = true
  enable_deletion_protection = var.ambiente == "producao"
  # Sem bloco access_logs: o balanceador não registra acesso, corpo nem cookie.
}

resource "aws_lb_target_group" "interfaces" {
  name        = "${local.nome}-interfaces"
  port        = 3443
  protocol    = "HTTPS" # o balanceador cifra o trecho, mas não valida o certificado do alvo
  target_type = "ip"
  vpc_id      = aws_vpc.principal.id

  health_check {
    protocol            = "HTTPS"
    path                = "/saude/vivo" # direto na tarefa; não passa pelas regras do listener
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
  deregistration_delay = 20
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.publico.arn
  port              = 80
  protocol          = "HTTP"
  default_action {
    type = "redirect"
    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.publico.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.certificado_acm_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.interfaces.arn
  }
}

# Regra 1: /saude só para o IP de saída do NAT (o verificador).
resource "aws_lb_listener_rule" "saude_do_verificador" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 1
  condition {
    path_pattern { values = ["/saude"] }
  }
  condition {
    source_ip { values = ["${aws_eip.nat.public_ip}/32"] }
  }
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.interfaces.arn
  }
}

# Regra 2: qualquer outro acesso a /saude recebe 404 fixo (NFR4.1).
resource "aws_lb_listener_rule" "saude_negada" {
  listener_arn = aws_lb_listener.https.arn
  priority     = 2
  condition {
    path_pattern { values = ["/saude", "/saude/*"] }
  }
  action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      message_body = "Não encontrado"
      status_code  = "404"
    }
  }
}

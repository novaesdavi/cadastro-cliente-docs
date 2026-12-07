variable "ambiente" {
  description = "homologacao ou producao. Cada ambiente tem estado, variáveis, IAM e segredos próprios."
  type        = string
  validation {
    condition     = contains(["homologacao", "producao"], var.ambiente)
    error_message = "Use homologacao ou producao."
  }
}

variable "regiao" {
  type    = string
  default = "sa-east-1"
}

variable "vpc_cidr" {
  description = "[assumption] Confirmar para não se sobrepor às redes que consumirão o tópico."
  type        = string
  default     = "10.40.0.0/16"
}

variable "zonas" {
  description = "Duas zonas de disponibilidade (balanceador e grupo de sub-redes do banco exigem pelo menos duas)."
  type        = list(string)
  default     = ["sa-east-1a", "sa-east-1b"]
}

variable "certificado_acm_arn" {
  description = "Certificado ACM do domínio das interfaces. Domínio ainda não fornecido."
  type        = string
}

variable "origem_publica" {
  description = "Origem pública do sistema, por exemplo https://cadastro.exemplo.com.br (sem barra final)."
  type        = string
}

variable "imagem_negocio" {
  description = "Imagem imutável do negócio no ECR (repositório:tag)."
  type        = string
}

variable "imagem_interfaces" {
  type = string
}

variable "imagem_operacao" {
  type = string
}

variable "tarefas_do_negocio" {
  description = "0 na primeira vez; sobe para 1 depois do preparo do banco, das migrações e do tópico."
  type        = number
  default     = 0
}

variable "tarefas_das_interfaces" {
  type    = number
  default = 0
}

variable "cpu_negocio" {
  description = "[assumption] Sobe se o Argon2id passar de 150 ms (NFR4.14)."
  type        = number
  default     = 1024
}

variable "memoria_negocio" {
  type    = number
  default = 2048
}

variable "cpu_interfaces" {
  type    = number
  default = 512
}

variable "memoria_interfaces" {
  type    = number
  default = 1024
}

variable "classe_do_banco" {
  type    = string
  default = "db.t4g.small"
}

variable "armazenamento_do_banco_gb" {
  type    = number
  default = 20
}

variable "retencao_dos_logs_dias" {
  description = "[assumption] A confirmar com o responsável de privacidade."
  type        = number
  default     = 30
}

variable "topico_nome" {
  type    = string
  default = "cadastro.clientes.publicados"
}

variable "topico_brokers" {
  description = "Endereço de conexão IAM do MSK Serverless (porta 9098), obtido depois da criação do cluster: aws kafka get-bootstrap-brokers."
  type        = string
  default     = ""
}

variable "topico_partidas" {
  type    = number
  default = 3
}

variable "topico_retencao_ms" {
  type    = number
  default = 1209600000 # 14 dias
}

locals {
  nome    = "cadastro-${var.ambiente}"
  prefixo = "cadastro/${var.ambiente}" # prefixo dos segredos
  dominio_interno = "${var.ambiente}.interno"
}

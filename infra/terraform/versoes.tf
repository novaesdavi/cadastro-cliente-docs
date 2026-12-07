# NÃO VALIDADO: escrito sem Terraform na máquina. Rodar `terraform fmt`, `terraform validate`
# e revisar o `terraform plan` antes de qualquer `apply` (infrastructure-specification.md).
terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.7"
    }
  }

  # Estado separado por ambiente, em S3 cifrado, versionado e com trava pelo próprio S3.
  # Configuração parcial: terraform init -backend-config="bucket=..." -backend-config="key=<ambiente>/terraform.tfstate"
  backend "s3" {
    region       = "sa-east-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.regiao

  default_tags {
    tags = {
      projeto  = "cadastro-clientes"
      ambiente = var.ambiente
      unidade  = "u1-fatia-fina"
    }
  }
}

data "aws_caller_identity" "atual" {}

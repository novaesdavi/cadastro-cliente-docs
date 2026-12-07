# Bootstrap do estado do Terraform: um bucket S3 por conta, aplicado uma vez, à parte, por quem
# opera a infraestrutura, com acesso restrito. NÃO VALIDADO (sem Terraform nesta máquina).
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

variable "regiao" {
  type    = string
  default = "sa-east-1"
}

variable "nome_do_bucket" {
  description = "Nome globalmente único do bucket de estado."
  type        = string
}

provider "aws" {
  region = var.regiao
}

resource "aws_s3_bucket" "estado" {
  bucket = var.nome_do_bucket
  lifecycle { prevent_destroy = true }
}

resource "aws_s3_bucket_public_access_block" "estado" {
  bucket                  = aws_s3_bucket.estado.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "estado" {
  bucket = aws_s3_bucket.estado.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "estado" {
  bucket = aws_s3_bucket.estado.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "aws:kms" }
  }
}

data "aws_iam_policy_document" "somente_tls" {
  statement {
    effect    = "Deny"
    actions   = ["s3:*"]
    resources = [aws_s3_bucket.estado.arn, "${aws_s3_bucket.estado.arn}/*"]
    principals {
      type        = "*"
      identifiers = ["*"]
    }
    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "estado" {
  bucket = aws_s3_bucket.estado.id
  policy = data.aws_iam_policy_document.somente_tls.json
}

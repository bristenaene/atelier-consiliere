# Starea rămâne local, în terraform.tfstate (ignorat de git).
terraform {
  required_version = ">= 1.11.0, < 2.0.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

# Credențialele vin din `aws configure` sau din variabilele de mediu AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY.
provider "aws" {
  region = var.region
  default_tags {
    tags = { Project = "atelier-consiliere", ManagedBy = "Terraform" }
  }
}

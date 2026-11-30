variable "region" {
  description = "Regiunea AWS a registry-ului (aceeași ca AWS_REGION din GitHub)."
  type        = string
  default     = "eu-central-1"
}

variable "repositories" {
  description = "Repository-urile ECR: imaginea backend (api) și imaginea frontend (web)."
  type        = list(string)
  default     = ["atelier-consiliere-api", "atelier-consiliere-web"]
}

variable "keep_images" {
  description = "Câte build-uri numerotate se păstrează în fiecare repository."
  type        = number
  default     = 30
}

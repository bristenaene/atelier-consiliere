output "registry" {
  description = "Adresa registry-ului ECR (fără nume de repository)."
  value       = split("/", aws_ecr_repository.app["atelier-consiliere-api"].repository_url)[0]
}

output "repository_urls" {
  description = "Adresele complete ale repository-urilor."
  value       = { for k, r in aws_ecr_repository.app : k => r.repository_url }
}

output "ci_policy_arn" {
  description = "Politica IAM de atașat utilizatorului folosit de GitHub Actions."
  value       = aws_iam_policy.ci.arn
}

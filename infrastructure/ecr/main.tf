# Registry-ul de imagini pentru pipeline-ul CD: un repository ECR pentru api și unul pentru web.
# Etichetele sunt mutabile, pentru că „staging” și „production” se mută de la un build la altul.
resource "aws_ecr_repository" "app" {
  for_each             = toset(var.repositories)
  name                 = each.value
  image_tag_mutability = "MUTABLE"
  force_delete         = false

  image_scanning_configuration {
    scan_on_push = true
  }
}

# Șterge build-urile vechi, dar nu atinge imaginile marcate staging sau production.
resource "aws_ecr_lifecycle_policy" "app" {
  for_each   = aws_ecr_repository.app
  repository = each.value.name
  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Păstrează imaginile staging și production"
        selection = {
          tagStatus     = "tagged"
          tagPrefixList = ["staging", "production"]
          countType     = "imageCountMoreThan"
          countNumber   = 9999
        }
        action = { type = "expire" }
      },
      {
        rulePriority = 2
        description  = "Păstrează ultimele ${var.keep_images} build-uri"
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = var.keep_images
        }
        action = { type = "expire" }
      }
    ]
  })
}

# Permisiunile minime pentru utilizatorul IAM folosit de GitHub Actions (atașați politica utilizatorului).
data "aws_iam_policy_document" "ci" {
  statement {
    sid       = "EcrLogin"
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }
  statement {
    sid = "EcrPushPull"
    actions = [
      "ecr:BatchCheckLayerAvailability",
      "ecr:BatchGetImage",
      "ecr:CompleteLayerUpload",
      "ecr:DescribeImages",
      "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload",
      "ecr:PutImage",
      "ecr:UploadLayerPart"
    ]
    resources = [for r in aws_ecr_repository.app : r.arn]
  }
}

resource "aws_iam_policy" "ci" {
  name        = "atelier-consiliere-ci-ecr"
  description = "Push/pull în repository-urile ECR ale Atelierului de Consiliere (GitHub Actions)"
  policy      = data.aws_iam_policy_document.ci.json
}

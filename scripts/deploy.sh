#!/usr/bin/env bash
# Pornește local Staging (port 3001) sau Production (port 8080) din imaginile publicate în AWS ECR.
# Varianta pentru Linux/macOS a scripts/deploy.ps1.
#   ./scripts/deploy.sh staging
#   ./scripts/deploy.sh production [build]
#   ./scripts/deploy.sh staging down
set -euo pipefail
cd "$(dirname "$0")/.."

ENVIRONMENT="${1:?Folosire: deploy.sh staging|production [build|down]}"
case "$ENVIRONMENT" in
  staging) PORT=3001 ;;
  production) PORT=8080 ;;
  *) echo "Mediu necunoscut: $ENVIRONMENT" >&2; exit 1 ;;
esac
PROJECT="atelier-$ENVIRONMENT"
REGION="${AWS_REGION:-eu-central-1}"

if [ "${2:-}" = "down" ]; then
  exec docker compose -p "$PROJECT" down
fi

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY="$ACCOUNT.dkr.ecr.$REGION.amazonaws.com"
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY"

BUILD="${2:-}"
if [ -z "$BUILD" ]; then
  BUILD=$(aws ecr describe-images --region "$REGION" --repository-name atelier-consiliere-api \
    --image-ids "imageTag=$ENVIRONMENT" --query 'imageDetails[0].imageTags' --output text |
    tr '\t ' '\n\n' | grep -E '^[0-9]+$' | head -n1)
fi

export REGISTRY="$REGISTRY/" TAG="$BUILD" APP_COLOR="$ENVIRONMENT" WEB_PORT="$PORT"
APP_VERSION=$(node -p "require('./package.json').version" 2>/dev/null || echo 1.0.0)
export APP_VERSION

echo "Pornesc $ENVIRONMENT cu build $BUILD din $REGISTRY ..."
docker compose -p "$PROJECT" pull api web
docker compose -p "$PROJECT" up -d --no-build --wait --wait-timeout 180
echo "Gata: http://localhost:$PORT  ($(curl -fsS "http://localhost:$PORT/api/version"))"

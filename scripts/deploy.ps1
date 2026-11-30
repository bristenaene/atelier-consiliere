<#
.SYNOPSIS
  Pornește pe calculatorul local mediul de Staging sau Production din imaginile publicate în AWS ECR.

.DESCRIPTION
  Ia build-ul marcat de pipeline-ul CD cu eticheta „staging” sau „production” (ori un build anume, cu -Build)
  și îl pornește cu Docker Compose, separat de mediul de dezvoltare:
    staging    -> http://localhost:3001  (proiect Compose atelier-staging)
    production -> http://localhost:8080  (proiect Compose atelier-production)
  Cerințe: Docker Desktop pornit și AWS CLI configurat (aws configure) cu acces la ECR.

.EXAMPLE
  .\scripts\deploy.ps1 -Environment staging
  .\scripts\deploy.ps1 -Environment production
  .\scripts\deploy.ps1 -Environment production -Build 12   # revenire la un build anterior
  .\scripts\deploy.ps1 -Environment staging -Down          # oprește mediul
#>
param(
    [Parameter(Mandatory = $true)][ValidateSet('staging', 'production')][string]$Environment,
    [string]$Build,
    [string]$Region = $(if ($env:AWS_REGION) { $env:AWS_REGION } else { 'eu-central-1' }),
    [switch]$Down
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

$project = "atelier-$Environment"
$port = @{ staging = '3001'; production = '8080' }[$Environment]

if ($Down) {
    docker compose -p $project down
    exit $LASTEXITCODE
}

function Invoke-Checked([scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "Comanda a eșuat: $Command" }
}

# Registry-ul ECR al contului AWS configurat local
$account = (aws sts get-caller-identity --query Account --output text)
if ($LASTEXITCODE -ne 0) { throw 'AWS CLI nu este configurat. Rulați: aws configure' }
$registry = "$account.dkr.ecr.$Region.amazonaws.com"
aws ecr get-login-password --region $Region | docker login --username AWS --password-stdin $registry
if ($LASTEXITCODE -ne 0) { throw 'Autentificarea la ECR a eșuat.' }

# Numărul build-ului care poartă acum eticheta staging/production
if (-not $Build) {
    $tags = aws ecr describe-images --region $Region --repository-name atelier-consiliere-api `
        --image-ids imageTag=$Environment --query 'imageDetails[0].imageTags' --output text
    if ($LASTEXITCODE -ne 0) { throw "Nu există încă un build cu eticheta '$Environment' în ECR." }
    $Build = ($tags -split '\s+' | Where-Object { $_ -match '^\d+$' } | Select-Object -First 1)
    if (-not $Build) { throw "Nu am găsit numărul build-ului pentru eticheta '$Environment'." }
}

$env:REGISTRY = "$registry/"
$env:TAG = $Build
$env:APP_COLOR = $Environment
$env:WEB_PORT = $port
$env:APP_VERSION = (Get-Content package.json -Raw | ConvertFrom-Json).version

Write-Host "Pornesc $Environment cu build $Build din $registry ..."
Invoke-Checked { docker compose -p $project pull api web }
Invoke-Checked { docker compose -p $project up -d --no-build --wait --wait-timeout 180 }

$version = Invoke-RestMethod "http://localhost:$port/api/version"
Write-Host "Gata: http://localhost:$port  (build $($version.build), mediu $($version.color))"

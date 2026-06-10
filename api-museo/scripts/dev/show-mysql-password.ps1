# Muestra la contrasena root configurada en el contenedor mysql-museo (solo en tu PC)
param([string]$Container = "mysql-museo")

$lines = docker inspect $Container --format "{{range .Config.Env}}{{println .}}{{end}}" 2>$null
if (-not $lines) {
  Write-Error "No se pudo leer el contenedor '$Container'. ¿Esta corriendo en Docker Desktop?"
  exit 1
}

$found = $false
foreach ($line in $lines) {
  if ($line -match '^MYSQL_ROOT_PASSWORD=(.+)$') {
    Write-Host "MYSQL_ROOT_PASSWORD del contenedor:" -ForegroundColor Cyan
    Write-Host $matches[1]
    Write-Host ""
    Write-Host "Pon el mismo valor en api-museo\.env -> DB_PASSWORD=..."
    $found = $true
  }
  if ($line -match '^MYSQL_DATABASE=(.+)$') {
    Write-Host "MYSQL_DATABASE:" $matches[1]
  }
}

if (-not $found) {
  Write-Host "No hay MYSQL_ROOT_PASSWORD en el contenedor (creado sin variable estandar)."
  Write-Host "Revisa en Docker Desktop -> mysql-museo -> pestana Environment."
}

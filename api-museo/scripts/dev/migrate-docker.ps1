# Aplica migraciones al contenedor mysql-museo (Windows PowerShell)
param(
  [string]$Container = "mysql-museo",
  [string]$Database = "vitrinas_db"
)

$apiRoot = Split-Path $PSScriptRoot -Parent
$migrate = Join-Path $apiRoot "migrate-vitrina-sesiones.sql"

if (-not (Test-Path $migrate)) {
  Write-Error "No se encuentra: $migrate"
  exit 1
}

$running = docker inspect -f "{{.State.Running}}" $Container 2>$null
if ($running -ne "true") {
  Write-Error "El contenedor '$Container' no esta en ejecucion."
  exit 1
}

Write-Host "Aplicando migracion en $Container (BD: $Database) ..."
Write-Host "Usando MYSQL_ROOT_PASSWORD definida dentro del contenedor."
Write-Host ""

$sql = Get-Content $migrate -Raw
$output = $sql | docker exec -i $Container bash -c "mysql -uroot -p`"`$MYSQL_ROOT_PASSWORD`" $Database" 2>&1
$output | ForEach-Object { Write-Host $_ }

$text = $output | Out-String

if ($LASTEXITCODE -eq 0 -or $text -match 'Migracion vitrina_sesiones completada') {
  Write-Host ""
  Write-Host "Migracion OK." -ForegroundColor Green
  Write-Host "En api-museo\.env usa: DB_PASSWORD=admin  (misma clave que MYSQL_ROOT_PASSWORD del contenedor)"
  exit 0
}

if ($text -match 'Duplicate column name') {
  Write-Host ""
  Write-Host "Las columnas ya existian. Migracion ya estaba aplicada." -ForegroundColor Yellow
  Write-Host "Puedes continuar con: cd api-museo; npm start"
  exit 0
}

Write-Host ""
Write-Host "La migracion fallo. Salida arriba." -ForegroundColor Red
exit 1

# Verifica columnas y conexion MySQL en el contenedor
param(
  [string]$Container = "mysql-museo",
  [string]$Database = "vitrinas_db"
)

$query = @"
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = '$Database' AND TABLE_NAME = 'historial_accesos'
ORDER BY ORDINAL_POSITION;
"@

Write-Host "Columnas de historial_accesos en $Database :"
$prev = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$query | docker exec -i $Container bash -c "mysql -uroot -p`"`$MYSQL_ROOT_PASSWORD`" $Database" 2>&1 | ForEach-Object { Write-Host $_ }
$ErrorActionPreference = $prev

Write-Host ""
Write-Host "Si ves 'operacion' y 'fecha_hora_cierre', la migracion esta lista."

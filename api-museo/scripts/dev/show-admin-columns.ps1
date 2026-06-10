# Muestra la estructura real de la tabla administradores
param([string]$Container = "mysql-museo", [string]$Database = "vitrinas_db")

Write-Host "Estructura de administradores:"
docker exec $Container bash -c "mysql -uroot -p`"`$MYSQL_ROOT_PASSWORD`" $Database -e `"DESCRIBE administradores; SELECT * FROM administradores;`""

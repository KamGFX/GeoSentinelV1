# Restablece admin/admin123 ejecutando SQL en el contenedor (sin Node)
param(
  [string]$Container = "mysql-museo",
  [string]$Database = "vitrinas_db",
  [string]$Usuario = "admin",
  [string]$Password = "admin123"
)

$sql = @"
USE $Database;
CREATE TABLE IF NOT EXISTS administradores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NULL,
  usuario VARCHAR(60) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
SET @has_nombre = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = '$Database' AND TABLE_NAME = 'administradores' AND COLUMN_NAME = 'nombre');
SET @sql = IF(@has_nombre = 0, 'ALTER TABLE administradores ADD COLUMN nombre VARCHAR(120) NULL', 'SELECT 1');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
DELETE FROM administradores WHERE usuario = '$Usuario';
INSERT INTO administradores (nombre, usuario, password) VALUES ('Administrador', '$Usuario', '$Password');
SELECT * FROM administradores;
"@

Write-Host "Restableciendo usuario panel: $Usuario / $Password"
$sql | docker exec -i $Container bash -c "mysql -uroot -p`"`$MYSQL_ROOT_PASSWORD`""
Write-Host "Listo. Prueba el login en http://localhost:5173"

-- Migracion idempotente: se puede ejecutar varias veces sin error
USE vitrinas_db;

SET @db = DATABASE();

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'historial_accesos' AND COLUMN_NAME = 'operacion');
SET @sql = IF(@col = 0,
  'ALTER TABLE historial_accesos ADD COLUMN operacion VARCHAR(10) NULL AFTER acceso_concedido',
  'SELECT ''Columna operacion ya existe'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'historial_accesos' AND COLUMN_NAME = 'fecha_hora_cierre');
SET @sql = IF(@col = 0,
  'ALTER TABLE historial_accesos ADD COLUMN fecha_hora_cierre TIMESTAMP NULL DEFAULT NULL AFTER fecha_hora',
  'SELECT ''Columna fecha_hora_cierre ya existe'' AS info');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE historial_accesos MODIFY usuario_id INT NULL;

SELECT 'Migracion vitrina_sesiones completada' AS resultado;

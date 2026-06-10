-- Ejecutar una sola vez si tu tabla usuarios aún usa la columna "cargo"
USE vitrinas_db;
ALTER TABLE usuarios ADD COLUMN rol VARCHAR(50) DEFAULT 'operador';
UPDATE usuarios SET rol = cargo WHERE cargo IS NOT NULL;
ALTER TABLE historial_accesos MODIFY usuario_id INT NULL;

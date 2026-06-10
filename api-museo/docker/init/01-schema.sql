-- Se ejecuta automáticamente al crear el contenedor mysql-museo por primera vez
CREATE DATABASE IF NOT EXISTS vitrinas_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE vitrinas_db;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  cedula VARCHAR(20) DEFAULT NULL,
  email VARCHAR(120) DEFAULT NULL,
  rol VARCHAR(50) DEFAULT 'operador',
  uid_tarjeta VARCHAR(32) NOT NULL UNIQUE,
  estado_habilitado TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS administradores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  usuario VARCHAR(60) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS historial_accesos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NULL,
  acceso_concedido TINYINT(1) NOT NULL DEFAULT 0,
  operacion VARCHAR(10) NULL,
  fecha_hora_apertura TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fecha_hora_cierre TIMESTAMP NULL DEFAULT NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS log_interacciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sensor VARCHAR(30) NOT NULL,
  pieza_id INT NULL,
  evento VARCHAR(120) NOT NULL,
  fecha_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Default admin: admin / admin123 (hashed with bcrypt)
INSERT INTO administradores (nombre, usuario, password)
SELECT 'Administrador', 'admin', '$2a$10$l41a3j8Uu6Gg8P76U.H5KewDqJpB38V6pA.V6lQ.v1S8U.T1Q6XwW'
WHERE NOT EXISTS (SELECT 1 FROM administradores WHERE usuario = 'admin');

-- Instalación manual (sin Docker): mysql -u root -p < database/schema.sql
-- Con Docker: se aplica solo al crear el volumen por primera vez (docker/init/01-schema.sql)

CREATE DATABASE IF NOT EXISTS vitrinas_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE vitrinas_db;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  cedula VARCHAR(20) DEFAULT NULL,
  email VARCHAR(120) DEFAULT NULL,
  password VARCHAR(255) DEFAULT NULL,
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

CREATE TABLE IF NOT EXISTS recomendaciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fecha_generacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  fecha_inicio_analisis DATE NOT NULL,
  fecha_fin_analisis DATE NOT NULL,
  texto_recomendacion TEXT NOT NULL,
  indicadores_json JSON NULL,
  aplicada TINYINT(1) DEFAULT 0
);

-- La cuenta inicial del administrador se crea en la base de datos a través del sembrador
-- Ver: api-museo/scripts/generador_datos.js
-- Las credenciales por defecto se establecen en el archivo .env y DEBEN cambiarse tras el primer inicio de sesión

-- NUEVAS TABLAS PARA EL SISTEMA DE EVENTOS --

CREATE TABLE IF NOT EXISTS eventos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  descripcion TEXT,
  fecha DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fin TIME NOT NULL,
  lugar VARCHAR(150),
  cupos_maximos INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inscripciones (
  usuario_id INT NOT NULL,
  evento_id INT NOT NULL,
  asistio TINYINT(1) DEFAULT 0,
  fecha_inscripcion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, evento_id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
);

# Plataforma de Gestión de Eventos Académicos y Tecnológicos

Este proyecto es una solución IoT integral e industrial diseñada para la gestión de eventos académicos, control de asistencia mediante RFID y analítica de comportamiento.

---

## 📦 Arquitectura Monorepo

Este repositorio consolida todos los componentes del sistema en un único **Monorepo**. Para efectos de evaluación, el proyecto se divide en las siguientes carpetas:

| Componente | Tecnología Principal | Ubicación en el Repositorio | Descripción |
| :--- | :--- | :--- | :--- |
| 🎨 **Frontend** | React + Vite | 📁 `/panel-museo` | Panel de administración y catálogo de eventos interactivo para participantes. |
| ⚙️ **Backend** | Node.js + Express | 📁 `/api-museo` | API REST, WebSockets, y servicios de autenticación JWT. |
| 🔌 **IoT / Hardware**| C++ (Arduino) | 📁 `/hardware-museo` | Firmware para ESP32 de control de acceso RFID y sensores. |

---

## 📋 Arquitectura del Sistema

El sistema está dividido en tres componentes principales desacoplados y conectados a través de la red local:

```text
                                  +-----------------------+
                                  |   Base de Datos       |
                                  |   MySQL (Docker)      |
                                  +-----------+-----------+
                                              |
                                              | (TCP: 3306)
                                              v
+------------------+  (HTTP/WS)   +-----------+-----------+  (WebSocket)  +--------------------+
|  ESP32 Seguridad | ------------> |       API Node.js     | <-----------> |    Panel React     |
|   (RFID + Reed)  |              |     (Express + WS)    |               |  (Estadísticas/BI) |
+------------------+              +-----------------------+               +--------------------+
```

1. **Hardware (ESP32)**: Controla el acceso físico a las vitrinas leyendo tarjetas RFID, detecta intrusiones mediante sensores magnéticos (reed switch) y envía alertas instantáneas por Telegram y beeps sonoros locales.
2. **Backend (Node.js/Express)**: Provee endpoints REST seguros mediante autenticación JWT, valida entradas con `express-validator`, maneja logs estructurados en JSON con `winston`, y retransmite eventos en tiempo real mediante `socket.io`.
3. **Frontend (React/Vite)**: SPA interactiva con diseño moderno que permite dar de alta personal con sus tarjetas RFID, supervisar bitácoras de acceso en vivo, mostrar videos interactivos al activarse vitrinas, e inspeccionar métricas avanzadas e históricos de Business Intelligence con gráficos animados (Recharts).

---

## 🛠️ Requisitos de Entorno

- **Node.js**: Versión 18 o superior.
- **Docker Desktop**: Para levantar el contenedor de MySQL de forma sencilla.
- **Arduino IDE**: (Opcional) Para compilar y subir el firmware al ESP32.

---

## 🚀 Guía de Inicialización Rápida

Sigue estos 4 pasos para poner en marcha todo el sistema en tu PC local:

### Paso 1: Configurar la Base de Datos (Docker)

1. En la raíz del proyecto, copia el archivo de variables de entorno de ejemplo:
   ```bash
   cp .env.example .env
   ```
2. Inicia el contenedor de MySQL utilizando Docker Compose:
   ```bash
   docker compose up -d mysql-museo
   ```
   *Nota: Esto descargará la imagen oficial de MySQL 8.0, expondrá el puerto `3306:3306` en tu máquina e inicializará el esquema desde `api-museo/database/schema.sql` de forma automática.*

---

### Paso 2: Configurar e Iniciar la API Backend (`api-museo`)

1. Navega al directorio del backend:
   ```bash
   cd api-museo
   ```
2. Copia la plantilla de configuración de entorno:
   ```bash
   cp .env.example .env
   ```
3. Instala las dependencias necesarias:
   ```bash
   npm install
   ```
4. Siembra la base de datos con datos de prueba de Business Intelligence y usuarios iniciales:
   ```bash
   npm run seed
   ```
5. Inicia el servidor de desarrollo del backend:
   ```bash
   npm run dev
   ```
   *El servidor se iniciará en: `http://localhost:3000`*

---

### Paso 3: Configurar e Iniciar el Panel Web (`panel-museo`)

1. Abre otra terminal y navega al directorio del frontend:
   ```bash
   cd panel-museo
   ```
2. Copia la plantilla de variables de entorno:
   ```bash
   cp .env.example .env
   ```
3. Instala las dependencias locales:
   ```bash
   npm install
   ```
4. Inicia el servidor de desarrollo de Vite:
   ```bash
   npm run dev
   ```
5. Abre en tu navegador la dirección provista (generalmente `http://localhost:5173`).
6. **Inicia sesión** con las credenciales por defecto:
   - **Usuario**: `admin`
   - **Contraseña**: `admin123`

---

### Paso 4: Programar la Placa ESP32 (`hardware-museo`)

1. Abre la carpeta `hardware-museo` en el Arduino IDE.
2. Copia el archivo de configuración de ejemplo:
   - Renombra `config.example.h` a `config.h`.
3. Abre `config.h` y rellena tus datos locales:
   - Tu red WiFi (`WIFI_SSID` / `WIFI_PASS`).
   - La **IP local de tu ordenador** corriendo el servidor backend (`SERVER_IP`).
   - (Opcional) El token de bot de Telegram y ID de chat si deseas recibir notificaciones de alarmas.
4. Conecta tu ESP32 mediante USB, selecciona la placa correspondiente y el puerto COM, y sube el firmware.

---

## 📁 Estructura del Directorio Principal

El repositorio está organizado siguiendo los mejores estándares de separación de conceptos:

```text
├── api-museo/                   # Microservicio Backend (Node.js)
│   ├── database/                # Archivo de esquemas e históricos SQL
│   │   ├── migrations/          # Scripts de migración incrementales
│   │   └── schema.sql           # Estructura limpia inicial de tablas
│   ├── docker/                  # Configuración de inicialización de contenedores
│   ├── logs/                    # Logs JSON automáticos (combinados y de error)
│   ├── scripts/                 # Utilidades del desarrollador y siembra (seeder)
│   │   └── dev/                 # Scripts secundarios de terminal (PowerShell/Bash)
│   ├── tests/                   # Pruebas de integración de endpoints (Jest + Supertest)
│   ├── index.js                 # Punto de entrada principal de la API
│   └── package.json             # Dependencias y scripts de ejecución
│
├── panel-museo/                 # Panel de Control Frontend (React + Vite)
│   ├── src/
│   │   ├── assets/              # Recursos visuales estáticos
│   │   ├── pages/               # Vistas principales del SPA (Usuarios, Bitácora, Métricas...)
│   │   ├── api.js               # Utilidades de consulta e interceptores fetch
│   │   ├── App.jsx              # Enrutamiento y estructura del Layout
│   │   └── main.jsx             # Punto de montaje de React
│   └── package.json             # Dependencias del cliente web
│
├── hardware-museo/              # Firmware C++ para Microcontrolador (Arduino IDE)
│   ├── config.example.h         # Plantilla de credenciales locales (WiFi, Telegram)
│   └── seguridad.ino            # Lógica central RFID, sensores y alarmas de la ESP32
│
├── docker-compose.yml           # Orquestación del contenedor MySQL local
├── .gitignore                   # Exclusiones de Git optimizadas para el proyecto
└── README.md                    # Manual y documentación principal del sistema
```

---

## 🧪 Pruebas de Integración y Calidad de Código

Este proyecto utiliza Jest y Supertest para pruebas automatizadas del API en un ambiente simulado.

Para correr las pruebas locales de backend:
```bash
cd api-museo
npm run test
```

Para auditar y formatear el código (linter):
```bash
# En el Backend
cd api-museo
npm run lint

# En el Frontend
cd panel-museo
npm run lint
```

---

## 🛡️ Características de Seguridad Implementadas

- **Prevención de SQL Injections**: Todas las rutas de base de datos se consultan mediante sentencias parametrizadas.
- **Protección de Credenciales**: Las contraseñas de administrador se cifran de forma irreversible usando `bcryptjs` con 10 rondas de sal.
- **Autenticación Estateless**: Comunicación segura entre Frontend y Backend mediante JSON Web Tokens (JWT) con expiración de 24 horas.
- **Políticas CORS estrictas**: Configuración configurable de orígenes cruzados en producción para denegar consultas no autorizadas.

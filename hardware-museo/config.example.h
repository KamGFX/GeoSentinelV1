#pragma once
// Copia este archivo como "config.h" y completa tus datos reales.
// config.h no se sube al repositorio (contiene claves WiFi/Telegram).

#define WIFI_SSID "NOMBRE_DE_TU_WIFI"
#define WIFI_PASS "CLAVE_WIFI"

// IP del PC donde corre "npm start" en api-museo (no la IP del contenedor Docker)
#define SERVER_IP "192.168.1.100"
#define SERVER_PORT 3000

// Opcional: alertas Telegram (dejar vacío "" para desactivar)
#define BOT_TOKEN ""
#define CHAT_ID ""

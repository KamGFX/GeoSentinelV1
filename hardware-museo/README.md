# ESP32 — Seguridad de vitrina (RFID + Reed)

## Requisitos

- Placa ESP32
- Lector RFID MFRC522
- Sensor magnético (Reed)
- Arduino IDE con soporte ESP32

## Configuración

1. Copia `config.example.h` a `config.h` si no existe.
2. En `config.h` define:
   - **WIFI_SSID / WIFI_PASS**: misma red que el PC con la API.
   - **SERVER_IP**: IP local del PC (ej. `192.168.80.56`), **no** la IP del contenedor Docker.
   - **SERVER_PORT**: `3000` (puerto de `api-museo`).

3. Sube `seguridad.ino` a la ESP32.

## Flujo con el backend

1. Usuario acerca tarjeta → ESP32 lee UID.
2. ESP32 llama `GET http://<SERVER_IP>:3000/api/verificar/<UID>`.
3. La API consulta MySQL (Docker) y responde JSON:
   - `{ "acceso": true, "operacion": "abrir", "nombre": "..." }` — primera lectura válida.
   - `{ "acceso": true, "operacion": "cerrar", "nombre": "..." }` — si la vitrina ya está abierta.
   - `{ "acceso": false, "nombre": "...", "operacion": null }` — denegado.
4. La ESP32 enciende LEDs/buzzer según `operacion`.

Registra el **mismo UID** (mayúsculas, sin espacios) en el panel web → Gestión de personal.

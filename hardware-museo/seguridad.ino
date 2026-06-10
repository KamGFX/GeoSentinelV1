/**
 * Museo System - ESP32 Display Cabinet Security Firmware
 *
 * Microcontroller firmware that controls physical access to museum displays:
 * - Reads RFID tags using MFRC522 sensor.
 * - Queries the backend API server to verify access and logs sessions.
 * - Drives status LEDs (Red for denied, Green for open, Amber for alarm).
 * - Drives a buzzer for audible access feedback and alarms.
 * - Monitors a magnetic reed switch sensor to detect display cabinet door status.
 * - Sends silent notifications to Telegram channels when security alerts occur.
 *
 * Pins Configuration (ESP32):
 * - SS_PIN (RFID): Pin 21
 * - RST_PIN (RFID): Pin 22
 * - REED_PIN (Sensor): Pin 14
 * - LED_ROJO_PIN: Pin 4
 * - LED_VERDE_PIN: Pin 2
 * - LED_AMBAR_PIN: Pin 5
 * - BUZZER_PIN: Pin 27
 */

#include <SPI.h>
#include <MFRC522.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "config.h"

// ---------------- PINES ----------------
#define SS_PIN 21
#define RST_PIN 22
#define REED_PIN 14
#define LED_ROJO_PIN 4
#define LED_VERDE_PIN 2
#define LED_AMBAR_PIN 5
#define BUZZER_PIN 27

MFRC522 mfrc522(SS_PIN, RST_PIN);
WiFiClient clientLocal;
WiFiClientSecure clientSecure;

/**
 * System state representation
 */
enum EstadoSistema {
  ESTADO_CERRADA,
  ESTADO_ABIERTA,
  ESTADO_DENEGADO,
  ESTADO_SIN_IMAN
};

EstadoSistema estadoActual = ESTADO_CERRADA;
bool alarmaReedActiva = false;
unsigned long tiempoBeep = 0;
int contadorBeeps = 0;
bool buzzerEstado = false;

/**
 * Checks if Telegram credentials are set
 * @returns true if Bot Token and Chat ID are configured
 */
bool telegramHabilitado() {
  return strlen(BOT_TOKEN) > 0 && strlen(CHAT_ID) > 0;
}

/**
 * Encodes string to url-safe format
 * @param str The input string
 * @returns URL-encoded string
 */
String urlEncode(String str) {
  String encoded = "";
  for (int i = 0; i < str.length(); i++) {
    char c = str.charAt(i);
    if (isalnum(c)) encoded += c;
    else if (c == ' ') encoded += "%20";
    else {
      encoded += '%';
      char buf[3];
      sprintf(buf, "%02X", c);
      encoded += buf;
    }
  }
  return encoded;
}

/**
 * Sends a message notification to Telegram chat
 * @param mensaje The string message
 */
void enviarTelegram(String mensaje) {
  if (!telegramHabilitado() || WiFi.status() != WL_CONNECTED) return;

  HTTPClient https;
  clientSecure.setInsecure();
  String url = "https://api.telegram.org/bot" + String(BOT_TOKEN) +
               "/sendMessage?chat_id=" + String(CHAT_ID) +
               "&text=" + urlEncode(mensaje);

  if (https.begin(clientSecure, url)) {
    https.GET();
    https.end();
  }
}

/**
 * Arduino Setup routine
 */
void setup() {
  Serial.begin(115200);
  SPI.begin(18, 19, 23, SS_PIN); // MISO=19, MOSI=23, SCK=18, SS=21
  mfrc522.PCD_Init();

  pinMode(REED_PIN, INPUT_PULLUP);
  pinMode(LED_ROJO_PIN, OUTPUT);
  pinMode(LED_VERDE_PIN, OUTPUT);
  pinMode(LED_AMBAR_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  apagarTodo();

  Serial.println("Iniciando sistema de seguridad vitrina...");
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.println("WiFi conectado");
  Serial.println("IP ESP32: " + WiFi.localIP().toString());
  Serial.println("API: http://" + String(SERVER_IP) + ":" + String(SERVER_PORT) + "/api/verificar/<UID>");

  enviarTelegram("Sistema de vitrina operativo.");
}

/**
 * Arduino main loop execution
 */
void loop() {
  revisarReed();
  revisarRFID();
  ejecutarEstado();
}

/**
 * Checks the magnetic reed switch sensor to detect if the cabinet is opened/tampered
 */
void revisarReed() {
  bool reed = digitalRead(REED_PIN);

  if (reed == HIGH) {
    // Reed switch is open (no magnet detected)
    if (!alarmaReedActiva) {
      alarmaReedActiva = true;
      estadoActual = ESTADO_SIN_IMAN;
      Serial.println("ALERTA: No se detecta imán (Vitrina abierta sin autorización)");
      enviarTelegram("ALERTA: No se detecta imán en la vitrina (posible intrusión).");
    }
  } else if (alarmaReedActiva) {
    // Magnet is restored (cabinet closed)
    alarmaReedActiva = false;
    digitalWrite(LED_AMBAR_PIN, LOW);
    digitalWrite(BUZZER_PIN, LOW);
    Serial.println("Imán detectado nuevamente (Vitrina asegurada)");
    enviarTelegram("Imán detectado nuevamente. Alarma desactivada.");
    estadoActual = ESTADO_CERRADA;
  }
}

/**
 * Polls RFID sensor for new cards
 */
void revisarRFID() {
  if (!mfrc522.PICC_IsNewCardPresent()) return;
  if (!mfrc522.PICC_ReadCardSerial()) return;

  String uidLeido = obtenerUIDString();
  Serial.print("Tarjeta detectada UID: ");
  Serial.println(uidLeido);
  procesarAccesoRFID(uidLeido);

  mfrc522.PICC_HaltA();
  mfrc522.PCD_StopCrypto1();
}

/**
 * Performs HTTP POST request to API to check card privileges
 * @param uid The RFID card UID string
 */
void procesarAccesoRFID(String uid) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi desconectado. Acceso denegado.");
    ejecutarDenegado();
    return;
  }

  HTTPClient http;
  String url = "http://" + String(SERVER_IP) + ":" + String(SERVER_PORT) + "/api/verificar/" + uid;

  Serial.println("Consultando API:");
  Serial.println(url);

  if (!http.begin(clientLocal, url)) {
    ejecutarDenegado();
    return;
  }

  int httpCode = http.GET();

  if (httpCode == 200) {
    String payload = http.getString();
    Serial.println("Respuesta API:");
    Serial.println(payload);

    StaticJsonDocument<300> doc;
    if (deserializeJson(doc, payload)) {
      Serial.println("Error leyendo JSON");
      ejecutarDenegado();
      http.end();
      return;
    }

    bool acceso = doc["acceso"] | false;
    const char* operacion = doc["operacion"] | "";
    const char* nombre = doc["nombre"] | "Usuario";

    if (acceso) {
      if (strcmp(operacion, "abrir") == 0) {
        ejecutarApertura(String(nombre));
      } else if (strcmp(operacion, "cerrar") == 0) {
        ejecutarCierre(String(nombre));
      } else {
        Serial.println("Operación no reconocida en JSON");
        ejecutarDenegado();
      }
    } else {
      Serial.println("Acceso denegado por API");
      ejecutarDenegado();
    }
  } else {
    Serial.print("Error HTTP: ");
    Serial.println(httpCode);
    ejecutarDenegado();
  }

  http.end();
}

/**
 * Drives hardware signals based on active state
 */
void ejecutarEstado() {
  switch (estadoActual) {
    case ESTADO_CERRADA:
      digitalWrite(LED_VERDE_PIN, LOW);
      break;
    case ESTADO_ABIERTA:
      digitalWrite(LED_VERDE_PIN, HIGH);
      digitalWrite(LED_ROJO_PIN, LOW);
      break;
    case ESTADO_DENEGADO:
      alarmaTresBeeps();
      break;
    case ESTADO_SIN_IMAN:
      digitalWrite(LED_AMBAR_PIN, HIGH);
      digitalWrite(BUZZER_PIN, HIGH);
      break;
  }
}

/**
 * Signals access granted and opens display lock
 * @param nombre Authorized user name
 */
void ejecutarApertura(String nombre) {
  estadoActual = ESTADO_ABIERTA;
  digitalWrite(LED_VERDE_PIN, HIGH);
  digitalWrite(LED_ROJO_PIN, LOW);
  sonidoAccesoCorto();
  Serial.println("Vitrina ABIERTA");
  enviarTelegram("Acceso concedido: " + nombre + ". Vitrina abierta.");
}

/**
 * Signals access granted and locks display
 * @param nombre Authorized user name
 */
void ejecutarCierre(String nombre) {
  estadoActual = ESTADO_CERRADA;
  digitalWrite(LED_VERDE_PIN, LOW);
  digitalWrite(LED_ROJO_PIN, LOW);
  sonidoAccesoCorto();
  Serial.println("Vitrina CERRADA");
  enviarTelegram("Acceso concedido: " + nombre + ". Vitrina cerrada.");
}

/**
 * Signals access denied (flashes red, sends Telegram alert)
 */
void ejecutarDenegado() {
  estadoActual = ESTADO_DENEGADO;
  digitalWrite(LED_ROJO_PIN, HIGH);
  digitalWrite(LED_VERDE_PIN, LOW);
  contadorBeeps = 0;
  buzzerEstado = false;
  tiempoBeep = millis();
  Serial.println("ACCESO DENEGADO");
  enviarTelegram("Alerta: intento de acceso denegado.");
}

/**
 * Emits a short beep to confirm card reads
 */
void sonidoAccesoCorto() {
  digitalWrite(BUZZER_PIN, HIGH);
  delay(120);
  digitalWrite(BUZZER_PIN, LOW);
}

/**
 * Non-blocking alarm that generates 3 quick beeps for denied access
 */
void alarmaTresBeeps() {
  unsigned long ahora = millis();

  if (contadorBeeps >= 6) {
    digitalWrite(BUZZER_PIN, LOW);
    if (!alarmaReedActiva) {
      estadoActual = ESTADO_CERRADA;
      digitalWrite(LED_ROJO_PIN, LOW);
    }
    return;
  }

  if (ahora - tiempoBeep >= 120) {
    tiempoBeep = ahora;
    buzzerEstado = !buzzerEstado;
    digitalWrite(BUZZER_PIN, buzzerEstado);
    contadorBeeps++;
  }
}

/**
 * Converts RFID UID hex bytes to capitalized string representation
 * @returns Capitalized hex UID string
 */
String obtenerUIDString() {
  String uid = "";
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    if (mfrc522.uid.uidByte[i] < 0x10) uid += "0";
    uid += String(mfrc522.uid.uidByte[i], HEX);
  }
  uid.toUpperCase();
  return uid;
}

/**
 * Helper to turn off all outputs (LEDs and buzzer)
 */
void apagarTodo() {
  digitalWrite(LED_ROJO_PIN, LOW);
  digitalWrite(LED_VERDE_PIN, LOW);
  digitalWrite(LED_AMBAR_PIN, LOW);
  digitalWrite(BUZZER_PIN, LOW);
}

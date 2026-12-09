#include <WebServer.h>
#include <WiFi.h>
#include <Wire.h>
#include <esp_random.h>

const char* WIFI_NAME = "Ditt nätverksnamn";
const char* WIFI_PASSWORD = "Ditt lösenord";
const char* GAME_ORIGIN = "https://daniel-medin.github.io";
constexpr int FIELD_ONE_CENTER = 0;  // 0–4095. Läs av raw med fält 1 vid flärpen.
constexpr bool REVERSE = false;
constexpr int STEPS = 4096;
constexpr int FIELD_COUNT = 12;
constexpr uint8_t SENSOR_ADDRESS = 0x36;
constexpr uint8_t MAGNET_LED = 8;  // Inbyggd blå lysdiod på ESP32-C3 Super Mini, aktiv låg.
constexpr uint8_t GREEN_LED = 6;
constexpr uint8_t YELLOW_LED = 7;
constexpr unsigned long BLINK_INTERVAL = 150;
constexpr unsigned int BLINK_COUNT = 3;

WebServer server(80);
bool serverStarted = false;
int raw = -1;
int restingAngle = -1;
int stableAngle = -1;
int landedField = 0;
unsigned int spin = 0;
uint32_t bootId = 0;
unsigned long stableSince = 0;
unsigned long lastSample = 0;
bool moving = false;
bool stopBlinking = false;
unsigned long stopBlinkStarted = 0;

bool requestRegisters(uint8_t address, size_t count) {
  Wire.beginTransmission(SENSOR_ADDRESS);
  Wire.write(address);
  return Wire.endTransmission(false) == 0 && Wire.requestFrom(SENSOR_ADDRESS, count) == count;
}

int readSensor() {
  if (!requestRegisters(0x0B, 1)) return -1;  // STATUS.
  const int status = Wire.read();
  // MD måste vara satt och varken ML eller MH får vara satt.
  if ((status & 0x38) != 0x20 || !requestRegisters(0x0C, 2)) return -1;  // RAW ANGLE.
  const int high = Wire.read();
  const int low = Wire.read();
  return ((high & 0x0F) << 8) | low;
}

int distanceBetween(int a, int b) {
  const int difference = abs(a - b);
  return min(difference, STEPS - difference);
}

int fieldAt(int angle) {
  int delta = angle - FIELD_ONE_CENTER;
  if (REVERSE) delta = -delta;
  const int normalized = (delta + STEPS) % STEPS;
  return ((normalized * FIELD_COUNT + STEPS / 2) / STEPS) % FIELD_COUNT + 1;
}

bool allowGameOrigin() {
  const String origin = server.header("Origin");
  if (origin.isEmpty()) return true;  // Direktbesök på /status från samma nätverk.
  if (origin != GAME_ORIGIN && origin != "http://localhost" && origin != "http://127.0.0.1"
      && !origin.startsWith("http://localhost:") && !origin.startsWith("http://127.0.0.1:")) return false;
  server.sendHeader("Access-Control-Allow-Origin", origin);
  server.sendHeader("Vary", "Origin");
  return true;
}

void sendStatus() {
  if (!allowGameOrigin()) {
    server.send(403, "application/json", "{\"error\":\"Origin not allowed\"}");
    return;
  }
  server.sendHeader("Cache-Control", "no-store");
  char json[224];
  if (raw < 0) {
    server.send(503, "application/json", "{\"error\":\"Check the AS5600 wiring and magnet position\"}");
    return;
  }
  snprintf(json, sizeof(json),
           "{\"raw\":%d,\"angle\":%.1f,\"field\":%d,\"moving\":%s,\"landedField\":%d,\"spin\":%u,\"boot\":%lu}",
           raw, raw * 360.0 / STEPS, fieldAt(raw), moving ? "true" : "false", landedField, spin,
           static_cast<unsigned long>(bootId));
  server.send(200, "application/json", json);
}

void setup() {
  Serial.begin(115200);
  pinMode(MAGNET_LED, OUTPUT);
  digitalWrite(MAGNET_LED, HIGH);
  pinMode(GREEN_LED, OUTPUT);
  digitalWrite(GREEN_LED, LOW);
  pinMode(YELLOW_LED, OUTPUT);
  digitalWrite(YELLOW_LED, LOW);
  Wire.begin(4, 5);
  const char* headers[] = {"Origin"};
  server.collectHeaders(headers, 1);
  server.on("/status", HTTP_GET, sendStatus);
  server.on("/status", HTTP_OPTIONS, []() {
    if (!allowGameOrigin()) {
      server.send(403);
      return;
    }
    server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    server.sendHeader("Access-Control-Allow-Private-Network", "true");
    server.send(204);
  });
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  Serial.println(R"(
       v
    .-----.
   / \ | / \
  |--- + ---|  JULHJULET
   \ / | \ /
    '-----'
  )");
  Serial.println("Ansluter till Wi-Fi …");
}

void loop() {
  if (!serverStarted && WiFi.status() == WL_CONNECTED) {
    bootId = esp_random();
    server.begin();
    serverStarted = true;
    Serial.print("Testadress: http://");
    Serial.print(WiFi.localIP());
    Serial.println("/status");
  }
  if (serverStarted) server.handleClient();

  const unsigned long now = millis();
  if (stopBlinking) {
    const unsigned long phase = (now - stopBlinkStarted) / BLINK_INTERVAL;
    stopBlinking = phase < 2 * BLINK_COUNT;
    digitalWrite(YELLOW_LED, stopBlinking && phase % 2 == 0 ? HIGH : LOW);
  }
  if (now - lastSample < 20) return;
  lastSample = now;
  raw = readSensor();
  digitalWrite(MAGNET_LED, raw >= 0 ? LOW : HIGH);
  digitalWrite(GREEN_LED, raw >= 0 ? HIGH : LOW);
  if (raw < 0) {
    restingAngle = -1;
    moving = false;
    return;
  }

  if (restingAngle < 0) restingAngle = raw;
  if (!moving && distanceBetween(raw, restingAngle) > 46) {  // Cirka 4°.
    moving = true;
    stableAngle = raw;
    stableSince = now;
  }
  if (!moving) return;
  if (distanceBetween(raw, stableAngle) > 16) {  // Cirka 1,4°.
    stableAngle = raw;
    stableSince = now;
  }
  if (now - stableSince >= 800) {
    restingAngle = raw;
    landedField = fieldAt(raw);
    moving = false;
    ++spin;
    stopBlinkStarted = now;
    stopBlinking = true;
  }
}

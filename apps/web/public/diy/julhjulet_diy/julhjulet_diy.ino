#include <WebServer.h>
#include <WiFi.h>
#include <Wire.h>

const char* WIFI_NAME = "Ditt nätverksnamn";
const char* WIFI_PASSWORD = "Ditt lösenord";
constexpr int FIELD_ONE_CENTER = 0;  // 0–4095. Läs av raw med fält 1 vid flärpen.
constexpr bool REVERSE = false;
constexpr int STEPS = 4096;
constexpr int FIELD_COUNT = 12;
constexpr uint8_t SENSOR_ADDRESS = 0x36;

WebServer server(80);
bool serverStarted = false;
int raw = -1;
int restingAngle = -1;
int stableAngle = -1;
int landedField = 0;
unsigned int spin = 0;
unsigned long stableSince = 0;
unsigned long lastSample = 0;
bool moving = false;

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

void sendStatus() {
  char json[192];
  if (raw < 0) {
    server.send(503, "application/json", "{\"error\":\"Check the AS5600 wiring and magnet position\"}");
    return;
  }
  snprintf(json, sizeof(json),
           "{\"raw\":%d,\"angle\":%.1f,\"field\":%d,\"moving\":%s,\"landedField\":%d,\"spin\":%u}",
           raw, raw * 360.0 / STEPS, fieldAt(raw), moving ? "true" : "false", landedField, spin);
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", json);
}

void setup() {
  Serial.begin(115200);
  Wire.begin(4, 5);
  server.on("/status", HTTP_GET, sendStatus);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  Serial.println("Ansluter till Wi-Fi …");
}

void loop() {
  if (!serverStarted && WiFi.status() == WL_CONNECTED) {
    server.begin();
    serverStarted = true;
    Serial.print("Testadress: http://");
    Serial.print(WiFi.localIP());
    Serial.println("/status");
  }
  if (serverStarted) server.handleClient();

  const unsigned long now = millis();
  if (now - lastSample < 20) return;
  lastSample = now;
  raw = readSensor();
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
  }
}

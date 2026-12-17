#include <ArduinoOTA.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <SHA2Builder.h>
#include <WebServer.h>
#include <WiFi.h>
#include <Wire.h>
#include <esp_random.h>

// Fyll i en privat kopia vid USB-installation. Tomma värden återanvänder kortets inställningar.
const char* WIFI_NAME = "";
const char* WIFI_PASSWORD = "";
constexpr char OTA_PASSWORD[] = "";  // Separat lösenord. Utan sparat lösenord är OTA avstängt.
static_assert(sizeof(OTA_PASSWORD) == 1 || sizeof(OTA_PASSWORD) > 16, "Välj minst 16 tecken för OTA.");
constexpr char WHEEL_HOST[] = "julhjulet";
const char* GAME_ORIGIN = "https://daniel-medin.github.io";
constexpr int FIELD_ONE_CENTER = 0;  // 0–4095. Läs av raw med fält 1 vid flärpen.
constexpr bool REVERSE = false;
constexpr int STEPS = 4096;
constexpr int FIELD_COUNT = 12;
constexpr uint8_t SENSOR_ADDRESS = 0x36;
constexpr uint8_t MAGNET_LED = 8;  // Inbyggd blå lysdiod på ESP32-C3 Super Mini, aktiv låg.
constexpr uint8_t GREEN_LED = 6;
constexpr uint8_t YELLOW_LED = 7;
constexpr uint8_t BUZZER_BUTTON = 3;
constexpr uint8_t BUZZER_LED = 10;
constexpr unsigned long BUZZER_DEBOUNCE_MS = 35;
constexpr unsigned long BUZZER_TIMEOUT_MS = 2000;
constexpr unsigned long BLINK_INTERVAL = 150;
constexpr unsigned int BLINK_COUNT = 3;

WebServer server(80);
bool serverStarted = false;
int raw = -1;
int restingAngle = -1;
int stableAngle = -1;
int landedField = 0;
int landedRaw = -1;
unsigned int spin = 0;
uint32_t bootId = 0;
unsigned long stableSince = 0;
unsigned long lastSample = 0;
bool moving = false;
bool stopBlinking = false;
unsigned long stopBlinkStarted = 0;
String buzzerTurn;
bool buzzerOpen = false;
bool buzzerPressed = false;
unsigned long buzzerLastPoll = 0;
bool buttonReading = HIGH;
bool buttonStable = HIGH;
unsigned long buttonChangedAt = 0;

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
  if (origin.isEmpty()) return true;  // Direktbesök och TV-appen på samma nätverk.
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
           "{\"raw\":%d,\"angle\":%.1f,\"field\":%d,\"moving\":%s,\"landedField\":%d,\"landedRaw\":%d,\"spin\":%u,\"boot\":%lu}",
           raw, raw * 360.0 / STEPS, fieldAt(raw), moving ? "true" : "false", landedField, landedRaw, spin,
           static_cast<unsigned long>(bootId));
  server.send(200, "application/json", json);
}

void sendBuzzer() {
  // Tizen skickar ingen Origin. Kräv då TV-appens anpassade HTTP-huvud.
  if (!allowGameOrigin() || (server.header("Origin").isEmpty() && server.header("X-Julhjulet-TV") != "1")) {
    server.send(403);
    return;
  }
  const String turn = server.arg("turn");
  const String ready = server.arg("ready");
  if (turn.length() != 16 || strspn(turn.c_str(), "0123456789abcdef") != 16
      || (ready != "0" && ready != "1")) {
    server.send(400);
    return;
  }
  if (ready == "1") {
    if (turn != buzzerTurn) {
      buzzerTurn = turn;
      buzzerPressed = false;
      buzzerOpen = true;
    }
    buzzerLastPoll = millis();
  } else if (turn == buzzerTurn) {
    buzzerOpen = false;
  }
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json",
              turn == buzzerTurn && buzzerPressed ? "{\"pressed\":true}" : "{\"pressed\":false}");
}

void updateBuzzer(unsigned long now) {
  const bool armed = buzzerOpen && !buzzerPressed && now - buzzerLastPoll < BUZZER_TIMEOUT_MS;
  const bool reading = digitalRead(BUZZER_BUTTON);
  if (reading != buttonReading) {
    buttonReading = reading;
    buttonChangedAt = now;
  }
  if (buttonStable != buttonReading && now - buttonChangedAt >= BUZZER_DEBOUNCE_MS) {
    buttonStable = buttonReading;
    if (armed && buttonStable == LOW) buzzerPressed = true;
  }
  digitalWrite(BUZZER_LED, armed && !buzzerPressed ? HIGH : LOW);
}

String loadOtaHash() {
  Preferences settings;
  if (!settings.begin("julhjulet", false)) return "";
  String hash = settings.getString("ota", "");
  if (OTA_PASSWORD[0]) {
    SHA256Builder digest;
    digest.begin();
    digest.add(OTA_PASSWORD);
    digest.calculate();
    const String updated = digest.toString();
    if (updated != hash && settings.putString("ota", updated)) hash = updated;
  }
  settings.end();
  return hash;
}

void startWheelServices() {
  const String hash = loadOtaHash();
  if (hash.length() == 64 && strspn(hash.c_str(), "0123456789abcdefABCDEF") == 64) {
    ArduinoOTA.setHostname(WHEEL_HOST);
    ArduinoOTA.setPasswordHash(hash.c_str());
    ArduinoOTA.begin();  // Startar även mDNS för Arduino IDE och webbspelet.
    Serial.println("Lösenordsskyddad uppdatering via Wi-Fi aktiverad.");
  } else {
    Serial.println("Trådlös uppdatering avstängd. Ange OTA_PASSWORD via USB för att aktivera den.");
    if (!MDNS.begin(WHEEL_HOST)) {
      Serial.println("Kunde inte starta mDNS. Använd IP-adressen.");
      return;
    }
  }
  MDNS.addService("http", "tcp", 80);
  Serial.println("Hjulnamn: julhjulet.local");
}

void setup() {
  Serial.begin(115200);
  pinMode(MAGNET_LED, OUTPUT);
  digitalWrite(MAGNET_LED, HIGH);
  pinMode(GREEN_LED, OUTPUT);
  digitalWrite(GREEN_LED, LOW);
  pinMode(YELLOW_LED, OUTPUT);
  digitalWrite(YELLOW_LED, LOW);
  pinMode(BUZZER_BUTTON, INPUT_PULLUP);
  buttonStable = buttonReading = digitalRead(BUZZER_BUTTON);
  pinMode(BUZZER_LED, OUTPUT);
  digitalWrite(BUZZER_LED, LOW);
  Wire.begin(4, 5);
  const char* headers[] = {"Origin", "X-Julhjulet-TV"};
  server.collectHeaders(headers, 2);
  server.on("/status", HTTP_GET, sendStatus);
  server.on("/buzzer", HTTP_POST, sendBuzzer);
  const auto allowLocalRequest = []() {
    if (!allowGameOrigin()) {
      server.send(403);
      return;
    }
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Private-Network", "true");
    server.send(204);
  };
  server.on("/status", HTTP_OPTIONS, allowLocalRequest);
  server.on("/buzzer", HTTP_OPTIONS, allowLocalRequest);
  WiFi.mode(WIFI_STA);
  if (WIFI_NAME[0]) WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  else WiFi.begin();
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
    startWheelServices();
    Serial.print("Testadress: http://");
    Serial.print(WiFi.localIP());
    Serial.println("/status");
  }
  if (serverStarted) {
    ArduinoOTA.handle();
    server.handleClient();
  }

  const unsigned long now = millis();
  updateBuzzer(now);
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
    landedRaw = raw;
    moving = false;
    ++spin;
    stopBlinkStarted = now;
    stopBlinking = true;
  }
}

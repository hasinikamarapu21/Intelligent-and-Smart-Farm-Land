#include <ESP8266WiFi.h>
#include <Firebase_ESP_Client.h>
#include <DHT.h>
#include <Wire.h>
#include <Adafruit_ADS1X15.h>

// ================= WIFI =================
#define WIFI_SSID "YOUR_WIFI_NAME"
#define WIFI_PASSWORD "YOUR_WIFI_PASSWORD"

// ================= FIREBASE =================
#define API_KEY "YOUR_FIREBASE_API_KEY"
#define DATABASE_URL "YOUR_FIREBASE_DATABASE_URL"

// ================= PINS =================
#define RELAY_PIN D1
#define LDR_PIN   D2
#define DHTPIN    D4
#define SDA_PIN   D6
#define SCL_PIN   D7

#define DHTTYPE DHT11
DHT dht(DHTPIN, DHTTYPE);
Adafruit_ADS1115 ads;

// ================= FIREBASE =================
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

// ================= SETTINGS =================
bool LDR_DARK_IS_HIGH = false;

int SOIL_DRY_RAW = 25000;
int SOIL_WET_RAW = 8000;

int RAIN_HEAVY_THRESHOLD = 8000;
int RAIN_LIGHT_THRESHOLD = 15000;

// ================= pH FIXED SETTINGS =================
// Start with these values, then fine tune using normal water
float PH_NEUTRAL_VOLTAGE = 2.50;
float PH_SCALE = 3.00;

// ================= VARIABLES =================
float temperature = 0.0;
float humidity = 0.0;
float phValue = 0.0;

String soilStatus = "";
String rainStatus = "";
String phStatus = "";
String tempStatus = "";
String humidityStatus = "";
String dayNight = "";
String motorStatus = "";
String mode = "auto";

int motorState = 0;
int ldrValue = 0;
int soilPercent = 0;

// ================= FUNCTIONS =================
int readAverageADC(uint8_t channel, int samples = 15) {
  long sum = 0;
  for (int i = 0; i < samples; i++) {
    sum += ads.readADC_SingleEnded(channel);
    delay(8);
  }
  return sum / samples;
}

float rawToVoltage(int raw) {
  return raw * 0.1875 / 1000.0;
}

float readStablePHVoltage(uint8_t channel, int samples = 30) {
  float total = 0;
  for (int i = 0; i < samples; i++) {
    int raw = ads.readADC_SingleEnded(channel);
    total += rawToVoltage(raw);
    delay(20);
  }
  return total / samples;
}

// ===== FIXED pH FUNCTION =====
float calculatePH(float voltage) {
  float ph = 7.0 + ((PH_NEUTRAL_VOLTAGE - voltage) * PH_SCALE);

  if (ph < 0) ph = 0;
  if (ph > 14) ph = 14;

  return ph;
}

String getPHStatus(float ph) {
  if (ph < 5.5) return "Acidic";
  else if (ph > 7.5) return "Alkaline";
  else return "Neutral";
}

int getSoilPercent(int rawValue) {
  int percent = map(rawValue, SOIL_DRY_RAW, SOIL_WET_RAW, 0, 100);
  percent = constrain(percent, 0, 100);
  return percent;
}

String getSoilStatusFromPercent(int percent) {
  if (percent < 30) return "Dry";
  else if (percent < 70) return "Moist";
  else return "Wet";
}

String getRainStatus(int value) {
  if (value < RAIN_HEAVY_THRESHOLD) return "Heavy Rain";
  else if (value < RAIN_LIGHT_THRESHOLD) return "Light Rain";
  else return "No Rain";
}

String getTempStatus(float t) {
  if (t > 35.0) return "Hot";
  else if (t > 25.0) return "Normal";
  else return "Cold";
}

String getHumidityStatus(float h) {
  if (h > 70.0) return "High";
  else if (h > 40.0) return "Normal";
  else return "Low";
}

String getDayNight(int ldr) {
  if (LDR_DARK_IS_HIGH) {
    return (ldr == 1) ? "Night" : "Day";
  } else {
    return (ldr == 1) ? "Day" : "Night";
  }
}

void connectWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(500);
  }
  Serial.println();
  Serial.println("WiFi Connected");
}

void initFirebase() {
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  if (Firebase.signUp(&config, &auth, "", "")) {
    Serial.println("Firebase Auth SUCCESS");
  } else {
    Serial.print("Firebase Auth FAILED: ");
    Serial.println(config.signer.signupError.message.c_str());
  }

  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
}

void createDefaultNodes() {
  if (!Firebase.RTDB.getString(&fbdo, "/SmartFarm/mode")) {
    Firebase.RTDB.setString(&fbdo, "/SmartFarm/mode", "auto");
  }

  if (!Firebase.RTDB.getInt(&fbdo, "/SmartFarm/manual_motor")) {
    Firebase.RTDB.setInt(&fbdo, "/SmartFarm/manual_motor", 0);
  }
}

// ================= SETUP =================
void setup() {
  Serial.begin(115200);
  delay(2000);

  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LDR_PIN, INPUT);

  digitalWrite(RELAY_PIN, HIGH);

  dht.begin();
  Wire.begin(SDA_PIN, SCL_PIN);

  if (!ads.begin()) {
    Serial.println("ADS1115 not detected. Check wiring.");
    while (1);
  }

  Serial.println("ADS1115 detected");

  connectWiFi();
  initFirebase();
  createDefaultNodes();
}

// ================= LOOP =================
void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }

  int soilRaw = readAverageADC(0, 15);
  int rainRaw = readAverageADC(2, 15);
  float phVoltage = readStablePHVoltage(1, 30);

  soilPercent = getSoilPercent(soilRaw);
  soilStatus = getSoilStatusFromPercent(soilPercent);

  rainStatus = getRainStatus(rainRaw);

  phValue = calculatePH(phVoltage);
  phStatus = getPHStatus(phValue);

  ldrValue = digitalRead(LDR_PIN);
  dayNight = getDayNight(ldrValue);

  temperature = dht.readTemperature();
  humidity = dht.readHumidity();

  if (isnan(temperature) || isnan(humidity)) {
    temperature = 0;
    humidity = 0;
  }

  tempStatus = getTempStatus(temperature);
  humidityStatus = getHumidityStatus(humidity);

  if (Firebase.RTDB.getString(&fbdo, "/SmartFarm/mode")) {
    mode = fbdo.stringData();
  } else {
    mode = "auto";
  }

  if (mode == "manual") {
    if (Firebase.RTDB.getInt(&fbdo, "/SmartFarm/manual_motor")) {
      motorState = fbdo.intData();
    } else {
      motorState = 0;
    }
  } else {
    if (soilPercent < 70 && rainStatus == "No Rain") {
      motorState = 1;
    } else {
      motorState = 0;
    }
  }

  digitalWrite(RELAY_PIN, motorState ? LOW : HIGH);
  motorStatus = motorState ? "ON" : "OFF";

  FirebaseJson json;
  json.set("soil_percent", soilPercent);
  json.set("soil_status", soilStatus);
  json.set("rain", rainStatus);
  json.set("ph_value", phValue);
  json.set("ph_status", phStatus);
  json.set("temperature", temperature);
  json.set("temperature_status", tempStatus);
  json.set("humidity", humidity);
  json.set("humidity_status", humidityStatus);
  json.set("day_night", dayNight);
  json.set("motor", motorStatus);
  json.set("manual_motor", motorState);
  json.set("mode", mode);

  if (Firebase.RTDB.setJSON(&fbdo, "/SmartFarm", &json)) {
    Serial.println("Firebase WRITE SUCCESS");
  } else {
    Serial.println("Firebase WRITE FAILED");
    Serial.println(fbdo.errorReason());
  }

  Serial.println("====== SMART FARM ======");
  Serial.print("Soil %      : "); Serial.println(soilPercent);
  Serial.print("Rain        : "); Serial.println(rainStatus);
  Serial.print("pH          : "); Serial.println(phValue, 2);
  Serial.print("Temp        : "); Serial.println(temperature, 1);
  Serial.print("Humidity    : "); Serial.println(humidity, 1);
  Serial.print("Light       : "); Serial.println(dayNight);
  Serial.print("Motor       : "); Serial.println(motorStatus);
  Serial.println("========================");
  Serial.println();

  delay(5000);
}
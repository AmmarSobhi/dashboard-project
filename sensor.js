// ============================================
// MY REFRIGERATOR - IoT Sensor Manager
// ESP32/ESP8266 via MQTT (Paho MQTT Client)
// ============================================

class SensorManager {
  constructor() {
    this.client = null;
    this.connected = false;
    this.simulationInterval = null;
    this.onDataCallback = null;
    this.config = {
      broker: 'broker.emqx.io',
      port: 8084,         // WebSocket Secure port
      topic: 'fridge/sensor',
      clientId: 'fridge_web_' + Math.random().toString(16).substr(2, 8),
      useSimulation: true  // Set to false when real sensor is connected
    };
    this.data = {
      temperature: 2,
      humidity: 65,
      connected: false,
      lastUpdate: null
    };
  }

  // ===== CONNECT TO MQTT BROKER =====
  connect(config = {}) {
    this.config = { ...this.config, ...config };

    if (this.config.useSimulation) {
      this.startSimulation();
      return;
    }

    // Real MQTT connection via WebSocket
    if (typeof Paho === 'undefined') {
      console.warn('Paho MQTT library not loaded. Using simulation.');
      this.startSimulation();
      return;
    }

    try {
      this.client = new Paho.Client(
        this.config.broker,
        Number(this.config.port),
        '/mqtt',
        this.config.clientId
      );

      this.client.onConnectionLost = (res) => {
        console.log('MQTT Connection Lost:', res.errorMessage);
        this.connected = false;
        this.data.connected = false;
        this._notifyChange();
        // Auto-reconnect after 5 seconds
        setTimeout(() => this.connect(), 5000);
      };

      this.client.onMessageArrived = (msg) => {
        this._handleMessage(msg.payloadString, msg.destinationName);
      };

      this.client.connect({
        onSuccess: () => {
          console.log('✅ MQTT Connected to', this.config.broker);
          this.connected = true;
          this.data.connected = true;
          this.client.subscribe(this.config.topic + '/#');
          this._notifyChange();
        },
        onFailure: (err) => {
          console.error('❌ MQTT Connection Failed:', err.errorMessage);
          this.startSimulation(); // Fallback to simulation
        },
        useSSL: true,
        timeout: 10,
        keepAliveInterval: 30
      });
    } catch (e) {
      console.error('MQTT Error:', e);
      this.startSimulation();
    }
  }

  // ===== HANDLE INCOMING MQTT MESSAGE =====
  // Expected JSON payload from ESP32:
  // { "temperature": 2.5, "humidity": 65.3 }
  _handleMessage(payload, topic) {
    try {
      const parsed = JSON.parse(payload);
      if (parsed.temperature !== undefined) {
        this.data.temperature = parseFloat(parsed.temperature.toFixed(1));
      }
      if (parsed.humidity !== undefined) {
        this.data.humidity = parseFloat(parsed.humidity.toFixed(1));
      }
      this.data.lastUpdate = new Date().toISOString();
      this._notifyChange();

      // Save to DB
      updateSensorData({
        temperature: this.data.temperature,
        humidity: this.data.humidity,
        connected: true
      });
    } catch (e) {
      console.error('Failed to parse sensor message:', e);
    }
  }

  // ===== SIMULATION MODE =====
  // Simulates realistic fridge sensor data for demo/presentation
  startSimulation() {
    console.log('🔄 Running in simulation mode');
    this.connected = true;
    this.data.connected = true;
    this.data.temperature = 2;
    this.data.humidity = 65;

    let tempDrift = 0;
    let humDrift = 0;

    this.simulationInterval = setInterval(() => {
      // Simulate small fluctuations
      tempDrift += (Math.random() - 0.5) * 0.3;
      tempDrift = Math.max(-2, Math.min(2, tempDrift));

      humDrift += (Math.random() - 0.5) * 2;
      humDrift = Math.max(-10, Math.min(10, humDrift));

      this.data.temperature = parseFloat((2 + tempDrift).toFixed(1));
      this.data.humidity = parseFloat((65 + humDrift).toFixed(1));
      this.data.lastUpdate = new Date().toISOString();

      updateSensorData({
        temperature: this.data.temperature,
        humidity: this.data.humidity,
        connected: true
      });

      this._notifyChange();
    }, 3000); // Update every 3 seconds
  }

  stopSimulation() {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
    this.connected = false;
    this.data.connected = false;
    updateSensorData({ connected: false });
    this._notifyChange();
  }

  // ===== DISCONNECT =====
  disconnect() {
    this.stopSimulation();
    if (this.client && this.connected) {
      try { this.client.disconnect(); } catch (e) {}
    }
  }

  // ===== GET CURRENT DATA =====
  getData() {
    return { ...this.data };
  }

  // ===== REGISTER CALLBACK =====
  onData(callback) {
    this.onDataCallback = callback;
  }

  _notifyChange() {
    if (this.onDataCallback) {
      this.onDataCallback({ ...this.data });
    }
  }

  // ===== PUBLISH TO SENSOR (if needed) =====
  publish(topic, payload) {
    if (this.client && this.connected && !this.config.useSimulation) {
      const message = new Paho.Message(JSON.stringify(payload));
      message.destinationName = topic;
      this.client.send(message);
    }
  }

  // ===== GET STATUS LABEL =====
  getStatusLabel() {
    if (!this.data.connected) return 'Offline';
    if (this.config.useSimulation) return 'Simulation';
    return 'Live';
  }

  // ===== TEMP STATUS =====
  getTempStatus() {
    const t = this.data.temperature;
    if (t < 0) return { label: 'Too Cold', color: '#3b82f6' };
    if (t <= 4) return { label: 'Optimal', color: '#10b981' };
    if (t <= 8) return { label: 'Acceptable', color: '#f59e0b' };
    return { label: 'Too Warm', color: '#ef4444' };
  }
}

// ===== GLOBAL SENSOR INSTANCE =====
const sensor = new SensorManager();


// ===== ESP32 ARDUINO CODE (for reference) =====
// Paste this code to your ESP32 using Arduino IDE:
/*
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT22

const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* mqtt_server = "broker.emqx.io";
const int mqtt_port = 1883;
const char* topic = "fridge/sensor";

WiFiClient espClient;
PubSubClient client(espClient);
DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  dht.begin();
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) delay(500);
  client.setServer(mqtt_server, mqtt_port);
}

void loop() {
  if (!client.connected()) {
    while (!client.connect("ESP32_Fridge")) delay(5000);
  }
  client.loop();

  float h = dht.readHumidity();
  float t = dht.readTemperature();

  if (!isnan(h) && !isnan(t)) {
    String payload = "{\"temperature\":" + String(t,1) + ",\"humidity\":" + String(h,1) + "}";
    client.publish(topic, payload.c_str());
  }
  delay(3000);
}
*/

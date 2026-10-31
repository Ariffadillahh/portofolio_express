import mqtt from "mqtt";

const MQTT_BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://localhost:1883";
const client = mqtt.connect(MQTT_BROKER_URL);

client.on("connect", () => {
  console.log("📡 Connected to MQTT Broker (Publisher)");
});

client.on("error", (err: Error) => {
  console.error("❌ MQTT Connection Error:", err);
});

export const publishEmailQueue = (
  topic: string,
  message: object,
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(message);
    client.publish(topic, payload, { qos: 1 }, (error?: Error) => {
      if (error) {
        console.error(`Failed to publish message to topic ${topic}:`, error);
        return reject(error);
      }
      console.log(`✉️ Message published to topic: ${topic}`);
      resolve();
    });
  });
};

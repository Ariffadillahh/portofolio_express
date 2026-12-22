import mqtt from "mqtt";

const MQTT_BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://localhost:1883";
const APP_RELEASE_TOPIC = "portfolio/email/app-release";

const mqttClient = mqtt.connect(MQTT_BROKER_URL);

export async function sendReleaseEmail(params: {
  to: string[];
  version: string;
  notes?: string;
  installerUrl?: string;
}) {
  if (!params.to.length) return;

  mqttClient.publish(
    APP_RELEASE_TOPIC,
    JSON.stringify({
      emails: params.to,
      version: params.version,
      notes: params.notes ?? "",
      installerUrl: params.installerUrl,
    }),
  );
}

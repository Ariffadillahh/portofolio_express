import { publishEmailQueue } from "./mqtt.service";

export class ContactService {
  async sendContactMessage(name: string, senderEmail: string, message: string) {
    const topic = "portfolio/email/contact";

    const payload = {
      to: "fadilaharif99@gmail.com",
      replyTo: senderEmail,
      name,
      senderEmail,
      message,
    };

    await publishEmailQueue(topic, payload);

    return { message: "Pesan Anda berhasil dikirim!" };
  }
}

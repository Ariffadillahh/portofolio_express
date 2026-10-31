import mqtt from "mqtt";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import QRCode from "qrcode";

dotenv.config();

const MQTT_BROKER_URL = process.env.MQTT_BROKER_URL || "mqtt://localhost:1883";

const client = mqtt.connect(MQTT_BROKER_URL);

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 465,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const RESET_PASSWORD_TOPIC = "portfolio/email/reset-password";
const CONTACT_EMAIL_TOPIC = "portfolio/email/contact";

client.on("connect", () => {
  console.log("👷 MQTT Email Worker Connected & Ready");

  client.subscribe([RESET_PASSWORD_TOPIC, CONTACT_EMAIL_TOPIC], (err) => {
    if (err) {
      console.error("❌ Failed to subscribe to topics:", err);
    } else {
      console.log(
        `📥 Subscribed to topics: ${RESET_PASSWORD_TOPIC}, ${CONTACT_EMAIL_TOPIC}`,
      );
    }
  });
});

client.on("error", (error) => {
  console.error("❌ MQTT connection error:", error);
});

client.on("message", async (topic, message) => {
  try {
    const payload = JSON.parse(message.toString());

    if (topic === RESET_PASSWORD_TOPIC) {
      const { email, token } = payload;

      if (
        typeof email !== "string" ||
        typeof token !== "string" ||
        !email.trim() ||
        !token.trim()
      ) {
        throw new Error("Invalid reset password payload");
      }

      const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
      const resetUrl = new URL("/auth/reset-password", frontendUrl);
      resetUrl.searchParams.set("token", token);

      const resetLink = resetUrl.toString();

      const qrCodeBuffer = await QRCode.toBuffer(resetLink, {
        type: "png",
        width: 220,
        margin: 2,
        errorCorrectionLevel: "M",
      });

      console.log(`✉️ Processing reset password email for: ${email}`);

      await transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || "Arif Fadillah Wicaksono"}" <${process.env.SMTP_USER}>`,
        to: email,
        subject: "Atur Ulang Kata Sandi Akun Anda",
        html: `
          <!DOCTYPE html>
          <html lang="id">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Reset Password</title>
          </head>
          <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#333333;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:40px 10px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
                    <tr>
                      <td style="background-color:#0f172a;padding:30px;text-align:center;">
                        <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                          Portfolio Arif 
                        </h1>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:40px 30px;">
                        <h2 style="margin-top:0;font-size:20px;color:#1e293b;font-weight:600;">
                          Permintaan Atur Ulang Kata Sandi
                        </h2>
                        <p style="color:#475569;font-size:15px;line-height:1.6;margin-bottom:24px;">
                          Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda.
                          Silakan klik tombol di bawah ini untuk membuat kata sandi baru:
                        </p>
                        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 28px auto;">
                          <tr>
                            <td align="center" style="border-radius:8px;background-color:#2563eb;">
                              <a
                                href="${resetLink}"
                                target="_blank"
                                style="display:inline-block;padding:14px 28px;font-size:15px;color:#ffffff;font-weight:600;text-decoration:none;border-radius:8px;"
                              >
                                Reset Kata Sandi
                              </a>
                            </td>
                          </tr>
                        </table>
                        <div style="background-color:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;padding:20px;text-align:center;margin-bottom:24px;">
                          <p style="margin:0 0 16px 0;font-size:13px;color:#64748b;line-height:1.6;">
                            Atau scan QR code berikut untuk membuka halaman reset kata sandi:
                          </p>
                          <img
                            src="cid:reset-password-qr"
                            alt="QR Code Reset Password"
                            width="220"
                            height="220"
                            style="display:block;width:220px;height:220px;max-width:100%;margin:0 auto;border:0;"
                          />
                          <p style="margin:12px 0 0 0;font-size:12px;color:#64748b;line-height:1.5;">
                            QR code berisi tautan reset kata sandi dan hanya berlaku selama 15 menit.
                          </p>
                        </div>
                        <p style="color:#64748b;font-size:13px;line-height:1.6;margin:0;">
                          Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini.
                          Kata sandi Anda tidak akan berubah tanpa proses reset yang valid.
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <td style="background-color:#f8fafc;padding:20px 30px;text-align:center;border-top:1px solid #f1f5f9;">
                        <p style="margin:0;font-size:12px;color:#94a3b8;">
                          &copy; ${new Date().getFullYear()} Arif Fadillah Wicaksono. All rights reserved.
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
          </html>
        `,
        attachments: [
          {
            filename: "reset-password-qr.png",
            content: qrCodeBuffer,
            contentType: "image/png",
            cid: "reset-password-qr",
            contentDisposition: "inline",
          },
        ],
      });

      console.log(`✅ Reset password email successfully sent to: ${email}`);
    } else if (topic === CONTACT_EMAIL_TOPIC) {
      const { to, replyTo, name, senderEmail, message: userMessage } = payload;

      console.log(`✉️ Processing contact form email from: ${senderEmail}`);

      await transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || "Arif Portfolio Contact"}" <${process.env.SMTP_USER}>`,
        to: to || "fadilaharif99@gmail.com",
        replyTo: replyTo || senderEmail,
        subject: `New Portfolio Message from ${name}`,
        html: `
          <!DOCTYPE html>
          <html lang="id">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Pesan Portofolio Baru</title>
          </head>
          <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#333333;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:40px 10px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
                    <tr>
                      <td style="background-color:#0f172a;padding:30px;text-align:center;">
                        <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                          Portfolio Arif
                        </h1>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:40px 30px;">
                        <h2 style="margin-top:0;font-size:20px;color:#1e293b;font-weight:600;">
                          Pesan Baru dari Portofolio
                        </h2>
                        
                        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
                          <tr>
                            <td style="padding-bottom:12px;color:#64748b;font-size:14px;width:90px;">Nama:</td>
                            <td style="padding-bottom:12px;color:#1e293b;font-size:15px;font-weight:600;">${name}</td>
                          </tr>
                          <tr>
                            <td style="padding-bottom:12px;color:#64748b;font-size:14px;">Email:</td>
                            <td style="padding-bottom:12px;color:#2563eb;font-size:15px;font-weight:600;">${senderEmail}</td>
                          </tr>
                        </table>

                        <hr style="border:0;border-top:1px solid #e2e8f0;margin:20px 0;" />

                        <p style="color:#64748b;font-size:14px;margin-bottom:8px;">Isi Pesan:</p>
                        <div style="background-color:#f8fafc;border-left:4px solid #2563eb;padding:16px 20px;border-radius:6px;color:#334155;font-size:15px;line-height:1.6;white-space:pre-line;">
                          ${userMessage}
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td style="background-color:#f8fafc;padding:20px 30px;text-align:center;border-top:1px solid #f1f5f9;">
                        <p style="margin:0;font-size:12px;color:#94a3b8;">
                          &copy; ${new Date().getFullYear()} Arif Fadillah Wicaksono. All rights reserved.
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
          </html>
        `,
      });

      console.log(`✅ Contact message email successfully sent to: ${to}`);
    }
  } catch (error) {
    console.error("❌ Error sending email from MQTT queue:", error);
  }
});

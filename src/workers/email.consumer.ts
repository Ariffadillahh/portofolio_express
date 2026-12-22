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
const LICENSE_CREATED_TOPIC = "portfolio/email/license-created";
const LICENSE_REMINDER_TOPIC = "portfolio/email/license-reminder";
const APP_RELEASE_TOPIC = "portfolio/email/app-release";

client.on("connect", () => {
  console.log("👷 MQTT Email Worker Connected & Ready");

  client.subscribe(
    [
      RESET_PASSWORD_TOPIC,
      CONTACT_EMAIL_TOPIC,
      LICENSE_CREATED_TOPIC,
      LICENSE_REMINDER_TOPIC,
      APP_RELEASE_TOPIC,
    ],
    (err) => {
      if (err) {
        console.error("❌ Failed to subscribe to topics:", err);
      } else {
        console.log(
          `📥 Subscribed to topics: ${RESET_PASSWORD_TOPIC}, ${CONTACT_EMAIL_TOPIC}, ${LICENSE_CREATED_TOPIC}, ${LICENSE_REMINDER_TOPIC}, ${APP_RELEASE_TOPIC}`,
        );
      }
    },
  );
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
    } else if (topic === LICENSE_CREATED_TOPIC) {
      const {
        email,
        ownerName,
        code,
        type,
        durationMonths,
        maxDevices,
        notes,
      } = payload;

      if (
        typeof email !== "string" ||
        typeof code !== "string" ||
        !email.trim() ||
        !code.trim()
      ) {
        throw new Error("Invalid license created payload");
      }

      const baseUrl = (
        process.env.FRONTEND_URL || "http://localhost:3000"
      ).replace(/\/+$/, "");
      const downloadUrl = `${baseUrl}/music`;
      const durationLabel =
        type === "LIFETIME"
          ? "Selamanya (Lifetime)"
          : `${durationMonths ?? "-"} Bulan`;

      console.log(`✉️ Processing license email for: ${email} (${code})`);

      await transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || "RipsMusic License"}" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `Kode Lisensi RipsMusic Anda: ${code}`,
        html: `
          <!DOCTYPE html>
          <html lang="id">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Kode Lisensi RipsMusic</title>
          </head>
          <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#333333;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:40px 10px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
                    <tr>
                      <td style="background-color:#0f172a;padding:30px;text-align:center;">
                        <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                          RipsMusic
                        </h1>
                        <p style="color:#94a3b8;margin:6px 0 0 0;font-size:13px;">
                          Aktivasi Lisensi Aplikasi Desktop
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:36px 30px;">
                        <h2 style="margin-top:0;font-size:20px;color:#1e293b;font-weight:600;">
                          Halo, ${ownerName || "Pengguna RipsMusic"}!
                        </h2>
                        <p style="color:#475569;font-size:15px;line-height:1.6;margin-bottom:24px;">
                          Terima kasih! Lisensi <strong>RipsMusic</strong> Anda sudah berhasil dibuat dan siap diaktifkan.
                          Simpan kode lisensi berikut baik-baik:
                        </p>

                        <div style="background-color:#0f172a;border-radius:10px;padding:22px 16px;text-align:center;margin-bottom:28px;">
                          <p style="margin:0 0 8px 0;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#94a3b8;font-weight:600;">
                            KODE LISENSI ANDA
                          </p>
                          <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:24px;font-weight:700;letter-spacing:2px;color:#38bdf8;word-break:break-all;">
                            ${code}
                          </p>
                        </div>

                        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 28px auto;">
                          <tr>
                            <td align="center" style="border-radius:8px;background-color:#2563eb;">
                              <a
                                href="${downloadUrl}"
                                target="_blank"
                                style="display:inline-block;padding:14px 28px;font-size:15px;color:#ffffff;font-weight:600;text-decoration:none;border-radius:8px;"
                              >
                                Download RipsMusic
                              </a>
                            </td>
                          </tr>
                        </table>
                        <p style="text-align:center;color:#64748b;font-size:12px;margin:-18px 0 28px 0;">
                          Atau buka link: <a href="${downloadUrl}" target="_blank" style="color:#2563eb;text-decoration:none;">${downloadUrl}</a>
                        </p>

                        <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:18px 20px;margin-bottom:24px;">
                          <p style="margin:0 0 12px 0;font-size:13px;font-weight:700;color:#1e293b;text-transform:uppercase;letter-spacing:0.5px;">
                            Detail Lisensi
                          </p>
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;">
                            <tr>
                              <td style="padding:6px 0;color:#64748b;width:140px;">Tipe Lisensi</td>
                              <td style="padding:6px 0;color:#1e293b;font-weight:600;">${type}</td>
                            </tr>
                            <tr>
                              <td style="padding:6px 0;color:#64748b;">Durasi</td>
                              <td style="padding:6px 0;color:#1e293b;font-weight:600;">${durationLabel}</td>
                            </tr>
                            <tr>
                              <td style="padding:6px 0;color:#64748b;">Maks. Perangkat</td>
                              <td style="padding:6px 0;color:#1e293b;font-weight:600;">${maxDevices ?? 1} perangkat</td>
                            </tr>
                            <tr>
                              <td style="padding:6px 0;color:#64748b;">Status Awal</td>
                              <td style="padding:6px 0;color:#059669;font-weight:600;">Siap Diaktifkan (UNUSED)</td>
                            </tr>
                            ${
                              notes
                                ? `<tr>
                                    <td style="padding:6px 0;color:#64748b;vertical-align:top;">Catatan</td>
                                    <td style="padding:6px 0;color:#334155;">${notes}</td>
                                  </tr>`
                                : ""
                            }
                          </table>
                        </div>

                        <p style="color:#475569;font-size:13px;line-height:1.6;margin:0;">
                          <strong>Cara Aktivasi:</strong> Unduh dan buka aplikasi RipsMusic melalui tautan di atas, lalu masukkan kode lisensi pada menu aktivasi. Masa aktif lisensi langganan (<em>SUBSCRIPTION</em>) baru mulai dihitung saat pertama kali diaktifkan.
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
      });

      console.log(`✅ License email successfully sent to: ${email}`);
    } else if (topic === LICENSE_REMINDER_TOPIC) {
      const { email, ownerName, code, expiresAt } = payload;

      if (
        typeof email !== "string" ||
        typeof code !== "string" ||
        !email.trim() ||
        !code.trim()
      ) {
        throw new Error("Invalid license reminder payload");
      }

      const baseUrl = (
        process.env.FRONTEND_URL || "http://localhost:3000"
      ).replace(/\/+$/, "");
      const musicUrl = `${baseUrl}/music`;

      const formattedExpiry = expiresAt
        ? new Intl.DateTimeFormat("id-ID", {
            timeZone: "Asia/Jakarta",
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(expiresAt)) + " WIB"
        : "Besok";

      console.log(`✉️ Processing H-1 reminder email for: ${email} (${code})`);

      await transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || "RipsMusic License"}" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `Pengingat: Lisensi RipsMusic Anda Berakhir Besok`,
        html: `
          <!DOCTYPE html>
          <html lang="id">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Pengingat Lisensi RipsMusic</title>
          </head>
          <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#333333;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:40px 10px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
                    <tr>
                      <td style="background-color:#0f172a;padding:30px;text-align:center;">
                        <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                          RipsMusic
                        </h1>
                        <p style="color:#fbbf24;margin:6px 0 0 0;font-size:13px;font-weight:600;">
                          Pengingat Masa Aktif Lisensi (H-1)
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:36px 30px;">
                        <h2 style="margin-top:0;font-size:20px;color:#1e293b;font-weight:600;">
                          Halo, ${ownerName || "Pengguna RipsMusic"}!
                        </h2>
                        <p style="color:#475569;font-size:15px;line-height:1.6;margin-bottom:24px;">
                          Masa aktif lisensi langganan <strong>RipsMusic</strong> Anda akan berakhir besok pada:
                          <br />
                          <strong style="color:#dc2626;">${formattedExpiry}</strong>
                        </p>

                        <div style="background-color:#0f172a;border-radius:10px;padding:18px 16px;text-align:center;margin-bottom:24px;">
                          <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#94a3b8;font-weight:600;">
                            KODE LISENSI ANDA
                          </p>
                          <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:20px;font-weight:700;letter-spacing:2px;color:#38bdf8;word-break:break-all;">
                            ${code}
                          </p>
                        </div>

                        <p style="color:#475569;font-size:14px;line-height:1.6;margin-bottom:24px;">
                          Agar akses aplikasi tetap berjalan tanpa terputus, silakan perpanjang langganan Anda sebelum masa aktif berakhir.
                        </p>

                        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 12px auto;">
                          <tr>
                            <td align="center" style="border-radius:8px;background-color:#2563eb;">
                              <a
                                href="${musicUrl}"
                                target="_blank"
                                style="display:inline-block;padding:13px 26px;font-size:15px;color:#ffffff;font-weight:600;text-decoration:none;border-radius:8px;"
                              >
                                Buka Halaman RipsMusic
                              </a>
                            </td>
                          </tr>
                        </table>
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

      console.log(`✅ Reminder H-1 email successfully sent to: ${email}`);
    } else if (topic === APP_RELEASE_TOPIC) {
      const { emails, version, notes, installerUrl } = payload;

      if (
        !Array.isArray(emails) ||
        emails.length === 0 ||
        typeof version !== "string" ||
        !version.trim()
      ) {
        throw new Error("Invalid app release payload");
      }

      const validEmails = emails.filter(
        (e): e is string => typeof e === "string" && e.trim().length > 0,
      );
      if (!validEmails.length) return;

      const baseUrl = (
        process.env.FRONTEND_URL || "http://localhost:3000"
      ).replace(/\/+$/, "");
      const downloadUrl = installerUrl || `${baseUrl}/music`;
      const changelogHtml = notes
        ? notes
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n/g, "<br />")
        : "Pembaruan performa dan perbaikan bug.";

      console.log(
        `✉️ Processing app release v${version} email for ${validEmails.length} recipients`,
      );

      await transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || "RipsMusic Update"}" <${process.env.SMTP_USER}>`,
        to: process.env.SMTP_USER, // agar tidak ekspos email antar user
        bcc: validEmails,
        subject: `Update RipsMusic v${version} Sudah Tersedia!`,
        html: `
          <!DOCTYPE html>
          <html lang="id">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Update RipsMusic v${version}</title>
          </head>
          <body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#333333;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6f9;padding:40px 10px;">
              <tr>
                <td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
                    <tr>
                      <td style="background-color:#0f172a;padding:30px;text-align:center;">
                        <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                          RipsMusic
                        </h1>
                        <p style="color:#38bdf8;margin:6px 0 0 0;font-size:13px;font-weight:600;">
                          Pembaruan Aplikasi v${version}
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:36px 30px;">
                        <h2 style="margin-top:0;font-size:20px;color:#1e293b;font-weight:600;">
                          RipsMusic v${version} Telah Rilis!
                        </h2>
                        <p style="color:#475569;font-size:15px;line-height:1.6;margin-bottom:20px;">
                          Versi terbaru <strong>RipsMusic</strong> sudah tersedia. Anda bisa memperbarui langsung dari dalam aplikasi (menu <strong>Account → Pembaruan</strong>) atau mengunduh installer terbaru di bawah ini.
                        </p>

                        <div style="background-color:#f8fafc;border-left:4px solid #2563eb;padding:16px 20px;border-radius:6px;margin-bottom:24px;">
                          <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">
                            Apa yang baru di v${version}
                          </p>
                          <div style="color:#334155;font-size:14px;line-height:1.6;">
                            ${changelogHtml}
                          </div>
                        </div>

                        <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 12px auto;">
                          <tr>
                            <td align="center" style="border-radius:8px;background-color:#2563eb;">
                              <a
                                href="${downloadUrl}"
                                target="_blank"
                                style="display:inline-block;padding:13px 26px;font-size:15px;color:#ffffff;font-weight:600;text-decoration:none;border-radius:8px;"
                              >
                                Download RipsMusic v${version}
                              </a>
                            </td>
                          </tr>
                        </table>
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

      console.log(
        `✅ App release v${version} email sent to ${validEmails.length} recipients`,
      );
    }
  } catch (error) {
    console.error("❌ Error sending email from MQTT queue:", error);
  }
});

import cron from "node-cron";
import prisma from "../config/db.js";
import { publishEmailQueue } from "../services/mqtt.service.js";

export const LICENSE_REMINDER_TOPIC = "portfolio/email/license-reminder";

export async function cleanupExpiredTokens() {
  try {
    const result = await prisma.authentications.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });

    if (result.count > 0) {
      console.log(
        `🧹 [CLEANUP] Berhasil membersihkan ${result.count} refresh token kedaluwarsa.`,
      );
    }
  } catch (error) {
    console.error("[CLEANUP ERROR] Gagal menghapus token kedaluwarsa:", error);
  }
}

function getTomorrowRangeWIB() {
  const now = new Date();
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const nowWib = new Date(now.getTime() + wibOffsetMs);

  const year = nowWib.getUTCFullYear();
  const month = nowWib.getUTCMonth();
  const date = nowWib.getUTCDate() + 1;

  const startTomorrowUtc = new Date(
    Date.UTC(year, month, date, 0, 0, 0, 0) - wibOffsetMs,
  );
  const endTomorrowUtc = new Date(
    Date.UTC(year, month, date, 23, 59, 59, 999) - wibOffsetMs,
  );

  return { startTomorrowUtc, endTomorrowUtc };
}

export async function sendLicenseExpiryReminders() {
  try {
    const { startTomorrowUtc, endTomorrowUtc } = getTomorrowRangeWIB();

    const expiringLicenses = await prisma.license.findMany({
      where: {
        type: "SUBSCRIPTION",
        status: "ACTIVE",
        ownerEmail: { not: null },
        expiresAt: {
          gte: startTomorrowUtc,
          lte: endTomorrowUtc,
        },
      },
      include: {
        logs: {
          where: {
            action: "REMINDER_H1",
            createdAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
            },
          },
          take: 1,
        },
      },
    });

    let sentCount = 0;

    for (const license of expiringLicenses) {
      if (!license.ownerEmail?.trim()) continue;
      if (license.logs.length > 0) continue;

      await publishEmailQueue(LICENSE_REMINDER_TOPIC, {
        email: license.ownerEmail.trim(),
        ownerName: license.ownerName || "Pengguna RipsMusic",
        code: license.code,
        expiresAt: license.expiresAt?.toISOString(),
        durationMonths: license.durationMonths,
      });

      await prisma.licenseLog.create({
        data: {
          licenseId: license.id,
          action: "REMINDER_H1",
          detail: `Reminder H-1 dikirim ke ${license.ownerEmail.trim()}`,
        },
      });

      sentCount++;
    }

    if (sentCount > 0) {
      console.log(
        `📧 [REMINDER] Berhasil mem-publish ${sentCount} email reminder H-1 lisensi.`,
      );
    }
  } catch (error) {
    console.error("[REMINDER ERROR] Gagal mengirim reminder lisensi:", error);
  }
}

export function initCronJobs() {
  cleanupExpiredTokens();

  cron.schedule(
    "0 0 * * *",
    async () => {
      console.log("[CRON] Menjalankan pembersihan rutin tengah malam...");
      await cleanupExpiredTokens();
    },
    { timezone: "Asia/Jakarta" },
  );

  cron.schedule(
    "0 9 * * *",
    async () => {
      console.log("[CRON] Mengecek lisensi yang akan berakhir besok (H-1)...");
      await sendLicenseExpiryReminders();
    },
    { timezone: "Asia/Jakarta" },
  );
}

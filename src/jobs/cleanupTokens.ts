import cron from "node-cron";
import prisma from "../config/db.js";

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

export function initCronJobs() {
  cleanupExpiredTokens();

  cron.schedule("0 0 * * *", async () => {
    console.log("[CRON] Menjalankan pembersihan rutin tengah malam...");
    await cleanupExpiredTokens();
  });
}

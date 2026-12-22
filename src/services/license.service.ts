import { LicenseStatus, LicenseType } from "@prisma/client";
import { licenseRepository } from "../repositories/license.repository";
import {
  calcExpiryEndOfDayWIB,
  generateLicenseCode,
  signLicense,
} from "../config/licenseCrypto";
import { publishEmailQueue } from "./mqtt.service";

export const LICENSE_CREATED_TOPIC = "portfolio/email/license-created";

export const licenseService = {
  async create(
    input: {
      code?: string;
      type: LicenseType;
      durationMonths?: number;
      maxDevices?: number;
      ownerEmail?: string;
      ownerName?: string;
      ownerContact?: string;
      notes?: string;
    },
    adminId?: string,
  ) {
    if (
      input.type === "SUBSCRIPTION" &&
      (!input.durationMonths || input.durationMonths < 1)
    ) {
      throw Object.assign(
        new Error("durationMonths wajib diisi >= 1 untuk SUBSCRIPTION"),
        {
          status: 400,
        },
      );
    }

    const code = input.code?.trim().toUpperCase() || generateLicenseCode();
    const existing = await licenseRepository.findByCode(code);
    if (existing) {
      throw Object.assign(new Error("Kode lisensi sudah digunakan"), {
        status: 409,
      });
    }

    const license = await licenseRepository.create({
      code,
      type: input.type,
      durationMonths: input.type === "LIFETIME" ? null : input.durationMonths,
      maxDevices: input.maxDevices ?? 1,
      ownerEmail: input.ownerEmail,
      ownerName: input.ownerName,
      ownerContact: input.ownerContact,
      notes: input.notes,
      createdBy: adminId ? { connect: { id: adminId } } : undefined,
    });

    await licenseRepository.createLog({
      licenseId: license.id,
      adminId,
      action: "CREATE",
      detail: `type=${license.type}, duration=${license.durationMonths ?? "LIFETIME"}`,
    });

    if (license.ownerEmail?.trim()) {
      publishEmailQueue(LICENSE_CREATED_TOPIC, {
        email: license.ownerEmail.trim(),
        ownerName: license.ownerName || "Pengguna RipsMusic",
        code: license.code,
        type: license.type,
        durationMonths: license.durationMonths,
        maxDevices: license.maxDevices,
        notes: license.notes,
      }).catch((err) => {
        console.error("❌ Gagal publish email lisensi ke MQTT:", err);
      });
    }

    return license;
  },

  // 2. READ
  async getAll(query: {
    status?: LicenseStatus;
    type?: LicenseType;
    search?: string;
  }) {
    return licenseRepository.findAll(query);
  },

  async getById(id: string) {
    const license = await licenseRepository.findById(id);
    if (!license)
      throw Object.assign(new Error("Lisensi tidak ditemukan"), {
        status: 404,
      });
    return license;
  },

  async update(
    id: string,
    input: {
      maxDevices?: number;
      ownerEmail?: string;
      ownerName?: string;
      ownerContact?: string;
      notes?: string;
    },
    adminId?: string,
  ) {
    await this.getById(id);
    const updated = await licenseRepository.update(id, input);
    await licenseRepository.createLog({
      licenseId: id,
      adminId,
      action: "UPDATE",
      detail: JSON.stringify(input),
    });
    return updated;
  },

  // 4. DELETE
  async remove(id: string, adminId?: string) {
    await this.getById(id);
    await licenseRepository.delete(id);
    return { deleted: true, id, deletedBy: adminId };
  },

  async extend(id: string, months: number, adminId?: string) {
    if (!months || months < 1) {
      throw Object.assign(new Error("months minimal 1"), { status: 400 });
    }
    const license = await this.getById(id);
    if (license.type === "LIFETIME") {
      throw Object.assign(
        new Error("Lisensi LIFETIME tidak perlu diperpanjang"),
        { status: 400 },
      );
    }

    const now = new Date();
    const base =
      license.expiresAt && license.expiresAt > now ? license.expiresAt : now;
    const newExpiry = calcExpiryEndOfDayWIB(months, base);

    const updated = await licenseRepository.update(id, {
      expiresAt: newExpiry,
      status: license.status === "REVOKED" ? "REVOKED" : "ACTIVE",
    });

    await licenseRepository.createLog({
      licenseId: id,
      adminId,
      action: "EXTEND",
      detail: `+${months} bulan -> ${newExpiry.toISOString()}`,
    });

    return updated;
  },

  async revoke(id: string, reason?: string, adminId?: string) {
    await this.getById(id);
    const updated = await licenseRepository.update(id, {
      status: "REVOKED",
      revokedAt: new Date(),
      revokedReason: reason ?? "Dicabut oleh admin",
      revokedBy: adminId ? { connect: { id: adminId } } : undefined,
    });

    await licenseRepository.createLog({
      licenseId: id,
      adminId,
      action: "REVOKE",
      detail: reason ?? "Dicabut oleh admin",
    });

    return updated;
  },

  async unrevoke(id: string, adminId?: string) {
    const license = await this.getById(id);
    const now = new Date();
    let nextStatus: LicenseStatus = "ACTIVE";
    if (!license.activatedAt) nextStatus = "UNUSED";
    else if (
      license.type === "SUBSCRIPTION" &&
      license.expiresAt &&
      license.expiresAt < now
    ) {
      nextStatus = "EXPIRED";
    }

    const updated = await licenseRepository.update(id, {
      status: nextStatus,
      revokedAt: null,
      revokedReason: null,
      revokedBy: { disconnect: true },
    });

    await licenseRepository.createLog({
      licenseId: id,
      adminId,
      action: "UNREVOKE",
      detail: `restore -> ${nextStatus}`,
    });

    return updated;
  },

  async redeem(input: {
    code: string;
    deviceId: string;
    deviceName?: string;
    appVer?: string;
    ip?: string;
  }) {
    const license = await licenseRepository.findByCode(input.code);
    if (!license) {
      throw Object.assign(new Error("Kode lisensi tidak ditemukan"), {
        status: 404,
      });
    }

    if (license.status === "REVOKED") {
      throw Object.assign(new Error("Lisensi ini telah dicabut (REVOKED)"), {
        status: 403,
      });
    }

    const now = new Date();

    const knownDevice = license.devices.find(
      (d) => d.deviceId === input.deviceId,
    );
    if (!knownDevice && license.devices.length >= license.maxDevices) {
      throw Object.assign(
        new Error("Kode sudah mencapai batas maksimal perangkat"),
        { status: 403 },
      );
    }

    let status = license.status;
    let activatedAt = license.activatedAt;
    let expiresAt = license.expiresAt;

    // Aktivasi pertama kali
    if (status === "UNUSED") {
      activatedAt = now;
      status = "ACTIVE";
      if (license.type === "SUBSCRIPTION" && license.durationMonths) {
        expiresAt = calcExpiryEndOfDayWIB(license.durationMonths, now);
      }
      await licenseRepository.update(license.id, {
        status,
        activatedAt,
        expiresAt,
      });
    }

    // Cek expired (untuk subscription)
    if (license.type === "SUBSCRIPTION" && expiresAt && now > expiresAt) {
      status = "EXPIRED";
      await licenseRepository.update(license.id, { status: "EXPIRED" });
      throw Object.assign(new Error("Masa aktif lisensi sudah berakhir"), {
        status: 403,
      });
    }

    await licenseRepository.upsertDevice({
      licenseId: license.id,
      deviceId: input.deviceId,
      deviceName: input.deviceName,
      lastAppVer: input.appVer,
      lastIp: input.ip,
    });

    await licenseRepository.createLog({
      licenseId: license.id,
      action: "REDEEM",
      detail: `device=${input.deviceId} (${input.deviceName ?? "-"})`,
    });

    return signLicense({
      licenseId: license.id,
      code: license.code,
      deviceId: input.deviceId,
      type: license.type,
      status,
      expiresAt: expiresAt ? Math.floor(expiresAt.getTime() / 1000) : null,
      issuedAt: Math.floor(now.getTime() / 1000),
    });
  },

  async verify(input: {
    code: string;
    deviceId: string;
    appVer?: string;
    ip?: string;
  }) {
    const license = await licenseRepository.findByCode(input.code);
    if (!license) {
      throw Object.assign(new Error("Kode lisensi tidak ditemukan"), {
        status: 404,
      });
    }

    const now = new Date();
    let status = license.status;

    const knownDevice = license.devices.find(
      (d) => d.deviceId === input.deviceId,
    );
    if (!knownDevice) {
      throw Object.assign(
        new Error("Perangkat tidak terdaftar untuk kode lisensi ini"),
        { status: 403 },
      );
    }

    if (
      license.type === "SUBSCRIPTION" &&
      status === "ACTIVE" &&
      license.expiresAt &&
      now > license.expiresAt
    ) {
      status = "EXPIRED";
      await licenseRepository.update(license.id, { status: "EXPIRED" });
    }

    await licenseRepository.upsertDevice({
      licenseId: license.id,
      deviceId: input.deviceId,
      lastAppVer: input.appVer,
      lastIp: input.ip,
    });

    return signLicense({
      licenseId: license.id,
      code: license.code,
      deviceId: input.deviceId,
      type: license.type,
      status,
      expiresAt: license.expiresAt
        ? Math.floor(license.expiresAt.getTime() / 1000)
        : null,
      issuedAt: Math.floor(now.getTime() / 1000),
    });
  },
};

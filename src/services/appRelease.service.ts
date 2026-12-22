import crypto from "crypto";
import { NtExecutable, NtExecutableResource, Resource } from "resedit";
import { signUpdate } from "../config/licenseCrypto.js";
import { deleteFromSupabase, uploadToSupabase } from "../config/supabase.js";
import { appReleaseRepository } from "../repositories/appRelease.repository.js";
import { sendReleaseEmail } from "../utils/mailer.js";

function getExeVersion(buffer: Buffer): string | null {
  try {
    const exe = NtExecutable.from(buffer);
    const res = NtExecutableResource.from(exe);
    const viList = Resource.VersionInfo.fromEntries(res.entries);

    if (!viList.length) return null;

    const { productVersionMS, productVersionLS } = viList[0].fixedInfo;
    const major = productVersionMS >>> 16;
    const minor = productVersionMS & 0xffff;
    const patch = productVersionLS >>> 16;

    return `${major}.${minor}.${patch}`;
  } catch (err) {
    console.warn("⚠️ Gagal membaca versi dari metadata .exe:", err);
    return null;
  }
}

export const appReleaseService = {
  async getLatestUpdate(platform = "windows") {
    const release = await appReleaseRepository.findLatestActive(platform);
    if (!release) return null;

    return {
      version: release.version,
      notes: release.notes,
      url: release.url,
      sha256: release.sha256,
      signature: release.signature,
    };
  },

  async getLatestDownload(platform = "windows") {
    const release = await appReleaseRepository.findLatestActive(platform);
    if (!release) return null;

    return {
      version: release.version,
      notes: release.notes,
      installerUrl: release.installerUrl,
      installerSize: release.installerSize,
      exeUrl: release.url,
      fileSize: release.fileSize,
    };
  },

  async getLatestSetupDownload(platform = "windows") {
    const [latestSetup, latestRelease] = await Promise.all([
      appReleaseRepository.findLatestActiveSetup(platform),
      appReleaseRepository.findLatestActive(platform),
    ]);

    if (!latestSetup) return null;

    const hasNewerPatch =
      latestRelease && latestRelease.version !== latestSetup.version;

    return {
      version: latestSetup.version,
      notes: latestSetup.notes,
      installerUrl: latestSetup.installerUrl,
      installerSize: latestSetup.installerSize,
      latestPatch: hasNewerPatch
        ? {
            version: latestRelease.version,
            notes: latestRelease.notes,
            exeUrl: latestRelease.url,
            fileSize: latestRelease.fileSize,
          }
        : null,
    };
  },

  async getAll(query: { platform?: string; isActive?: string }) {
    const isActive =
      query.isActive === "true"
        ? true
        : query.isActive === "false"
          ? false
          : undefined;

    return appReleaseRepository.findAll({
      platform: query.platform,
      isActive,
    });
  },

  async getById(id: string) {
    const release = await appReleaseRepository.findById(id);
    if (!release) {
      throw Object.assign(new Error("Rilis tidak ditemukan"), { status: 404 });
    }
    return release;
  },

  async create(
    input: {
      platform?: string;
      version?: string;
      notes?: string;
      isActive?: boolean;
      notifyOwners?: boolean;
      fileBuffer: Buffer;
      fileSize?: number;
      installerBuffer?: Buffer;
      installerSize?: number;
    },
    adminId?: string,
  ) {
    const platform = (input.platform || "windows").trim().toLowerCase();
    const inputVersion = (input.version || "").trim().replace(/^v/i, "");

    const exeVersion =
      platform === "windows" ? getExeVersion(input.fileBuffer) : null;

    if (exeVersion && inputVersion && exeVersion !== inputVersion) {
      throw Object.assign(
        new Error(
          `Versi tidak cocok: input "${inputVersion}", tetapi versi di dalam file .exe adalah "${exeVersion}"`,
        ),
        { status: 400 },
      );
    }

    const version = inputVersion || exeVersion;
    if (!version) {
      throw Object.assign(
        new Error(
          "version wajib diisi (atau gagal membaca versi dari metadata .exe)",
        ),
        { status: 400 },
      );
    }

    const existing = await appReleaseRepository.findByPlatformAndVersion(
      platform,
      version,
    );
    if (existing) {
      throw Object.assign(
        new Error(`Rilis ${platform} versi ${version} sudah ada`),
        { status: 409 },
      );
    }

    const sha256 = crypto
      .createHash("sha256")
      .update(input.fileBuffer)
      .digest("hex");

    const signature = signUpdate(version, sha256);

    const exePath = `releases/RipsMusic-${platform}-${version}.exe`;
    const uploadRes = await uploadToSupabase(
      input.fileBuffer,
      exePath,
      "application/octet-stream",
    );

    let installerUrl: string | null = null;
    let installerPublicId: string | null = null;
    if (input.installerBuffer) {
      const installerPath = `releases/RipsMusic-Setup-${platform}-${version}.exe`;
      const installerRes = await uploadToSupabase(
        input.installerBuffer,
        installerPath,
        "application/octet-stream",
      );
      installerUrl = installerRes.url;
      installerPublicId = installerRes.path;
    }

    const created = await appReleaseRepository.create({
      platform,
      version,
      notes: input.notes ?? "",
      url: uploadRes.url,
      publicId: uploadRes.path,
      sha256,
      signature,
      fileSize: input.fileSize ?? null,
      installerUrl,
      installerPublicId,
      installerSize: input.installerSize ?? null,
      isActive: input.isActive ?? true,
      createdById: adminId,
    });

    if (created.isActive && input.notifyOwners !== false) {
      appReleaseRepository
        .findAllOwnerEmails()
        .then((emails) => {
          if (!emails.length) return;
          return sendReleaseEmail({
            to: emails,
            version: created.version,
            notes: created.notes,
            installerUrl: created.installerUrl || created.url,
          });
        })
        .catch((err) => {
          console.error("⚠️ Gagal mengirim email notifikasi rilis:", err);
        });
    }

    return created;
  },

  async update(
    id: string,
    input: {
      notes?: string;
      isActive?: boolean;
    },
  ) {
    await this.getById(id);
    return appReleaseRepository.update(id, {
      notes: input.notes,
      isActive: input.isActive,
    });
  },

  async remove(id: string) {
    const release = await this.getById(id);

    if (release.publicId) {
      await deleteFromSupabase(release.publicId).catch((err) => {
        console.error("⚠️ Gagal hapus file exe di Supabase:", err);
      });
    }
    if (release.installerPublicId) {
      await deleteFromSupabase(release.installerPublicId).catch((err) => {
        console.error("⚠️ Gagal hapus file installer di Supabase:", err);
      });
    }

    await appReleaseRepository.delete(id);
    return { deleted: true, id };
  },
};

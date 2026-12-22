import crypto from "crypto";

function getPrivateKey() {
  const b64 = process.env.LICENSE_PRIVATE_KEY;
  if (!b64) throw new Error("LICENSE_PRIVATE_KEY belum diset di .env");
  return crypto.createPrivateKey({
    key: Buffer.from(b64, "base64"),
    format: "der",
    type: "pkcs8",
  });
}

export interface SignedLicensePayload {
  licenseId: string;
  code: string;
  deviceId: string;
  type: "SUBSCRIPTION" | "LIFETIME";
  status: "UNUSED" | "ACTIVE" | "EXPIRED" | "REVOKED";
  expiresAt: number | null;
  issuedAt: number;
}

export function signLicense(payload: SignedLicensePayload) {
  const payload_json = JSON.stringify(payload);
  const signature = crypto
    .sign(null, Buffer.from(payload_json, "utf8"), getPrivateKey())
    .toString("base64");

  return { payload_json, signature };
}

export function generateLicenseCode(prefix = "RIPS"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = () =>
    Array.from({ length: 4 }, () => chars[crypto.randomInt(chars.length)]).join(
      "",
    );
  return `${prefix}-${part()}-${part()}-${part()}`;
}

export function calcExpiryEndOfDayWIB(
  months: number,
  baseDate = new Date(),
): Date {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wib = new Date(baseDate.getTime() + wibOffsetMs);
  wib.setUTCMonth(wib.getUTCMonth() + months);
  wib.setUTCHours(23, 59, 59, 999);
  return new Date(wib.getTime() - wibOffsetMs);
}

export function signUpdate(version: string, sha256: string): string {
  const message = `rips-update-v1\n${version}\n${sha256}`;
  return crypto
    .sign(null, Buffer.from(message, "utf8"), getPrivateKey())
    .toString("base64");
}

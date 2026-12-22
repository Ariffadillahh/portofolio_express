import { Prisma } from "@prisma/client";
import prisma from "../config/db.js";

export const appReleaseRepository = {
  create(data: Prisma.AppReleaseCreateInput) {
    return prisma.appRelease.create({ data });
  },

  findAll(params: { platform?: string; isActive?: boolean }) {
    const where: Prisma.AppReleaseWhereInput = {};
    if (params.platform) where.platform = params.platform.toLowerCase();
    if (typeof params.isActive === "boolean") where.isActive = params.isActive;

    return prisma.appRelease.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id: string) {
    return prisma.appRelease.findUnique({ where: { id } });
  },

  findByPlatformAndVersion(platform: string, version: string) {
    return prisma.appRelease.findUnique({
      where: {
        platform_version: {
          platform: platform.toLowerCase(),
          version: version.trim(),
        },
      },
    });
  },

  findLatestActive(platform: string) {
    return prisma.appRelease.findFirst({
      where: {
        platform: platform.toLowerCase(),
        isActive: true,
      },
      orderBy: { createdAt: "desc" },
    });
  },

  findLatestActiveSetup(platform: string) {
    return prisma.appRelease.findFirst({
      where: {
        platform: platform.toLowerCase(),
        isActive: true,
        installerUrl: { not: null },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  update(id: string, data: Prisma.AppReleaseUpdateInput) {
    return prisma.appRelease.update({ where: { id }, data });
  },

  delete(id: string) {
    return prisma.appRelease.delete({ where: { id } });
  },

  async findAllOwnerEmails(): Promise<string[]> {
    const licenses = await prisma.license.findMany({
      where: {
        ownerEmail: { not: null },
        status: { not: "REVOKED" },
      },
      select: { ownerEmail: true },
      distinct: ["ownerEmail"],
    });

    return licenses
      .map((l) => l.ownerEmail?.trim().toLowerCase())
      .filter((email): email is string => Boolean(email));
  },
};

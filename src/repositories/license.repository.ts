import { LicenseStatus, LicenseType, Prisma } from "@prisma/client";
import prisma from "../config/db";

export const licenseRepository = {
  create(data: Prisma.LicenseCreateInput) {
    return prisma.license.create({ data });
  },

  findAll(params: {
    status?: LicenseStatus;
    type?: LicenseType;
    search?: string;
  }) {
    const where: Prisma.LicenseWhereInput = {};
    if (params.status) where.status = params.status;
    if (params.type) where.type = params.type;
    if (params.search) {
      where.OR = [
        { code: { contains: params.search, mode: "insensitive" } },
        { ownerName: { contains: params.search, mode: "insensitive" } },
        { ownerEmail: { contains: params.search, mode: "insensitive" } },
      ];
    }

    return prisma.license.findMany({
      where,
      include: { devices: true, _count: { select: { logs: true } } },
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id: string) {
    return prisma.license.findUnique({
      where: { id },
      include: {
        devices: true,
        logs: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });
  },

  findByCode(code: string) {
    return prisma.license.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: { devices: true },
    });
  },

  update(id: string, data: Prisma.LicenseUpdateInput) {
    return prisma.license.update({ where: { id }, data });
  },

  delete(id: string) {
    return prisma.license.delete({ where: { id } });
  },

  upsertDevice(data: {
    licenseId: string;
    deviceId: string;
    deviceName?: string;
    lastAppVer?: string;
    lastIp?: string;
  }) {
    return prisma.licenseDevice.upsert({
      where: {
        licenseId_deviceId: {
          licenseId: data.licenseId,
          deviceId: data.deviceId,
        },
      },
      create: data,
      update: {
        deviceName: data.deviceName,
        lastAppVer: data.lastAppVer,
        lastIp: data.lastIp,
        lastVerifyAt: new Date(),
      },
    });
  },

  createLog(data: {
    licenseId: string;
    adminId?: string;
    action: string;
    detail?: string;
  }) {
    return prisma.licenseLog.create({ data });
  },
};

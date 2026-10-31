import prisma from "../config/db.js";
import { Resume } from "@prisma/client";

export class CvRepository {
  async findAll(): Promise<Resume[]> {
    return prisma.resume.findMany({
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(id: string): Promise<Resume | null> {
    return prisma.resume.findUnique({
      where: { id },
    });
  }

  async create(data: {
    title: string;
    driveLink: string;
    isActive?: boolean;
  }): Promise<Resume> {
    return prisma.resume.create({
      data,
    });
  }

  async delete(id: string): Promise<Resume> {
    return prisma.resume.delete({
      where: { id },
    });
  }
}

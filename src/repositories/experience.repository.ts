import prisma from "../config/db.js";
import {
  Experience,
  ExperienceImage,
  ExperienceCategory,
  Prisma,
} from "@prisma/client";

export interface GetExperiencesParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: ExperienceCategory;
}

export class ExperienceRepository {
  async findAll(params: GetExperiencesParams) {
    const { page = 1, limit = 10, search, category } = params;
    const skip = (page - 1) * limit;

    const where: Prisma.ExperienceWhereInput = {
      ...(category && { category }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { company: { contains: search, mode: "insensitive" } },
          { role: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const [experiences, total] = await Promise.all([
      prisma.experience.findMany({
        where,
        include: { images: { orderBy: { order: "asc" } } },
        orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
        skip,
        take: limit,
      }),
      prisma.experience.count({ where }),
    ]);

    return {
      experiences,
      pagination: {
        totalData: total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        limit,
      },
    };
  }

  async findById(
    id: string,
  ): Promise<(Experience & { images: ExperienceImage[] }) | null> {
    return prisma.experience.findUnique({
      where: { id },
      include: { images: { orderBy: { order: "asc" } } },
    });
  }

  async create(data: {
    title: string;
    role?: string;
    company?: string;
    category: ExperienceCategory;
    description: string;
    startDate: Date;
    endDate?: Date;
    isCurrent?: boolean;
    caption?: string;
    images?: { imageUrl: string; publicId: string }[];
  }): Promise<Experience & { images: ExperienceImage[] }> {
    const { images, ...experienceData } = data;

    const formattedImages = images?.map((img, index) => ({
      ...img,
      order: index,
    }));

    return prisma.experience.create({
      data: {
        ...experienceData,
        images:
          formattedImages && formattedImages.length > 0
            ? { createMany: { data: formattedImages } }
            : undefined,
      },
      include: { images: { orderBy: { order: "asc" } } },
    });
  }

  async update(
    id: string,
    data: Partial<{
      title: string;
      role?: string;
      company?: string;
      category: ExperienceCategory;
      description: string;
      startDate: Date;
      endDate?: Date | null;
      isCurrent?: boolean;
      caption?: string;
    }>,
  ): Promise<Experience & { images: ExperienceImage[] }> {
    return prisma.experience.update({
      where: { id },
      data,
      include: { images: { orderBy: { order: "asc" } } },
    });
  }

  async addImages(
    experienceId: string,
    images: { imageUrl: string; publicId: string }[],
  ) {
    const lastImage = await prisma.experienceImage.findFirst({
      where: { experienceId },
      orderBy: { order: "desc" },
    });

    const startOrder = lastImage ? lastImage.order + 1 : 0;

    return prisma.experienceImage.createMany({
      data: images.map((img, index) => ({
        ...img,
        experienceId,
        order: startOrder + index,
      })),
    });
  }

  async updateImagesOrder(imageOrders: { id: string; order: number }[]) {
    return prisma.$transaction(
      imageOrders.map((item) =>
        prisma.experienceImage.update({
          where: { id: item.id },
          data: { order: item.order },
        }),
      ),
    );
  }

  async findImageById(imageId: string): Promise<ExperienceImage | null> {
    return prisma.experienceImage.findUnique({ where: { id: imageId } });
  }

  async deleteImage(imageId: string) {
    return prisma.experienceImage.delete({ where: { id: imageId } });
  }

  async delete(id: string): Promise<Experience> {
    return prisma.experience.delete({ where: { id } });
  }
}

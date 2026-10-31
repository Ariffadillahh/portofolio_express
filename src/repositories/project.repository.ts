import prisma from "../config/db.js";
import { Project, ProjectImage, ProjectStatus, Prisma } from "@prisma/client";

export interface GetProjectsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ProjectStatus;
  isPublished?: boolean;
}

export class ProjectRepository {
  async findAll(params: GetProjectsParams) {
    const { page = 1, limit = 10, search, status, isPublished } = params;
    const skip = (page - 1) * limit;

    const where: Prisma.ProjectWhereInput = {
      ...(isPublished !== undefined && { isPublished }),
      ...(status && { status }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { techStack: { hasSome: [search] } },
        ],
      }),
    };

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          images: {
            orderBy: { order: "asc" },
            take: 1,
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.project.count({ where }),
    ]);

    return {
      projects,
      pagination: {
        totalData: total,
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        limit,
      },
    };
  }

  async findById(id: string) {
    return prisma.project.findUnique({
      where: { id },
      include: {
        images: {
          orderBy: { order: "asc" },
        },
      },
    });
  }

  async create(data: {
    title: string;
    tagline?: string;
    description: string;
    techStack: string[];
    githubUrl?: string;
    previewUrl?: string;
    startDate?: Date;
    endDate?: Date;
    status?: ProjectStatus;
    isPublished?: boolean;
    images?: { imageUrl: string; publicId: string }[];
  }): Promise<Project & { images: ProjectImage[] }> {
    const { images, ...projectData } = data;

    // Menentukan nilai order awal (0, 1, 2, dst) untuk gambar baru saat membuat project
    const formattedImages = images?.map((img, index) => ({
      ...img,
      order: index,
    }));

    return prisma.project.create({
      data: {
        ...projectData,
        images:
          formattedImages && formattedImages.length > 0
            ? {
                createMany: {
                  data: formattedImages,
                },
              }
            : undefined,
      },
      include: {
        images: {
          orderBy: { order: "asc" },
        },
      },
    });
  }

  async update(
    id: string,
    data: Partial<{
      title: string;
      tagline?: string;
      description: string;
      techStack: string[];
      githubUrl?: string;
      previewUrl?: string;
      startDate?: Date | null;
      endDate?: Date | null;
      status?: ProjectStatus;
      isPublished?: boolean;
    }>,
  ): Promise<Project & { images: ProjectImage[] }> {
    return prisma.project.update({
      where: { id },
      data,
      include: {
        images: {
          orderBy: { order: "asc" },
        },
      },
    });
  }

  async addImages(
    projectId: string,
    images: { imageUrl: string; publicId: string }[],
  ) {
    const lastImage = await prisma.projectImage.findFirst({
      where: { projectId },
      orderBy: { order: "desc" },
    });

    const startOrder = lastImage ? lastImage.order + 1 : 0;

    const formattedImages = images.map((img, index) => ({
      ...img,
      projectId,
      order: startOrder + index,
    }));

    return prisma.projectImage.createMany({
      data: formattedImages,
    });
  }

  async updateImagesOrder(imageOrders: { id: string; order: number }[]) {
    const transactions = imageOrders.map((item) =>
      prisma.projectImage.update({
        where: { id: item.id },
        data: { order: item.order },
      }),
    );

    return prisma.$transaction(transactions);
  }

  async findImageById(imageId: string): Promise<ProjectImage | null> {
    return prisma.projectImage.findUnique({
      where: { id: imageId },
    });
  }

  async deleteImage(imageId: string) {
    return prisma.projectImage.delete({
      where: { id: imageId },
    });
  }

  async delete(id: string): Promise<Project> {
    return prisma.project.delete({
      where: { id },
    });
  }
}

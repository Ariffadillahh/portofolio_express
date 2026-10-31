import {
  ProjectRepository,
  GetProjectsParams,
} from "../repositories/project.repository.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../middlewares/uploadMiddleware.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import { ProjectStatus } from "@prisma/client";
import { getOrSetCache, invalidateCache } from "../config/redis.js";

export class ProjectService {
  private projectRepo: ProjectRepository;

  constructor() {
    this.projectRepo = new ProjectRepository();
  }

  async getAllProjects(params: GetProjectsParams) {
    const cacheKey = `projects:all:${JSON.stringify(params)}`;
    return getOrSetCache(cacheKey, () => this.projectRepo.findAll(params));
  }

  async getProjectById(id: string) {
    const cacheKey = `projects:${id}`;
    return getOrSetCache(cacheKey, async () => {
      const project = await this.projectRepo.findById(id);
      if (!project) throw new AppError("Project tidak ditemukan", 404);
      return project;
    });
  }

  async createProject(
    payload: {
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
    },
    files?: Express.Multer.File[],
  ) {
    const uploadedImages: { imageUrl: string; publicId: string }[] = [];

    if (files && files.length > 0) {
      const uploadPromises = files.map((file) =>
        uploadToCloudinary(file.buffer, "portfolio/projects", file.mimetype),
      );
      const results = await Promise.all(uploadPromises);
      uploadedImages.push(...results);
    }

    const project = await this.projectRepo.create({
      ...payload,
      images: uploadedImages,
    });

    await invalidateCache("projects:*");
    return project;
  }

  async updateProject(id: string, payload: any) {
    await this.getProjectById(id);
    const updated = await this.projectRepo.update(id, payload);
    await invalidateCache("projects:*");
    return updated;
  }

  async uploadProjectImages(id: string, files?: Express.Multer.File[]) {
    // Fix: Destrukturisasi data ke project
    const { data: project } = await this.getProjectById(id);

    if (!files || files.length === 0) {
      throw new AppError("Minimal upload 1 gambar", 400);
    }

    const existingImagesCount = project.images ? project.images.length : 0;
    const newImagesCount = files.length;
    const totalImagesCount = existingImagesCount + newImagesCount;

    if (totalImagesCount > 7) {
      const remainingQuota = 7 - existingImagesCount;
      throw new AppError(
        `Maksimal total gambar adalah 7. Saat ini sudah ada ${existingImagesCount} gambar, kamu hanya bisa menambah ${remainingQuota} gambar lagi.`,
        400,
      );
    }

    const uploadPromises = files.map((file) =>
      uploadToCloudinary(file.buffer, "portfolio/projects", file.mimetype),
    );
    const uploadedImages = await Promise.all(uploadPromises);

    await this.projectRepo.addImages(id, uploadedImages);
    await invalidateCache("projects:*");

    return this.projectRepo.findById(id);
  }

  async reorderImages(
    projectId: string,
    imageOrders: { id: string; order: number }[],
  ) {
    await this.getProjectById(projectId);
    await this.projectRepo.updateImagesOrder(imageOrders);
    await invalidateCache("projects:*");
    return this.projectRepo.findById(projectId);
  }

  async deleteProjectImage(imageId: string) {
    const image = await this.projectRepo.findImageById(imageId);
    if (!image) throw new AppError("Gambar project tidak ditemukan", 404);

    if (image.publicId) {
      await deleteFromCloudinary(image.publicId, "image");
    }

    await this.projectRepo.deleteImage(imageId);
    await invalidateCache("projects:*");
  }

  async deleteProject(id: string) {
    const { data: project } = await this.getProjectById(id);

    if (project.images && project.images.length > 0) {
      const deletePromises = project.images
        .filter((img: { publicId: string }) => img.publicId)
        .map((img: { publicId: string }) =>
          deleteFromCloudinary(img.publicId, "image"),
        );
      await Promise.all(deletePromises);
    }

    await this.projectRepo.delete(id);
    await invalidateCache("projects:*");
  }
}

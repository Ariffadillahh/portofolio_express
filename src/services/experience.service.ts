import {
  ExperienceRepository,
  GetExperiencesParams,
} from "../repositories/experience.repository.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../middlewares/uploadMiddleware.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import { ExperienceCategory } from "@prisma/client";
import { getOrSetCache, invalidateCache } from "../config/redis.js";

export class ExperienceService {
  private expRepo: ExperienceRepository;

  constructor() {
    this.expRepo = new ExperienceRepository();
  }

  async getAllExperiences(params: GetExperiencesParams) {
    const cacheKey = `experiences:all:${JSON.stringify(params)}`;
    return getOrSetCache(cacheKey, () => this.expRepo.findAll(params));
  }

  async getExperienceById(id: string) {
    const cacheKey = `experiences:${id}`;
    return getOrSetCache(cacheKey, async () => {
      const exp = await this.expRepo.findById(id);
      if (!exp) throw new AppError("Pengalaman tidak ditemukan", 404);
      return exp;
    });
  }

  async createExperience(
    payload: {
      title: string;
      role?: string;
      company?: string;
      category: ExperienceCategory;
      description: string;
      startDate: Date;
      endDate?: Date;
      isCurrent?: boolean;
      caption?: string;
    },
    files?: Express.Multer.File[],
  ) {
    const uploadedImages: { imageUrl: string; publicId: string }[] = [];

    if (files && files.length > 0) {
      const uploadPromises = files.map((file) =>
        uploadToCloudinary(file.buffer, "portfolio/experiences", file.mimetype),
      );
      const results = await Promise.all(uploadPromises);
      uploadedImages.push(...results);
    }

    const newExp = await this.expRepo.create({
      ...payload,
      images: uploadedImages,
    });

    await invalidateCache("experiences:*");
    return newExp;
  }

  async updateExperience(
    id: string,
    payload: Partial<{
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
  ) {
    await this.getExperienceById(id);
    const updated = await this.expRepo.update(id, payload);
    await invalidateCache("experiences:*");
    return updated;
  }

  async uploadExperienceImages(id: string, files?: Express.Multer.File[]) {
    const { data: exp } = await this.getExperienceById(id);

    if (!files || files.length === 0) {
      throw new AppError("Minimal upload 1 gambar", 400);
    }

    const existingImagesCount = exp.images ? exp.images.length : 0;
    const newImagesCount = files.length;
    const totalImagesCount = existingImagesCount + newImagesCount;

    if (totalImagesCount > 5) {
      const remainingQuota = 5 - existingImagesCount;
      throw new AppError(
        `Maksimal total gambar adalah 5. Saat ini sudah ada ${existingImagesCount} gambar, kamu hanya bisa menambah ${remainingQuota} gambar lagi.`,
        400,
      );
    }

    const uploadPromises = files.map((file) =>
      uploadToCloudinary(file.buffer, "portfolio/experiences", file.mimetype),
    );
    const uploadedImages = await Promise.all(uploadPromises);

    await this.expRepo.addImages(id, uploadedImages);
    await invalidateCache("experiences:*");

    return this.expRepo.findById(id);
  }

  async deleteExperienceImage(imageId: string) {
    const image = await this.expRepo.findImageById(imageId);
    if (!image) throw new AppError("Gambar pengalaman tidak ditemukan", 404);

    if (image.publicId) {
      await deleteFromCloudinary(image.publicId, "image");
    }

    await this.expRepo.deleteImage(imageId);
    await invalidateCache("experiences:*");
  }

  async deleteExperience(id: string) {
    const { data: exp } = await this.getExperienceById(id);

    if (exp.images && exp.images.length > 0) {
      const deletePromises = exp.images
        .filter((img) => img.publicId)
        .map((img) => deleteFromCloudinary(img.publicId, "image"));
      await Promise.all(deletePromises);
    }

    await this.expRepo.delete(id);
    await invalidateCache("experiences:*");
  }

  async reorderImages(
    experienceId: string,
    imageOrders: { id: string; order: number }[],
  ) {
    await this.getExperienceById(experienceId);
    await this.expRepo.updateImagesOrder(imageOrders);
    await invalidateCache("experiences:*");
    return this.expRepo.findById(experienceId);
  }
}

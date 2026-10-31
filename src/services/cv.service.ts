import { CvRepository } from "../repositories/cv.repository.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import { getOrSetCache, invalidateCache } from "../config/redis.js";

export class CvService {
  private cvRepo: CvRepository;

  constructor() {
    this.cvRepo = new CvRepository();
  }

  async getAllCvs() {
    return getOrSetCache("cv:all", () => this.cvRepo.findAll());
  }

  async getCvById(id: string) {
    return getOrSetCache(`cv:${id}`, async () => {
      const cv = await this.cvRepo.findById(id);
      if (!cv) throw new AppError("CV tidak ditemukan", 404);
      return cv;
    });
  }

  async createCv(title: string, driveLink: string, isActive?: boolean) {
    if (!driveLink) throw new AppError("Link Google Drive wajib diisi", 400);

    const existingCvs = await this.cvRepo.findAll();
    if (existingCvs.length > 0) {
      for (const cv of existingCvs) {
        await this.cvRepo.delete(cv.id);
      }
    }

    const newCv = await this.cvRepo.create({
      title,
      driveLink,
      isActive: isActive ?? true,
    });

    await invalidateCache("cv:*");

    return newCv;
  }

  async deleteCv(id: string) {
    const cv = await this.cvRepo.findById(id);
    if (!cv) throw new AppError("CV tidak ditemukan", 404);

    await this.cvRepo.delete(id);

    await invalidateCache("cv:*");
  }
}

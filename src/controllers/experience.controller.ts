import { Request, Response, NextFunction } from "express";
import { ExperienceService } from "../services/experience.service.js";
import { ExperienceCategory } from "@prisma/client";

export class ExperienceController {
  private expService: ExperienceService;

  constructor() {
    this.expService = new ExperienceService();
  }

  getAll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const search = req.query.search as string | undefined;
      const category = req.query.category as ExperienceCategory | undefined;

      const { data, source } = await this.expService.getAllExperiences({
        page,
        limit,
        search,
        category,
      });

      res.status(200).json({
        status: "success",
        source,
        data: data.experiences,
        pagination: data.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

  getById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { data, source } = await this.expService.getExperienceById(
        req.params.id as string,
      );

      res.status(200).json({
        status: "success",
        source,
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  create = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const files = req.files as Express.Multer.File[];

      const payload = {
        title: req.body.title,
        role: req.body.role,
        company: req.body.company,
        category: req.body.category as ExperienceCategory,
        description: req.body.description,
        startDate: new Date(req.body.startDate),
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        isCurrent:
          req.body.isCurrent !== undefined
            ? req.body.isCurrent === "true" || req.body.isCurrent === true
            : false,
        caption: req.body.caption,
      };

      const newExp = await this.expService.createExperience(payload, files);

      res.status(201).json({
        status: "success",
        message: "Pengalaman berhasil ditambahkan",
        data: newExp,
      });
    } catch (error) {
      next(error);
    }
  };

  update = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const body = req.body || {};

      const isCurrent =
        body.isCurrent !== undefined
          ? body.isCurrent === "true" || body.isCurrent === true
          : undefined;

      let endDate: Date | null | undefined = undefined;
      if (body.endDate !== undefined) {
        endDate = body.endDate ? new Date(body.endDate) : null;
      }
      if (isCurrent === true) endDate = null;

      const payload = {
        title: body.title,
        role: body.role,
        company: body.company,
        category: body.category
          ? (body.category as ExperienceCategory)
          : undefined,
        description: body.description,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate,
        isCurrent,
        caption: body.caption,
      };

      const updated = await this.expService.updateExperience(
        req.params.id as string,
        payload,
      );

      res.status(200).json({
        status: "success",
        message: "Pengalaman berhasil diperbarui",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  };

  uploadImages = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const files = req.files as Express.Multer.File[];
      const updatedExp = await this.expService.uploadExperienceImages(
        req.params.id as string,
        files,
      );

      res.status(200).json({
        status: "success",
        message: "Gambar pengalaman berhasil ditambahkan",
        data: updatedExp,
      });
    } catch (error) {
      next(error);
    }
  };

  reorderImages = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const updated = await this.expService.reorderImages(
        req.params.id as string,
        req.body.imageOrders,
      );

      res.status(200).json({
        status: "success",
        message: "Urutan gambar berhasil diperbarui",
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  };

  deleteImage = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.expService.deleteExperienceImage(req.params.imageId as string);
      res.status(200).json({
        status: "success",
        message: "Gambar pengalaman berhasil dihapus",
      });
    } catch (error) {
      next(error);
    }
  };

  delete = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.expService.deleteExperience(req.params.id as string);
      res.status(200).json({
        status: "success",
        message: "Pengalaman berhasil dihapus",
      });
    } catch (error) {
      next(error);
    }
  };
}

import { Request, Response, NextFunction } from "express";
import { CvService } from "../services/cv.service.js";

export class CvController {
  private cvService: CvService;

  constructor() {
    this.cvService = new CvService();
  }

  getAll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { data, source } = await this.cvService.getAllCvs();
      res.status(200).json({
        status: "success",
        source,
        data,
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
      const { data, source } = await this.cvService.getCvById(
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
      const { title, driveLink, isActive } = req.body;
      const newCv = await this.cvService.createCv(title, driveLink, isActive);

      res.status(201).json({
        status: "success",
        message: "CV berhasil disimpan",
        data: newCv,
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
      await this.cvService.deleteCv(req.params.id as string);
      res.status(200).json({
        status: "success",
        message: "CV berhasil dihapus",
      });
    } catch (error) {
      next(error);
    }
  };
}

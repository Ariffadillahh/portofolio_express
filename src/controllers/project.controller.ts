import { Request, Response, NextFunction } from "express";
import { ProjectService } from "../services/project.service.js";
import { ProjectStatus } from "@prisma/client";

export class ProjectController {
  private projectService: ProjectService;

  constructor() {
    this.projectService = new ProjectService();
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
      const status = req.query.status as ProjectStatus | undefined;

      let isPublished: boolean | undefined = undefined;
      if (req.query.isPublished !== undefined) {
        isPublished = req.query.isPublished === "true";
      }

      const { data, source } = await this.projectService.getAllProjects({
        page,
        limit,
        search,
        status,
        isPublished,
      });

      res.status(200).json({
        status: "success",
        source,
        data: data.projects,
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
      const { data, source } = await this.projectService.getProjectById(
        req.params.id as string,
      );

      res.status(200).json({
        status: "success",
        data: { ...data, source },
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
      const body = req.body || {};

      let techStack = body.techStack;
      if (typeof techStack === "string") {
        try {
          techStack = JSON.parse(techStack);
        } catch {
          techStack = techStack.split(",").map((item: string) => item.trim());
        }
      }

      const payload = {
        title: body.title,
        tagline: body.tagline || undefined,
        description: body.description,
        techStack: Array.isArray(techStack) ? techStack : [],
        githubUrl: body.githubUrl || undefined,
        previewUrl: body.previewUrl || undefined,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        status: body.status || "DONE",
        isPublished:
          body.isPublished !== undefined
            ? body.isPublished === "true" || body.isPublished === true
            : true,
      };

      const newProject = await this.projectService.createProject(
        payload,
        files,
      );

      res.status(201).json({
        status: "success",
        message: "Project berhasil dibuat",
        data: newProject,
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
      let techStack = body.techStack;

      if (techStack && typeof techStack === "string") {
        try {
          techStack = JSON.parse(techStack);
        } catch {
          techStack = techStack.split(",").map((item: string) => item.trim());
        }
      }

      // Buat payload dinamis: Hanya masukkan properti yang tidak undefined
      const payload: Record<string, any> = {};

      if (body.title !== undefined) payload.title = body.title;
      if (body.tagline !== undefined) payload.tagline = body.tagline;
      if (body.description !== undefined)
        payload.description = body.description;
      if (techStack !== undefined) payload.techStack = techStack;
      if (body.githubUrl !== undefined) payload.githubUrl = body.githubUrl;
      if (body.previewUrl !== undefined) payload.previewUrl = body.previewUrl;
      if (body.startDate !== undefined)
        payload.startDate = body.startDate ? new Date(body.startDate) : null;
      if (body.endDate !== undefined)
        payload.endDate = body.endDate ? new Date(body.endDate) : null;
      if (body.status !== undefined) payload.status = body.status;
      if (body.isPublished !== undefined)
        payload.isPublished =
          body.isPublished === "true" || body.isPublished === true;

      const updated = await this.projectService.updateProject(
        req.params.id as string,
        payload,
      );

      res.status(200).json({
        status: "success",
        message: "Project berhasil diperbarui",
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
      const updatedProject = await this.projectService.uploadProjectImages(
        req.params.id as string,
        files,
      );

      res.status(200).json({
        status: "success",
        message: "Gambar project berhasil ditambahkan",
        data: updatedProject,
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
      const { id } = req.params;
      const { imageOrders } = req.body;

      const updatedProject = await this.projectService.reorderImages(
        id as string,
        imageOrders,
      );

      res.status(200).json({
        status: "success",
        message: "Urutan gambar berhasil diperbarui",
        data: updatedProject,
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
      await this.projectService.deleteProjectImage(
        req.params.imageId as string,
      );
      res.status(200).json({
        status: "success",
        message: "Gambar project berhasil dihapus",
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
      await this.projectService.deleteProject(req.params.id as string);
      res.status(200).json({
        status: "success",
        message: "Project berhasil dihapus",
      });
    } catch (error) {
      next(error);
    }
  };
}

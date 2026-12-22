import { Request, Response, NextFunction } from "express";
import { appReleaseService } from "../services/appRelease.service.js";

export const appReleaseController = {
  async getUpdate(req: Request, res: Response, next: NextFunction) {
    try {
      const platform = String(req.query.platform || "windows");
      const data = await appReleaseService.getLatestUpdate(platform);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getDownload(req: Request, res: Response, next: NextFunction) {
    try {
      const platform = String(req.query.platform || "windows");
      const data = await appReleaseService.getLatestDownload(platform);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getDownloadSetup(req: Request, res: Response, next: NextFunction) {
    try {
      const platform = String(req.query.platform || "windows");
      const data = await appReleaseService.getLatestSetupDownload(platform);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const files = req.files as {
        file?: Express.Multer.File[];
        installer?: Express.Multer.File[];
      };
      const file = files?.file?.[0];
      const installer = files?.installer?.[0];

      if (!file) {
        res
          .status(400)
          .json({ success: false, message: "File .exe wajib diupload" });
        return;
      }

      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const isActive =
        req.body.isActive !== undefined
          ? String(req.body.isActive) === "true"
          : true;

      const notifyOwners =
        req.body.notifyOwners !== undefined
          ? String(req.body.notifyOwners) === "true"
          : true;

      const data = await appReleaseService.create(
        {
          platform: req.body.platform,
          version: req.body.version,
          notes: req.body.notes,
          isActive,
          notifyOwners,
          fileBuffer: file.buffer,
          fileSize: file.size,
          installerBuffer: installer?.buffer,
          installerSize: installer?.size,
        },
        adminId,
      );

      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await appReleaseService.getAll({
        platform: req.query.platform as string | undefined,
        isActive: req.query.isActive as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await appReleaseService.getById(req.params.id as string);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await appReleaseService.update(req.params.id as string, {
        notes: req.body.notes,
        isActive:
          req.body.isActive !== undefined
            ? Boolean(req.body.isActive)
            : undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await appReleaseService.remove(req.params.id as string);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};

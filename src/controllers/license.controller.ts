import { Request, Response, NextFunction } from "express";
import { LicenseStatus, LicenseType } from "@prisma/client";
import { licenseService } from "../services/license.service";

export const licenseController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const data = await licenseService.create(req.body, adminId);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await licenseService.getAll({
        status: req.query.status as LicenseStatus | undefined,
        type: req.query.type as LicenseType | undefined,
        search: req.query.search as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await licenseService.getById(req.params.id as string);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const data = await licenseService.update(
        req.params.id as string,
        req.body,
        adminId,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const data = await licenseService.remove(
        req.params.id as string,
        adminId,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async extend(req: Request, res: Response, next: NextFunction) {
    try {
      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const data = await licenseService.extend(
        req.params.id as string,
        Number(req.body.months),
        adminId,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async revoke(req: Request, res: Response, next: NextFunction) {
    try {
      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const data = await licenseService.revoke(
        req.params.id as string,
        req.body.reason,
        adminId,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async unrevoke(req: Request, res: Response, next: NextFunction) {
    try {
      const adminId = (req as Request & { user?: { id: string } }).user?.id;
      const data = await licenseService.unrevoke(
        req.params.id as string,
        adminId,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async redeem(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, deviceId, deviceName, appVer } = req.body;
      const result = await licenseService.redeem({
        code,
        deviceId,
        deviceName,
        appVer,
        ip: req.ip,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async verify(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, deviceId, appVer } = req.body;
      const result = await licenseService.verify({
        code,
        deviceId,
        appVer,
        ip: req.ip,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};

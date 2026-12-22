import { Router } from "express";
import { appReleaseController } from "../controllers/appRelease.controller.js";
import { uploadExe } from "../middlewares/uploadMiddleware.js";
import { strictAuthLimiter } from "../middlewares/rateLimiterMiddleware.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = Router();

router.get("/update", strictAuthLimiter, appReleaseController.getUpdate);
router.get("/download", strictAuthLimiter, appReleaseController.getDownload);
router.get("/download/setup", appReleaseController.getDownloadSetup);

router.post(
  "/releases",
  authenticate,
  uploadExe.fields([
    { name: "file", maxCount: 1 },
    { name: "installer", maxCount: 1 },
  ]),
  appReleaseController.create,
);
router.get("/releases", authenticate, appReleaseController.getAll);
router.get("/releases/:id", authenticate, appReleaseController.getById);
router.patch("/releases/:id", authenticate, appReleaseController.update);
router.delete("/releases/:id", authenticate, appReleaseController.remove);

export default router;

import { Router } from "express";
import { licenseController } from "../controllers/license.controller";
import { authenticate } from "../middlewares/authMiddleware";
import { strictAuthLimiter } from "../middlewares/rateLimiterMiddleware";

const router = Router();

router.post("/redeem", strictAuthLimiter, licenseController.redeem);
router.post("/verify", strictAuthLimiter, licenseController.verify);

router.post("/", authenticate, licenseController.create);
router.get("/", authenticate, licenseController.getAll);
router.get("/:id", authenticate, licenseController.getById);
router.patch("/:id", authenticate, licenseController.update);
router.delete("/:id", authenticate, licenseController.remove);

router.patch("/:id/extend", authenticate, licenseController.extend);
router.patch("/:id/revoke", authenticate, licenseController.revoke);
router.patch("/:id/unrevoke", authenticate, licenseController.unrevoke);

export default router;

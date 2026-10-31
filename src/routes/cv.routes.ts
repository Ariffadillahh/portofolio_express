import { Router } from "express";
import { CvController } from "../controllers/cv.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { cvSchema } from "../validations/cv.validation.js";

const router = Router();
const cvController = new CvController();

router.get("/", cvController.getAll);
router.get("/:id", cvController.getById);

router.post("/", authenticate, validate(cvSchema), cvController.create);

router.delete("/:id", authenticate, cvController.delete);

export default router;

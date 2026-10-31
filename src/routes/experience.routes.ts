import { Router } from "express";
import { ExperienceController } from "../controllers/experience.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { upload } from "../middlewares/uploadMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  createExperienceSchema,
  reorderImagesSchema,
  updateExperienceSchema,
} from "../validations/experience.validation.js";

const router = Router();
const expController = new ExperienceController();

router.get("/", expController.getAll);
router.get("/:id", expController.getById);

router.patch(
  "/:id/images/reorder",
  authenticate,
  validate(reorderImagesSchema),
  expController.reorderImages,
);

router.post(
  "/",
  authenticate,
  upload.array("images", 5),
  validate(createExperienceSchema),
  expController.create,
);

router.put(
  "/:id",
  authenticate,
  validate(updateExperienceSchema),
  expController.update,
);

router.post(
  "/:id/images",
  authenticate,
  upload.array("images", 5),
  expController.uploadImages,
);

router.delete("/images/:imageId", authenticate, expController.deleteImage);

router.delete("/:id", authenticate, expController.delete);

export default router;

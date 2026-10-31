import { Router } from "express";
import { ProjectController } from "../controllers/project.controller.js";
import { authenticate } from "../middlewares/authMiddleware.js";
import { upload } from "../middlewares/uploadMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import {
  createProjectSchema,
  updateProjectSchema,
} from "../validations/project.validation.js";

const router = Router();
const projectController = new ProjectController();

router.get("/", projectController.getAll);
router.get("/:id", projectController.getById);

router.patch(
  "/:id/images/reorder",
  authenticate,
  projectController.reorderImages,
);

router.post(
  "/",
  authenticate,
  upload.array("images", 7),
  validate(createProjectSchema),
  projectController.create,
);

router.put(
  "/:id",
  authenticate,
  validate(updateProjectSchema),
  projectController.update,
);

router.post(
  "/:id/images",
  authenticate,
  upload.array("images", 7),
  projectController.uploadImages,
);

router.delete("/images/:imageId", authenticate, projectController.deleteImage);

router.delete("/:id", authenticate, projectController.delete);

export default router;

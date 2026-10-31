import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import {
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validations/auth.validation.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { authenticate } from "../middlewares/authMiddleware.js";

const router = Router();
const authController = new AuthController();

router.post("/login", validate(loginSchema), authController.login);

router.post("/refresh-token", authController.refreshToken);

router.post("/logout", authenticate, authController.logout);

router.put(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  authController.changePassword,
);

router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);

router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  authController.resetPassword,
);

export default router;

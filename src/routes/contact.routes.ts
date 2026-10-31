import { Router } from "express";
import { validate } from "../middlewares/validationMiddleware.js";
import { contactSchema } from "../validations/contact.validation.js";
import { ContactController } from "../controllers/contact.controller.js";

const router = Router();
const contactController = new ContactController();

router.post("/", validate(contactSchema), contactController.sendMessage);

export default router;

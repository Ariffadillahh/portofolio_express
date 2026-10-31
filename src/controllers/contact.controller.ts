import { Request, Response, NextFunction } from "express";
import { ContactService } from "../services/contact.service.js";

export class ContactController {
  private contactService: ContactService;

  constructor() {
    this.contactService = new ContactService();
  }

  sendMessage = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { name, email, message } = req.body;
      const result = await this.contactService.sendContactMessage(
        name,
        email,
        message,
      );

      res.status(200).json({
        status: "success",
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  };
}

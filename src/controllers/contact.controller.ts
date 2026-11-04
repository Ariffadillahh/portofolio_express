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
      const { name, email, message, turnstileToken } = req.body;

      if (!turnstileToken) {
        res.status(400).json({
          status: "error",
          message: "Token verifikasi Cloudflare tidak ditemukan.",
        });
        return;
      }

      const secretKey = process.env.TURNSTILE_SECRET_KEY;
      const formData = new URLSearchParams();
      formData.append("secret", secretKey || "");
      formData.append("response", turnstileToken);

      const verifyResponse = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          body: formData,
        },
      );

      const verifyResult = (await verifyResponse.json()) as {
        success: boolean;
      };

      if (!verifyResult.success) {
        res.status(400).json({
          status: "error",
          message: "Verifikasi Cloudflare Turnstile gagal. Silakan coba lagi.",
        });
        return;
      }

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

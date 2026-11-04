import Joi from "joi";

export const contactSchema = Joi.object({
  name: Joi.string().required().messages({
    "string.empty": "Nama wajib diisi",
  }),
  email: Joi.string().email().required().messages({
    "string.empty": "Email wajib diisi",
    "string.email": "Format email tidak valid",
  }),
  message: Joi.string().required().messages({
    "string.empty": "Pesan wajib diisi",
  }),
  turnstileToken: Joi.string().required(),
});

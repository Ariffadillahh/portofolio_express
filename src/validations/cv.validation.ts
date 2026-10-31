import Joi from "joi";

export const cvSchema = Joi.object({
  title: Joi.string().required().messages({
    "string.empty": "Judul CV wajib diisi",
  }),
  driveLink: Joi.string().uri().required().messages({
    "string.empty": "Link Google Drive wajib diisi",
    "string.uri": "Format link tidak valid",
  }),
  isActive: Joi.boolean().optional(),
});

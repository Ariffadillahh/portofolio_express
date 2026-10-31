import Joi from "joi";
import { ExperienceCategory } from "@prisma/client";

export const createExperienceSchema = Joi.object({
  title: Joi.string().required().messages({
    "string.empty": "Judul pengalaman wajib diisi",
    "any.required": "Judul pengalaman wajib diisi",
  }),
  role: Joi.string().allow("", null).optional(),
  company: Joi.string().allow("", null).optional(),
  category: Joi.string()
    .valid(...Object.values(ExperienceCategory))
    .required()
    .messages({
      "any.only": "Kategori tidak valid",
      "any.required": "Kategori wajib diisi",
    }),
  description: Joi.string().required().messages({
    "string.empty": "Deskripsi wajib diisi",
    "any.required": "Deskripsi wajib diisi",
  }),
  startDate: Joi.date().required().messages({
    "date.base": "Tanggal mulai tidak valid",
    "any.required": "Tanggal mulai wajib diisi",
  }),
  endDate: Joi.date().allow(null).optional(),
  isCurrent: Joi.boolean().default(false).optional(),
  caption: Joi.string().allow("", null).optional(),
});

export const updateExperienceSchema = createExperienceSchema.fork(
  ["title", "category", "description", "startDate"],
  (schema) => schema.optional(),
);

export const reorderImagesSchema = Joi.object({
  imageOrders: Joi.array()
    .items(
      Joi.object({
        id: Joi.string().required(),
        order: Joi.number().integer().min(0).required(),
      }),
    )
    .min(1)
    .required(),
});

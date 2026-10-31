import Joi from "joi";

export const createProjectSchema = Joi.object({
  title: Joi.string().required().messages({
    "string.empty": "Judul project wajib diisi",
  }),
  tagline: Joi.string().allow("", null).optional(),
  description: Joi.string().required().messages({
    "string.empty": "Deskripsi project wajib diisi",
  }),
  techStack: Joi.array().items(Joi.string()).min(1).required().messages({
    "array.base": "Tech stack harus berupa array/list",
    "array.min": "Minimal masukkan 1 tech stack",
  }),
  githubUrl: Joi.string().uri().allow("", null).optional(),
  previewUrl: Joi.string().uri().allow("", null).optional(),
  startDate: Joi.date().allow(null, "").optional(),
  endDate: Joi.date().allow(null, "").optional(),
  status: Joi.string()
    .valid("DONE", "ONGOING", "DRAFT")
    .default("DONE")
    .optional(),
  isPublished: Joi.boolean().default(true).optional(),
});

export const updateProjectSchema = createProjectSchema.fork(
  [
    "title",
    "tagline",
    "description",
    "techStack",
    "githubUrl",
    "previewUrl",
    "startDate",
    "endDate",
    "status",
    "isPublished",
  ],
  (schema) => schema.optional(),
);

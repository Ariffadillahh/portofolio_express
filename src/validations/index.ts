import Joi from "joi";

export const authValidation = {
  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),
  forgotPassword: Joi.object({
    email: Joi.string().email().required(),
  }),
  resetPassword: Joi.object({
    token: Joi.string().required(),
    newPassword: Joi.string().min(6).required(),
  }),
  changePassword: Joi.object({
    oldPassword: Joi.string().required(),
    newPassword: Joi.string().min(6).required(),
  }),
};

export const experienceValidation = Joi.object({
  title: Joi.string().required(),
  role: Joi.string().optional().allow(""),
  company: Joi.string().optional().allow(""),
  category: Joi.string().valid("WORK", "INTERNSHIP", "ORGANIZATION").required(),
  description: Joi.string().required(),
  startDate: Joi.date().required(),
  endDate: Joi.date().optional().allow(null),
  isCurrent: Joi.boolean().default(false),
  caption: Joi.string().optional().allow(""),
});

export const projectValidation = Joi.object({
  title: Joi.string().required(),
  tagline: Joi.string().optional().allow(""),
  description: Joi.string().required(),
  techStack: Joi.array().items(Joi.string()).required(),
  githubUrl: Joi.string().uri().optional().allow(""),
  previewUrl: Joi.string().uri().optional().allow(""),
  startDate: Joi.date().optional(),
  endDate: Joi.date().optional(),
});

export const cvValidation = Joi.object({
  title: Joi.string().optional(),
  driveLink: Joi.string().uri().required(),
  isActive: Joi.boolean().default(true),
});

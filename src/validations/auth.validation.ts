import Joi from "joi";

export const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    "string.email": "Format email tidak valid",
    "string.empty": "Email wajib diisi",
  }),
  password: Joi.string().required().messages({
    "string.empty": "Password wajib diisi",
  }),
  rememberMe: Joi.boolean().default(false).optional(),
});

export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required().messages({
    "string.empty": "Refresh token wajib diisi",
  }),
});

export const changePasswordSchema = Joi.object({
  oldPassword: Joi.string().required().messages({
    "string.empty": "Password lama wajib diisi",
  }),
  newPassword: Joi.string().min(6).required().messages({
    "string.empty": "Password baru wajib diisi",
    "string.min": "Password baru minimal 6 karakter",
  }),
});

export const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().required().messages({
    "string.email": "Format email tidak valid",
    "string.empty": "Email wajib diisi",
  }),
});

export const resetPasswordSchema = Joi.object({
  token: Joi.string().required().messages({
    "string.empty": "Token wajib diisi",
  }),
  newPassword: Joi.string().min(6).required().messages({
    "string.empty": "Password baru minimal 6 karakter",
    "string.min": "Password baru minimal 6 karakter",
  }),
});

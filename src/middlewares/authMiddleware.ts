import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "./errorHandlerMiddleware.js";
import redisClient from "../config/redis.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("Akses ditolak, token tidak ditemukan", 401));
  }

  const token = authHeader.split(" ")[1];

  try {
    const isBlacklisted = await redisClient.get(`bl_${token}`);
    if (isBlacklisted) {
      return next(
        new AppError("Token sudah tidak berlaku, silakan login kembali", 401),
      );
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as {
      id: string;
      email: string;
    };

    req.user = decoded;
    next();
  } catch (error) {
    next(new AppError("Token tidak valid atau sudah kedaluwarsa", 401));
  }
};

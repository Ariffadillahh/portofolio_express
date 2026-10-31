import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { AuthRepository } from "../repositories/auth.repository.js";
import { publishEmailQueue } from "./mqtt.service.js";
import { AppError } from "../middlewares/errorHandlerMiddleware.js";
import redisClient from "../config/redis.js";

export class AuthService {
  private authRepo: AuthRepository;

  constructor() {
    this.authRepo = new AuthRepository();
  }

  async login(
    email: string,
    passwordInput: string,
    rememberMe: boolean = false,
  ) {
    const user = await this.authRepo.findUserByEmail(email);
    if (!user) {
      throw new AppError("Email atau password salah", 401);
    }

    const isPasswordValid = await bcrypt.compare(passwordInput, user.password);
    if (!isPasswordValid) {
      throw new AppError("Email atau password salah", 401);
    }

    const payload = { id: user.id, email: user.email };

    const refreshExpiresIn = rememberMe
      ? "30d"
      : process.env.JWT_REFRESH_EXPIRES_IN;
    const accessExpiresIn = rememberMe ? "1d" : process.env.JWT_EXPIRES_IN;

    const accessToken = jwt.sign(payload, process.env.JWT_SECRET as string, {
      expiresIn: accessExpiresIn as any,
    });

    const refreshToken = jwt.sign(
      payload,
      process.env.JWT_REFRESH_SECRET as string,
      { expiresIn: refreshExpiresIn as any },
    );

    const daysToExpire = rememberMe ? 30 : 7;
    const expiresAt = new Date(Date.now() + daysToExpire * 24 * 60 * 60 * 1000);

    await this.authRepo.saveRefreshToken(refreshToken, expiresAt);

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email },
    };
  }

  async refreshAccessToken(refreshToken: string) {
    if (!refreshToken) {
      throw new AppError("Refresh token wajib dikirim", 400);
    }

    const tokenRecord = await this.authRepo.findRefreshToken(refreshToken);

    if (!tokenRecord) {
      throw new AppError("Refresh token tidak valid atau tidak ditemukan", 401);
    }

    const now = new Date();
    if (now > tokenRecord.expiresAt) {
      await this.authRepo.deleteRefreshToken(refreshToken);
      throw new AppError(
        "Refresh token kedaluwarsa, silakan login kembali",
        401,
      );
    }

    let decoded: { id: string; email: string; iat: number; exp: number };
    try {
      decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET as string,
      ) as typeof decoded;
    } catch {
      await this.authRepo.deleteRefreshToken(refreshToken);
      throw new AppError("Refresh token kedaluwarsa atau tidak valid", 401);
    }

    const accessToken = jwt.sign(
      { id: decoded.id, email: decoded.email },
      process.env.JWT_SECRET as string,
      { expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as any },
    );

    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    const timeRemaining = tokenRecord.expiresAt.getTime() - now.getTime();

    if (timeRemaining >= ONE_DAY_MS) {
      return {
        accessToken,
        refreshToken,
        isSlidingExtended: false,
        maxAgeMs: 0,
      };
    }

    const lifetimeSec = decoded.exp - decoded.iat;
    const newRefreshToken = jwt.sign(
      { id: decoded.id, email: decoded.email },
      process.env.JWT_REFRESH_SECRET as string,
      { expiresIn: lifetimeSec },
    );
    const newExpiresAt = new Date(Date.now() + lifetimeSec * 1000);

    await this.authRepo.saveRefreshToken(newRefreshToken, newExpiresAt);
    await this.authRepo.deleteRefreshToken(refreshToken);

    return {
      accessToken,
      refreshToken: newRefreshToken,
      isSlidingExtended: true,
      maxAgeMs: lifetimeSec * 1000,
    };
  }

  async logout(refreshToken?: string, accessToken?: string) {
    if (
      !refreshToken ||
      typeof refreshToken !== "string" ||
      refreshToken.trim() === ""
    ) {
      throw new AppError("Refresh token wajib dikirim untuk logout", 400);
    }

    await this.authRepo.deleteRefreshToken(refreshToken);

    if (accessToken) {
      try {
        const decoded = jwt.decode(accessToken) as { exp?: number };
        if (decoded && decoded.exp) {
          const currentTime = Math.floor(Date.now() / 1000);
          const ttl = decoded.exp - currentTime;

          if (ttl > 0) {
            await redisClient.setEx(`bl_${accessToken}`, ttl, "true");
          }
        }
      } catch (error) {
        console.error(
          "Gagal memasukkan access token ke blacklist Redis:",
          error,
        );
      }
    }

    return { message: "Logout berhasil" };
  }

  async changePassword(userId: string, oldPass: string, newPass: string) {
    const user = await this.authRepo.findUserById(userId);
    if (!user) {
      throw new AppError("User tidak ditemukan", 404);
    }

    const isOldPasswordValid = await bcrypt.compare(oldPass, user.password);
    if (!isOldPasswordValid) {
      throw new AppError("Password lama salah", 400);
    }

    const hashedNewPassword = await bcrypt.hash(newPass, 10);
    await this.authRepo.updateUserPassword(userId, hashedNewPassword);
  }

  async forgotPassword(email: string) {
    const user = await this.authRepo.findUserByEmail(email);
    if (!user) {
      return;
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const expiry = new Date(Date.now() + 15 * 60 * 1000);

    await this.authRepo.saveResetToken(email, resetToken, expiry);

    await publishEmailQueue("portfolio/email/reset-password", {
      email,
      token: resetToken,
    });
  }

  async resetPassword(token: string, newPass: string) {
    const user = await this.authRepo.findUserByResetToken(token);
    if (!user) {
      throw new AppError(
        "Token reset password tidak valid atau sudah kedaluwarsa",
        400,
      );
    }

    const hashedPassword = await bcrypt.hash(newPass, 10);
    await this.authRepo.updateUserPassword(user.id, hashedPassword);
    await this.authRepo.clearResetToken(user.id);
  }
}

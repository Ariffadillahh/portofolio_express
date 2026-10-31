import crypto from "crypto";
import prisma from "../config/db.js";
import { User, Authentications } from "@prisma/client";

export class AuthRepository {
  private hashToken(token: string): string {
    return crypto.createHash("sha256").update(token.trim()).digest("hex");
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findUserById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async updateUserPassword(id: string, passwordHash: string): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: { password: passwordHash },
    });
  }

  async saveResetToken(
    email: string,
    token: string,
    expiry: Date,
  ): Promise<User> {
    return prisma.user.update({
      where: { email },
      data: {
        resetToken: token,
        resetTokenExpiry: expiry,
      },
    });
  }

  async findUserByResetToken(token: string): Promise<User | null> {
    return prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: {
          gt: new Date(),
        },
      },
    });
  }

  async clearResetToken(userId: string): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: {
        resetToken: null,
        resetTokenExpiry: null,
      },
    });
  }

  async saveRefreshToken(
    token: string,
    expiresAt: Date,
  ): Promise<Authentications> {
    const hashedToken = this.hashToken(token);
    return prisma.authentications.create({
      data: {
        token: hashedToken,
        expiresAt,
      },
    });
  }

  async findRefreshToken(token: string): Promise<Authentications | null> {
    const hashedToken = this.hashToken(token);
    return prisma.authentications.findUnique({
      where: { token: hashedToken },
    });
  }

  async updateRefreshTokenExpiry(
    token: string,
    newExpiresAt: Date,
  ): Promise<Authentications> {
    const hashedToken = this.hashToken(token);
    return prisma.authentications.update({
      where: { token: hashedToken },
      data: { expiresAt: newExpiresAt },
    });
  }

  async deleteRefreshToken(token: string) {
    const hashedToken = this.hashToken(token);
    return prisma.authentications.deleteMany({
      where: { token: hashedToken },
    });
  }
}

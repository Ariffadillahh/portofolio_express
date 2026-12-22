import "dotenv/config";

import express, { Application, Request, Response } from "express";
import cors, { CorsOptions } from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/auth.routes.js";
import cvRoutes from "./routes/cv.routes.js";
import projectRoutes from "./routes/project.routes.js";
import experienceRoutes from "./routes/experience.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import licenseRoutes from "./routes/license.routes.js";
import appReleaseRoutes from "./routes/appRelease.routes.js";

import { errorHandler } from "./middlewares/errorHandlerMiddleware.js";
import {
  apiLimiter,
  strictAuthLimiter,
} from "./middlewares/rateLimiterMiddleware.js";
import { connectRedis } from "./config/redis.js";

import "./workers/email.consumer.js";
import { initCronJobs } from "./jobs/cleanupTokens.js";

const app: Application = express();
const PORT = Number(process.env.PORT) || 5001;

app.set("trust proxy", 1);

const allowedOrigins = [
  process.env.FE_PORTO,
  process.env.FE_PORTO_WWW,
  "http://tauri.localhost",
  "https://tauri.localhost",
  "tauri://localhost",
].filter(Boolean) as string[];

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Origin tidak diizinkan oleh kebijakan CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.use(cookieParser());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({
    status: "OK",
    message: "Server Express berjalan lancar",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", apiLimiter);

app.use("/api/auth", authRoutes);
app.use("/api/contact", strictAuthLimiter, contactRoutes);
app.use("/api/cv", cvRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/experiences", experienceRoutes);
app.use("/api/licenses", licenseRoutes);
app.use("/api/app", appReleaseRoutes);

app.use((req: Request, res: Response) => {
  res.status(404).json({
    status: "error",
    message: "Route tidak ditemukan",
  });
});

app.use(errorHandler);

const startServer = async () => {
  try {
    await connectRedis();

    initCronJobs();

    app.listen(PORT, () => {
      console.log(`🚀 Server active on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

startServer();

export default app;

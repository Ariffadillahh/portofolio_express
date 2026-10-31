import { createClient } from "redis";
import dotenv from "dotenv";

dotenv.config();

const redisClient = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379",
});

redisClient.on("error", (err) => console.error("❌ Redis Error:", err));
redisClient.on("connect", () => console.log("⚡ Connected to Redis"));

export const connectRedis = async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
  } catch (error) {
    console.error("❌ Failed to connect to Redis:", error);
  }
};

export const DEFAULT_EXPIRATION = 3600;

export const getOrSetCache = async <T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl = DEFAULT_EXPIRATION,
): Promise<{ data: T; source: "redis" | "database" }> => {
  try {
    const cachedData = await redisClient.get(key);

    if (cachedData) {
      return { data: JSON.parse(cachedData), source: "redis" };
    }

    const freshData = await fetchFn();
    if (freshData) {
      await redisClient.setEx(key, ttl, JSON.stringify(freshData));
    }

    return { data: freshData, source: "database" };
  } catch (error) {
    console.error("⚠️ Redis Cache Error, falling back to DB:", error);
    const freshData = await fetchFn();
    return { data: freshData, source: "database" };
  }
};

export const invalidateCache = async (pattern: string) => {
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (error) {
    console.error("⚠️ Failed to invalidate Redis cache:", error);
  }
};

export default redisClient;


import { type Request, type Response, type NextFunction } from "express";
import { createHash } from "node:crypto";
import { prisma } from "../db.js";

export const SESSION_COOKIE = "tarot_session";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];

    if (typeof token !== "string" || !token) {
      res.status(401).json({
        error: "Please log in to continue.",
      });
      return;
    }

    const session = await prisma.session.findUnique({
      where: {
        tokenHash: hashToken(token),
      },
    });

    if (!session || session.expiresAt <= new Date()) {
      res.status(401).json({
        error: "Your session has expired. Please log in again.",
      });
      return;
    }

    req.userId = session.userId;

    next();
  } catch (error) {
    next(error);
  }
}

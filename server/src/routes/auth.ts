
import { Router, type Response } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { prisma } from "../db.js";
import {
  requireAuth,
  hashToken,
  SESSION_COOKIE,
} from "../middleware/auth.js";

export const authRouter = Router();

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many attempts. Please try again later.",
  },
});

// ==========================================
// CREATE LOGIN SESSION
// ==========================================

async function createSession(
  userId: string,
  res: Response
) {
  const token = randomBytes(32).toString("hex");

  const expiresAt = new Date(
    Date.now() + SESSION_DURATION
  );

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
    },
  });

  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions,
    expires: expiresAt,
  });
}

// ==========================================
// REGISTER
// ==========================================

authRouter.post(
  "/auth/register",
  authLimiter,
  async (req, res, next) => {
    try {
      const {
        fullName,
        email,
        password,
        confirmPassword,
      } = req.body ?? {};

      if (
        typeof fullName !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        typeof confirmPassword !== "string"
      ) {
        res.status(400).json({
          error: "Please complete all required fields.",
        });
        return;
      }

      const cleanName = fullName.trim();
      const cleanEmail = email.trim().toLowerCase();

      if (cleanName.length < 2 || cleanName.length > 100) {
        res.status(400).json({
          error: "Please enter a valid full name.",
        });
        return;
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (
        !emailPattern.test(cleanEmail) ||
        cleanEmail.length > 254
      ) {
        res.status(400).json({
          error: "Please enter a valid email address.",
        });
        return;
      }

      if (
        password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        res.status(400).json({
          error: "Password must contain at least 8 characters and no more than 72 bytes.",
        });
        return;
      }

      if (password !== confirmPassword) {
        res.status(400).json({
          error: "Passwords do not match.",
        });
        return;
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: cleanEmail },
      });

      if (existingUser) {
        res.status(409).json({
          error: "An account with this email already exists.",
        });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const user = await prisma.user.create({
        data: {
          fullName: cleanName,
          email: cleanEmail,
          passwordHash,
          profile: {
            create: {
              preferredName: cleanName.split(" ")[0],
            },
          },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          createdAt: true,
        },
      });

      await createSession(user.id, res);

      res.status(201).json({
        message: "Account created successfully.",
        user,
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        res.status(409).json({
          error: "An account with this email already exists.",
        });
        return;
      }

      next(error);
    }
  }
);

// ==========================================
// LOGIN
// ==========================================

authRouter.post(
  "/auth/login",
  authLimiter,
  async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};

      if (
        typeof email !== "string" ||
        typeof password !== "string" ||
        !email.trim() ||
        !password ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        res.status(400).json({
          error: "Email and password are required.",
        });
        return;
      }

      const user = await prisma.user.findUnique({
        where: {
          email: email.trim().toLowerCase(),
        },
      });

      if (!user) {
        res.status(401).json({
          error: "Invalid email or password.",
        });
        return;
      }

      const validPassword = await bcrypt.compare(
        password,
        user.passwordHash
      );

      if (!validPassword) {
        res.status(401).json({
          error: "Invalid email or password.",
        });
        return;
      }

      const oldToken = req.cookies?.[SESSION_COOKIE];

      if (typeof oldToken === "string") {
        await prisma.session.deleteMany({
          where: {
            tokenHash: hashToken(oldToken),
          },
        });
      }

      await createSession(user.id, res);

      res.json({
        message: "Login successful.",
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// GET CURRENT USER
// ==========================================

authRouter.get(
  "/auth/me",
  requireAuth,
  async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({
        where: {
          id: req.userId!,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          createdAt: true,
          profile: true,
        },
      });

      if (!user) {
        res.status(404).json({
          error: "User not found.",
        });
        return;
      }

      res.json({ user });
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// LOGOUT
// ==========================================

authRouter.post(
  "/auth/logout",
  async (req, res, next) => {
    try {
      const token = req.cookies?.[SESSION_COOKIE];

      if (typeof token === "string") {
        await prisma.session.deleteMany({
          where: {
            tokenHash: hashToken(token),
          },
        });
      }

      res.clearCookie(SESSION_COOKIE, cookieOptions);

      res.json({
        message: "Logged out successfully.",
      });
    } catch (error) {
      next(error);
    }
  }
);

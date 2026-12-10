
import "dotenv/config";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import { prisma } from "./db.js";
import { HttpError } from "./errors.js";

// Routes
import { readingsRouter } from "./routes/readings.js";
import { interpretRouter } from "./routes/interpret.js";
import { authRouter } from "./routes/auth.js";
import profileRouter from "./routes/profile.js";

const app = express();

// ==========================================
// ENVIRONMENT CONFIGURATION
// ==========================================

const port = Number(process.env.PORT) || 4000;

const clientOrigin =
  process.env.CLIENT_URL || "http://localhost:5173";

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "100kb" }));

app.use(cookieParser());

app.disable("x-powered-by");

// ==========================================
// REQUEST ORIGIN PROTECTION
// ==========================================

app.use(
  (req: Request, res: Response, next: NextFunction) => {
    const safeMethods = ["GET", "HEAD", "OPTIONS"];

    if (
      !safeMethods.includes(req.method) &&
      req.headers.origin &&
      req.headers.origin !== clientOrigin
    ) {
      res.status(403).json({
        error: "Request origin not allowed.",
      });
      return;
    }

    next();
  }
);

// ==========================================
// DATABASE HEALTH CHECK
// ==========================================

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: "ok",
      database: "connected",
    });
  } catch {
    res.status(500).json({
      status: "error",
      database: "unreachable",
    });
  }
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// POST /api/auth/register
// POST /api/auth/login
// GET  /api/auth/me
// POST /api/auth/logout

app.use("/api", authRouter);

// ==========================================
// USER PROFILE ROUTES
// ==========================================

// GET /api/profile
// PUT /api/profile

app.use("/api", profileRouter);

// ==========================================
// TAROT READING ROUTES
// ==========================================

app.use("/api", readingsRouter);

// ==========================================
// AI INTERPRETATION ROUTES
// ==========================================

app.use("/api", interpretRouter);

// ==========================================
// ERROR HANDLING
// ==========================================

app.use(
  (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({
        error: err.message,
      });
      return;
    }

    if (err instanceof SyntaxError) {
      res.status(400).json({
        error: "Invalid JSON",
      });
      return;
    }

    console.error(err);

    res.status(500).json({
      error: "Something went wrong",
    });
  }
);

// ==========================================
// START SERVER
// ==========================================

app.listen(port, () => {
  console.log("----------------------------------------");
  console.log("Tarot API Server");
  console.log("----------------------------------------");
  console.log(`Server: http://localhost:${port}`);
  console.log(`Client: ${clientOrigin}`);
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
  console.log("----------------------------------------");
});

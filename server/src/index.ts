import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import { prisma } from "./db.js";
import { HttpError } from "./errors.js";
import { readingsRouter } from "./routes/readings.js";
import { interpretRouter } from "./routes/interpret.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api", interpretRouter);

// Confirms the server and database are connected.
app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(500).json({ status: "error", database: "unreachable" });
  }
});

app.use("/api", readingsRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: "Invalid JSON" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`Tarot server running on http://localhost:${port}`));
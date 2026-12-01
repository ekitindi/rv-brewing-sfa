import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth";
import { outletsRouter } from "./routes/outlets";
import { visitsRouter } from "./routes/visits";
import { collectionsRouter } from "./routes/collections";
import { reportsRouter } from "./routes/reports";
import { errorHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/auth", authRouter);
  app.use("/outlets", outletsRouter);
  app.use("/visits", visitsRouter);
  app.use("/collections", collectionsRouter);
  app.use("/reports", reportsRouter);

  app.use(errorHandler);
  return app;
}

import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { openApiSpec } from "./docs/openapi";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { regionsRouter } from "./routes/regions";
import { skusRouter } from "./routes/skus";
import { outletsRouter } from "./routes/outlets";
import { visitsRouter } from "./routes/visits";
import { collectionsRouter } from "./routes/collections";
import { targetsRouter } from "./routes/targets";
import { reportsRouter } from "./routes/reports";
import { importRouter } from "./routes/import";
import { syncRouter } from "./routes/sync";
import { errorHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/docs.json", (_req, res) => {
    res.json(openApiSpec);
  });
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use("/auth", authRouter);
  app.use("/users", usersRouter);
  app.use("/regions", regionsRouter);
  app.use("/skus", skusRouter);
  app.use("/outlets", outletsRouter);
  app.use("/visits", visitsRouter);
  app.use("/collections", collectionsRouter);
  app.use("/targets", targetsRouter);
  app.use("/reports", reportsRouter);
  app.use("/import", importRouter);
  app.use("/sync", syncRouter);

  app.use(errorHandler);
  return app;
}

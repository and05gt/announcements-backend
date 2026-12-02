import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import cookieParser from "cookie-parser";
import logger from "./src/logger.js";
import authRouter from "./src/routes/auth.routes.js";
import announcementsRouter from "./src/routes/announcements.routes.js";

import { generateOpenApiDocument } from "./src/openapi.js";
import { resolveDefault } from "./src/utils/resolve-default.js";

const app = express();

app.set("trust proxy", 1);

const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",") || [];
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

const helmetFn = resolveDefault(helmet);
const defaultHelmet = helmetFn();
const swaggerHelmet = helmetFn({
  contentSecurityPolicy: false,
});

app.use((req, res, next) => {
  if (req.path.startsWith("/api-docs")) {
    return swaggerHelmet(req, res, next);
  }
  return defaultHelmet(req, res, next);
});

app.use(
  pinoHttp({
    logger,
    customLogLevel(_req, res, err) {
      if (res.statusCode >= 500 || err) {
        return "error";
      }
      if (res.statusCode >= 400) {
        return "warn";
      }
      return "info";
    },
  }),
);

app.use(express.json());
app.use(cookieParser());

const SWAGGER_CDN_BASE =
  "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14";
const openApiDocument = generateOpenApiDocument();
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customCssUrl: `${SWAGGER_CDN_BASE}/swagger-ui.min.css`,
    customJs: [
      `${SWAGGER_CDN_BASE}/swagger-ui-bundle.min.js`,
      `${SWAGGER_CDN_BASE}/swagger-ui-standalone-preset.min.js`,
    ],
  }),
);

app.use("/auth", authRouter);
app.use("/announcements", announcementsRouter);

// 404 Not Found handler - must be after all routes
app.use((req: Request, res: Response) => {
  logger.warn(
    { method: req.method, url: req.originalUrl, status: 404 },
    "Route not found",
  );
  res.status(404).json({ error: "Not found" });
});

// Error handling middleware
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  const context = {
    method: req.method,
    url: req.originalUrl,
    ...(err.code ? { code: err.code } : {}),
  };

  if (err.type === "entity.parse.failed") {
    logger.warn(
      { ...context, status: 400 },
      "Invalid JSON format in request body",
    );
    return res.status(400).json({
      error: "Validation failed",
      details: {
        body: ["Invalid JSON format in request body"],
      },
    });
  }

  if (err.status && err.status >= 400 && err.status < 500) {
    logger.warn({ ...context, status: err.status }, err.message);
    return res.status(err.status).json({ error: err.message });
  }

  if (err.code === "P2025") {
    logger.warn({ ...context, status: 404 }, "Resource not found");
    return res.status(404).json({ error: "Resource not found" });
  }

  if (err.code === "P2002") {
    logger.warn({ ...context, status: 409 }, "Unique constraint violation");
    return res.status(409).json({ error: "Unique constraint violation" });
  }

  if (err.code === "P2003") {
    logger.warn({ ...context, status: 400 }, "Foreign key constraint failed");
    return res.status(400).json({ error: "Foreign key constraint failed" });
  }

  logger.error(
    { err, ...context, status: 500 },
    err.message || "Internal server error",
  );
  res.status(500).json({ error: "Internal server error" });
});

export default app;

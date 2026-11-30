import express, { Application } from "express";
import http from "http";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import config from "./config";
import routes from "./routes/index.api";
import { sanitizeRequest } from "./middleware/sanitize.middleware";
import { globalApiLimiter } from "./middleware/rateLimiter.middleware";
import { notFound } from "./middleware/notFound";
import { globalErrorHandler } from "./helpers/globalErrorHandler";

const app: Application = express();
app.set("trust proxy", 1);

const server = http.createServer(app);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || config.security.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

app.use(morgan(config.env === "development" ? "dev" : "short"));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(sanitizeRequest);

app.use(config.apiPrefix, globalApiLimiter, routes);

app.use(notFound);
app.use(globalErrorHandler);

export { app, server };
export default app;

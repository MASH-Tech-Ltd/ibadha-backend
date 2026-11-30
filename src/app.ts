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

// Root landing page showing visual server-live status
app.get("/", (_req, res) => {
  res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>IBADAH Backend — Live</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #062c22 0%, #0d4a3a 60%, #14634e 100%);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #f4f7f5;
      padding: 24px;
    }
    .card {
      max-width: 480px;
      width: 100%;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 20px;
      padding: 36px 28px;
      text-align: center;
      backdrop-filter: blur(12px);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(34, 197, 94, 0.18);
      border: 1px solid rgba(34, 197, 94, 0.45);
      color: #86efac;
      font-size: 13px;
      font-weight: 600;
      padding: 6px 14px;
      border-radius: 999px;
      margin-bottom: 18px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #22c55e;
      box-shadow: 0 0 10px #22c55e;
    }
    h1 { font-size: 28px; letter-spacing: 0.5px; margin-bottom: 10px; color: #facc15; }
    p { font-size: 15px; line-height: 1.6; color: #d1fae5; margin-bottom: 22px; }
    .meta {
      display: flex;
      justify-content: space-between;
      background: rgba(0, 0, 0, 0.22);
      border-radius: 12px;
      padding: 12px 16px;
      font-size: 13px;
      color: #a7f3d0;
      margin-bottom: 18px;
    }
    a {
      display: inline-block;
      text-decoration: none;
      background: #eab308;
      color: #062c22;
      font-weight: 700;
      font-size: 14px;
      padding: 10px 20px;
      border-radius: 10px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge"><span class="dot"></span> Server is Live</div>
    <h1>IBADAH Backend</h1>
    <p>All-in-one Islamic Super App API is up and running cleanly.</p>
    <div class="meta">
      <span>API: <strong>${config.apiPrefix}</strong></span>
      <span>Env: <strong>${config.env}</strong></span>
    </div>
    <a href="${config.apiPrefix}/ping">Check /ping Health</a>
  </div>
</body>
</html>`);
});

app.use(config.apiPrefix, globalApiLimiter, routes);

app.use(notFound);
app.use(globalErrorHandler);

export { app, server };
export default app;

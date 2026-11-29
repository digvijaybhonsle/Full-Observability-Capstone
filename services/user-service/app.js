import express from "express";
import { randomUUID } from "node:crypto";
import { trace, isSpanContextValid } from "@opentelemetry/api";
import { metricsHandler, metricsMiddleware } from "./metrics.js";

const app = express();

const PORT = process.env.PORT || 3001;
const SERVICE_NAME = process.env.SERVICE_NAME || "user-service";

// Temporary in-memory user data.
// A database can be integrated in a later phase.
const users = {
  "1": {
    id: "1",
    name: "Rahul Sharma",
    email: "rahul@example.com"
  },
  "2": {
    id: "2",
    name: "Priya Patel",
    email: "priya@example.com"
  }
};

// Generate or reuse a request ID.
app.use((req, res, next) => {
  req.requestId = req.headers["x-request-id"] || randomUUID();

  res.setHeader("X-Request-ID", req.requestId);

  req.startTime = Date.now();

  next();
});

// Parse incoming JSON.
app.use(express.json({ limit: "100kb" }));

// Log every completed request as JSON.
app.use((req, res, next) => {
  const activeSpanContext = trace.getActiveSpan()?.spanContext();

  res.on("finish", () => {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: res.statusCode >= 500 ? "error" : "info",
      service: SERVICE_NAME,
      message: "HTTP request completed",
      requestId: req.requestId,
      trace_id: activeSpanContext && isSpanContextValid(activeSpanContext)
        ? activeSpanContext.traceId
        : undefined,
      span_id: activeSpanContext && isSpanContextValid(activeSpanContext)
        ? activeSpanContext.spanId
        : undefined,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - req.startTime
    }));
  });

  next();
});

// Liveness endpoint.
// Prometheus metrics endpoint. Keep it before the metrics middleware
// so Prometheus scrapes do not count as application requests.
app.get("/metrics", metricsHandler);

// Collect metrics for application HTTP requests.
app.use(metricsMiddleware);

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    service: SERVICE_NAME
  });
});

// Readiness endpoint.
app.get("/ready", (req, res) => {
  res.status(200).json({
    status: "ready",
    service: SERVICE_NAME
  });
});

// Return all users.
app.get("/users", (req, res) => {
  res.status(200).json({
    data: Object.values(users)
  });
});

// Return one user.
app.get("/users/:id", (req, res) => {
  const user = users[req.params.id];

  if (!user) {
    return res.status(404).json({
      error: {
        code: "USER_NOT_FOUND",
        message: "User does not exist"
      }
    });
  }

  return res.status(200).json({
    data: user
  });
});

// Handle unknown routes.
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "Endpoint does not exist"
    }
  });
});

// Centralized error handler.
app.use((err, req, res, next) => {
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "error",
    service: SERVICE_NAME,
    message: err.message,
    requestId: req.requestId
  }));

  res.status(err.status || 500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: err.status === 400
        ? "Invalid request body"
        : "Internal server error"
    }
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "info",
    service: SERVICE_NAME,
    message: "User Service started",
    port: Number(PORT)
  }));
});

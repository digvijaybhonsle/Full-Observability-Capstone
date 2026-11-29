import express from "express";
import { randomUUID } from "node:crypto";
import { trace, isSpanContextValid, context } from "@opentelemetry/api";
import { metricsHandler, metricsMiddleware } from "./metrics.js";

const app = express();

const PORT = process.env.PORT || 3003;
const SERVICE_NAME = process.env.SERVICE_NAME || "payment-service";

app.use((req, res, next) => {
  req.requestId = req.headers["x-request-id"] || randomUUID();

  res.setHeader("X-Request-ID", req.requestId);

  req.startTime = Date.now();

  next();
});

app.use(express.json({ limit: "100kb" }));

app.use((req, res, next) => {
  const activeSpanContext = trace
  .getSpan(context.active())
  ?.spanContext();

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

app.get("/ready", (req, res) => {
  res.status(200).json({
    status: "ready",
    service: SERVICE_NAME
  });
});

app.post("/payments", (req, res) => {
  const { orderId, userId, amount, simulateFailure } = req.body;

  if (
    !orderId ||
    !userId ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  ) {
    return res.status(400).json({
      error: {
        code: "INVALID_PAYMENT",
        message: "Valid orderId, userId and positive amount are required"
      }
    });
  }

  const paymentId = randomUUID();

  // Simulate a declined payment.
  if (simulateFailure === true) {
    console.warn(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "warn",
      service: SERVICE_NAME,
      message: "Payment declined",
      requestId: req.requestId,
      orderId,
      paymentId
    }));

    return res.status(402).json({
      error: {
        code: "PAYMENT_DECLINED",
        message: "Payment could not be processed"
      },
      data: {
        paymentId,
        status: "DECLINED"
      }
    });
  }

  // Simulate a successful payment.
  return res.status(201).json({
    data: {
      paymentId,
      orderId,
      userId,
      amount: Number(amount),
      currency: "USD",
      status: "SUCCEEDED"
    }
  });
});

app.use((req, res) => {
  res.status(404).json({
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "Endpoint does not exist"
    }
  });
});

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
    message: "Payment Service started",
    port: Number(PORT)
  }));
});

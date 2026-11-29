import express from "express";
import { randomUUID } from "node:crypto";
import { trace, isSpanContextValid } from "@opentelemetry/api";
import { metricsHandler, metricsMiddleware } from "./metrics.js";

const app = express();

const PORT = process.env.PORT || 3002;
const SERVICE_NAME = process.env.SERVICE_NAME || "order-service";

const USER_SERVICE_URL =
  process.env.USER_SERVICE_URL || "http://user-service:3001";

const PAYMENT_SERVICE_URL =
  process.env.PAYMENT_SERVICE_URL || "http://payment-service:3003";

// Temporary in-memory order storage.
const orders = new Map();

app.use((req, res, next) => {
  req.requestId = req.headers["x-request-id"] || randomUUID();

  res.setHeader("X-Request-ID", req.requestId);

  req.startTime = Date.now();

  next();
});

app.use(express.json({ limit: "100kb" }));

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

// Create a new order.
app.post("/orders", async (req, res) => {
  try {
    const { userId, items, totalAmount, simulateFailure = false } = req.body;

    if (
      !userId ||
      !Array.isArray(items) ||
      items.length === 0 ||
      !Number.isFinite(Number(totalAmount)) ||
      Number(totalAmount) <= 0
    ) {
      return res.status(400).json({
        error: {
          code: "INVALID_ORDER",
          message: "Valid userId, non-empty items and positive totalAmount are required"
        }
      });
    }

    // Step 1: Check whether the user exists.
    let userResponse;

    try {
      userResponse = await fetch(
        `${USER_SERVICE_URL}/users/${encodeURIComponent(userId)}`,
        {
          headers: {
            "X-Request-ID": req.requestId
          },
          signal: AbortSignal.timeout(3000)
        }
      );
    } catch (error) {
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "error",
        service: SERVICE_NAME,
        message: "User Service unavailable",
        requestId: req.requestId,
        error: error.message
      }));

      return res.status(503).json({
        error: {
          code: "USER_SERVICE_UNAVAILABLE",
          message: "Unable to contact User Service"
        }
      });
    }

    if (userResponse.status === 404) {
      return res.status(404).json({
        error: {
          code: "USER_NOT_FOUND",
          message: "Cannot create order for an unknown user"
        }
      });
    }

    if (!userResponse.ok) {
      return res.status(503).json({
        error: {
          code: "USER_SERVICE_ERROR",
          message: "User Service returned an unexpected response"
        }
      });
    }

    const userResult = await userResponse.json();
    const user = userResult.data;

    // Step 2: Generate an order ID.
    const orderId = randomUUID();

    // Step 3: Request payment processing.
    let paymentResponse;

    try {
      paymentResponse = await fetch(
        `${PAYMENT_SERVICE_URL}/payments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Request-ID": req.requestId
          },
          body: JSON.stringify({
            orderId,
            userId,
            amount: Number(totalAmount),
            simulateFailure
          }),
          signal: AbortSignal.timeout(3000)
        }
      );
    } catch (error) {
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "error",
        service: SERVICE_NAME,
        message: "Payment Service unavailable",
        requestId: req.requestId,
        orderId,
        error: error.message
      }));

      return res.status(503).json({
        error: {
          code: "PAYMENT_SERVICE_UNAVAILABLE",
          message: "Unable to contact Payment Service"
        }
      });
    }

    const paymentResult = await paymentResponse.json();

    // Step 4: Handle declined payments.
    if (paymentResponse.status === 402) {
      const failedOrder = {
        orderId,
        userId,
        userName: user.name,
        items,
        totalAmount: Number(totalAmount),
        status: "PAYMENT_FAILED",
        paymentId: paymentResult.data?.paymentId || null,
        requestId: req.requestId,
        createdAt: new Date().toISOString()
      };

      orders.set(orderId, failedOrder);

      return res.status(409).json({
        data: failedOrder,
        error: paymentResult.error
      });
    }

    if (!paymentResponse.ok) {
      return res.status(503).json({
        error: {
          code: "PAYMENT_SERVICE_ERROR",
          message: "Payment Service returned an unexpected response"
        }
      });
    }

    // Step 5: Save successful order.
    const order = {
      orderId,
      userId,
      userName: user.name,
      items,
      totalAmount: Number(totalAmount),
      status: "PAID",
      paymentId: paymentResult.data.paymentId,
      requestId: req.requestId,
      createdAt: new Date().toISOString()
    };

    orders.set(orderId, order);

    return res.status(201).json({
      data: order
    });

  } catch (error) {
    console.error(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "error",
      service: SERVICE_NAME,
      message: "Order creation failed",
      requestId: req.requestId,
      error: error.message
    }));

    return res.status(500).json({
      error: {
        code: "ORDER_CREATION_FAILED",
        message: "Unable to create order"
      }
    });
  }
});

// Retrieve an existing order.
app.get("/orders/:id", (req, res) => {
  const order = orders.get(req.params.id);

  if (!order) {
    return res.status(404).json({
      error: {
        code: "ORDER_NOT_FOUND",
        message: "Order does not exist"
      }
    });
  }

  return res.status(200).json({
    data: order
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
    message: "Order Service started",
    port: Number(PORT),
    userService: USER_SERVICE_URL,
    paymentService: PAYMENT_SERVICE_URL
  }));
});

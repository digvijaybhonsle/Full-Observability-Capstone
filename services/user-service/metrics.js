import client from "prom-client";

const register = new client.Registry();

// Every metric will include the service name.
register.setDefaultLabels({
  service: process.env.SERVICE_NAME || "unknown-service",
});

// Collect Node.js runtime and process metrics.
client.collectDefaultMetrics({
  register,
  prefix: "nodejs_",
});

// Count completed HTTP requests.
const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

// Measure HTTP request duration in seconds.
const httpRequestDurationSeconds = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

// Track requests currently being processed.
const httpActiveRequests = new client.Gauge({
  name: "http_active_requests",
  help: "Number of HTTP requests currently being processed",
  labelNames: ["method"],
  registers: [register],
});

export function metricsMiddleware(req, res, next) {
  const method = req.method;
  const endTimer = httpRequestDurationSeconds.startTimer();

  httpActiveRequests.inc({ method });

  let recorded = false;

  function recordMetrics() {
    // A response can emit both close and finish; record it only once.
    if (recorded) return;
    recorded = true;

    // Use Express route patterns, not raw URLs, to avoid high-cardinality labels.
    const route = req.route
      ? `${req.baseUrl || ""}${req.route.path}`
      : "unmatched";

    // 499 represents a connection closed before the response finished.
    const statusCode = res.writableFinished
      ? String(res.statusCode)
      : "499";

    const labels = {
      method,
      route,
      status_code: statusCode,
    };

    httpRequestsTotal.inc(labels);
    endTimer(labels);
    httpActiveRequests.dec({ method });
  }

  res.once("finish", recordMetrics);
  res.once("close", recordMetrics);

  next();
}

export async function metricsHandler(req, res) {
  try {
    res.set("Content-Type", register.contentType);
    res.end(await register.metrics());
  } catch (error) {
    console.error("Failed to collect Prometheus metrics:", error);
    res.status(500).end("Failed to collect metrics");
  }
}

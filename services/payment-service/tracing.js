import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";

// Send traces to the OpenTelemetry Collector over OTLP HTTP.
const traceExporter = new OTLPTraceExporter({
  url:
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
    "http://otel-collector:4318/v1/traces",
});

// Automatically instrument Node.js HTTP and Express operations.
const sdk = new NodeSDK({
  traceExporter,
  instrumentations: [
    getNodeAutoInstrumentations(),
  ],
});

sdk.start();

console.log(
  JSON.stringify({
    timestamp: new Date().toISOString(),
    level: "info",
    message: "OpenTelemetry tracing initialized",
    service: process.env.OTEL_SERVICE_NAME || "unknown-service",
    collector:
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
      "http://otel-collector:4318/v1/traces",
  })
);

// Flush pending spans during container shutdown.
async function shutdown() {
  try {
    await sdk.shutdown();
    console.log("OpenTelemetry SDK shut down successfully");
  } catch (error) {
    console.error("OpenTelemetry shutdown failed:", error);
  }
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

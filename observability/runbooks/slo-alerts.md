# SLO Burn-Rate Alert Runbook

## SLO Targets
- Availability: 99.9%
- Latency under 500ms: 95%
- Payment success: 99.5%

## Alert Thresholds
- Availability Critical: 1.44%, 1h and 5m, for 2m
- Availability Warning: 0.6%, 6h and 30m, for 5m
- Latency Critical: 72%, 1h and 5m, for 2m
- Latency Warning: 30%, 6h and 30m, for 5m
- Payment Critical: 7.2%, 1h and 5m, for 2m
- Payment Warning: 3%, 6h and 30m, for 5m

## Incident Response
1. Identify alert name, severity and affected service.
2. Open the Grafana SLO dashboard.
3. Check request rate, errors and latency in Prometheus.
4. Inspect application logs in Loki.
5. Follow trace IDs in Tempo.
6. Fix the root cause.
7. Verify recovery using metrics, logs and traces.

## Availability Investigation
Target: 99.9%.

Check HTTP 5xx error ratio:

`sum(rate(http_requests_total{status_code=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))`

Investigate application errors, failed downstream calls, timeouts and service health.

## Latency Investigation
Target: 95% of requests under 500ms.

Check:

`sum(rate(http_request_duration_seconds_bucket{le="0.5"}[5m])) / sum(rate(http_request_duration_seconds_count[5m]))`

Investigate slow endpoints, downstream latency, CPU and memory pressure.

## Payment Investigation
Target: 99.5% successful payments.

HTTP 201 is successful. HTTP 402 declines count against payment success, but not availability 5xx errors.

Check payment response codes:

`sum by (status_code) (increase(http_requests_total{service="payment-service",method="POST",route="/payments"}[15m]))`

Investigate declines, validation failures and unexpected responses.

## Logs and Traces

Inspect service logs:

`docker compose logs --since=15m user-service`

`docker compose logs --since=15m order-service`

`docker compose logs --since=15m payment-service`

Use Grafana Loki to search logs by trace_id and Tempo to inspect distributed traces.

## Recovery Verification
1. Confirm affected services are healthy.
2. Send a normal test request.
3. Verify expected responses and metrics.
4. Confirm application errors have stopped.
5. Verify new traces complete successfully.
6. Confirm the alert resolves in Alertmanager.

## Operational Notes
- Investigate before silencing alerts.
- Avoid simulated failures outside controlled tests.
- Keep trace IDs as log fields, not Loki labels.
- Record incident causes and remediation actions.

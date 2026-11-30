# High Application Error Rate Runbook

## 1. Purpose

This runbook explains how to investigate increased HTTP 5xx
errors across the User, Order and Payment services.

## 2. Symptoms

- HTTP 5xx error rate increases.
- SLO burn-rate alerts become pending or firing.
- Users experience failed API requests.
- Application logs contain unexpected errors.
- Downstream service calls fail or time out.

## 3. Identify the Affected Service

### Check HTTP 5xx Error Rate

```promql
sum by (service) (
  rate(http_requests_total{status_code=~"5.."}[5m])
)
```

### Check HTTP 5xx Error Ratio

```promql
sum by (service) (
  rate(http_requests_total{status_code=~"5.."}[5m])
)
/
sum by (service) (
  rate(http_requests_total[5m])
)
```

If there is no traffic, the error ratio may be unavailable.
Confirm that requests exist before interpreting the result.

## 4. Investigate Application Logs

Check recent logs for the affected service:

```bash
docker compose logs --since=15m --no-color order-service
```

Replace `order-service` with `user-service` or
`payment-service` when investigating another service.

Look for:

- Unexpected HTTP 5xx responses.
- Downstream service failures.
- Connection errors and timeouts.
- Repeated application exceptions.

## 5. Investigate Distributed Traces

1. Open Grafana and navigate to Explore.
2. Select the Tempo datasource.
3. Search for traces belonging to the affected service.
4. Inspect failed spans and downstream calls.
5. Identify where the request is failing.

Use the trace ID from application logs to correlate
the request across services.

## 6. Verify Recovery

After resolving the issue, check the HTTP 5xx rate:

```promql
sum by (service) (
  rate(http_requests_total{status_code=~"5.."}[5m])
)
```

Confirm that:

- The affected service is healthy.
- HTTP 5xx errors have returned to an acceptable level.
- Relevant SLO alerts have resolved.
- Logs and traces no longer show the same failure.

## 7. Recovery Checklist

- Identify the affected service.
- Investigate application logs and distributed traces.
- Resolve the underlying application or dependency issue.
- Verify service health and HTTP error rates.
- Confirm that relevant alerts have resolved.

# Incident Simulation Runbook

## 1. Purpose

This runbook documents a controlled service outage
to verify end-to-end monitoring and alert delivery.

## 2. Components Verified

- Docker Compose service recovery
- Blackbox Exporter health probing
- Prometheus alert evaluation
- Alertmanager notification routing
- Python webhook alert receiver
- Firing and resolved alert notifications

## 3. Simulate a Service Outage

Stop the user service:

```bash
docker compose stop user-service
```

Check the Blackbox probe:

```bash
curl -sG http://localhost:4104/api/v1/query \
  --data-urlencode \
  'query=probe_success{instance="http://user-service:3001/health"}'
```

Expected result: `0`.

Wait for the configured `for: 1m` duration, then check Prometheus:

```bash
curl -s http://localhost:4104/api/v1/alerts | python3 -m json.tool
```

Expected alert: `ServiceEndpointDown` with state `firing`.

## 4. Restore the Service

Restart the user service:

```bash
docker compose start user-service
```

Verify application health:

```bash
curl -s http://localhost:4101/health
```

Verify Blackbox recovery:

```bash
curl -sG http://localhost:4104/api/v1/query \
  --data-urlencode \
  'query=probe_success{instance="http://user-service:3001/health"}'
```

Expected result: `1`.

## 5. Verify Alert Resolution

Check the webhook receiver logs:

```bash
docker compose logs --since=15m alert-receiver \
  | grep -A12 -B3 '"status": "resolved"'
```

Expected result: a resolved notification for
`ServiceEndpointDown`.

The receiver should accept the webhook with HTTP 200.

## 6. Expected Results

The controlled outage test is successful when:

- Blackbox detects the unavailable endpoint.
- Prometheus raises `ServiceEndpointDown`.
- Alertmanager forwards the firing notification.
- The webhook receiver responds with HTTP 200.
- The service recovers after restart.
- Blackbox reports `probe_success = 1`.
- Alertmanager forwards the resolved notification.

## 7. Verification Status

**Result: PASSED**

The user-service outage and recovery lifecycle was
successfully verified on 2026-11-30.

# Blackbox Monitoring Runbook

## 1. Purpose
Blackbox Exporter performs external HTTP probes against application health endpoints.
It verifies whether services are reachable and responding successfully.

## 2. Monitored Endpoints

| Service | Endpoint |
|---|---|
| User Service | http://user-service:3001/health |
| Order Service | http://order-service:3002/health |
| Payment Service | http://payment-service:3003/health |

## 3. Important Metrics

- `probe_success`: 1 means probe succeeded; 0 means probe failed.
- `probe_duration_seconds`: Total probe duration.
- `probe_http_status_code`: HTTP response status code.

## 4. Alert Configuration

Alert: ServiceEndpointDown

Expression:
`probe_success == 0`

Duration: 1 minute

Severity: Critical

The alert is sent to Alertmanager, which forwards notifications to the webhook receiver.

## 5. Troubleshooting

### Step 1: Check probe results

```promql
probe_success{job="blackbox-http"}
```

### Step 2: Check Prometheus targets

Open http://localhost:4104/targets

Verify the `blackbox-http` scrape job is UP.

### Step 3: Check exporter logs

```bash
docker compose logs --tail=50 blackbox-exporter
```

### Step 4: Test an endpoint directly

```bash
curl -s "http://localhost:4110/probe?target=http://user-service:3001/health&module=http_2xx"
```

Check `probe_success` in the output.

### Step 5: Check alert state

Open http://localhost:4104/alerts

Look for `ServiceEndpointDown`.

## 6. Failure and Recovery Test

Stop the User Service:

```bash
docker compose stop user-service
```

Wait more than one minute and verify that `ServiceEndpointDown` fires.

Restore the service:

```bash
docker compose start user-service
```

Verify that the probe returns 1 and the alert becomes resolved.

## 7. Grafana Dashboard

Dashboard: Blackbox Endpoint Monitoring

http://localhost:4106/d/fos-blackbox-monitoring/blackbox-endpoint-monitoring

Panels:
- Endpoint Availability
- HTTP Response Status
- Probe Response Time
- Probe Success Over Time
- Active Endpoint-Down Alerts

## 8. Operational Notes

- Blackbox monitoring checks actual endpoint availability.
- Prometheus application metrics provide internal application visibility.
- Investigate network connectivity, service health, and exporter logs when probes fail.

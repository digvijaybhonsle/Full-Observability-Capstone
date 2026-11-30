# Full Observability Stack Capstone

A Docker Compose-based observability platform for monitoring a containerized microservices application using metrics, logs, distributed traces, endpoint probing, dashboards, and alerting.

## Architecture

![Full Observability Stack Architecture](docs/architecture/full-observability-stack.png)

The platform contains three Node.js microservices:

- **User Service** — manages user lookup operations.
- **Order Service** — coordinates order workflows.
- **Payment Service** — processes payment requests.

The observability platform collects and correlates telemetry across the services:

- **Metrics:** Prometheus and Grafana Mimir
- **Logs:** Grafana Alloy and Loki
- **Traces:** OpenTelemetry Collector and Grafana Tempo
- **Visualization:** Grafana
- **Endpoint Monitoring:** Prometheus Blackbox Exporter
- **Alerting:** Prometheus, Alertmanager, and a Python webhook receiver

The stack runs locally using Docker Compose. Kubernetes is not required.

## Technology Stack

| Component | Technology |
|---|---|
| Application Runtime | Node.js 22 |
| Backend Framework | Express.js |
| Containerization | Docker and Docker Compose |
| Metrics Collection | Prometheus |
| Metrics Storage | Grafana Mimir |
| Log Collection | Grafana Alloy |
| Log Storage | Grafana Loki |
| Distributed Tracing | OpenTelemetry Collector |
| Trace Storage | Grafana Tempo |
| Visualization | Grafana |
| Endpoint Monitoring | Prometheus Blackbox Exporter |
| Alert Management | Alertmanager |
| Webhook Receiver | Python |
| CI/CD | GitHub Actions |

## Service Ports

| Service | Host Port |
|---|---:|
| User Service | 4101 |
| Order Service | 4102 |
| Payment Service | 4103 |
| Prometheus | 4104 |
| Grafana Mimir | 4105 |
| Grafana | 4106 |
| Loki | 4107 |
| Grafana Alloy | 4108 |
| Alertmanager | 4109 |
| Blackbox Exporter | 4110 |
| Grafana Tempo | 4111 |

The microservices communicate internally through the Docker Compose network. Internal application ports are 3001, 3002, and 3003 respectively.

## Prerequisites

Install the following tools:

- Docker Engine
- Docker Compose plugin
- Git
- Node.js 22 (for running smoke tests locally)

Verify the installations:

```bash
docker --version
docker compose version
git --version
node --version
```

## Clone the Repository

```bash
git clone https://github.com/digvijaybhonsle/Full-Observability-Capstone.git

cd Full-Observability-Capstone
```

## Start the Stack

Validate the Compose configuration:

```bash
docker compose config --quiet
```

Build and start all services:

```bash
docker compose up -d --build
```

Check container status:

```bash
docker compose ps
```

View service logs:

```bash
docker compose logs -f
```

Stop the stack:

```bash
docker compose down
```

To stop the stack without deleting persistent volumes, do not add the `-v` option.

## Observability Features

### Grafana Dashboards

Grafana provides three provisioned dashboards:

| Dashboard | UID |
|---|---|
| Microservices Observability Overview | `fos-microservices-overview` |
| SLO & Error Budget Dashboard | `fos-slo-error-budget` |
| Blackbox Endpoint Monitoring | `fos-blackbox-monitoring` |

Open Grafana:

http://localhost:4106

### Metrics Monitoring

Prometheus collects application and infrastructure metrics.

Key metrics include:

- HTTP request rate
- HTTP 5xx error rate
- HTTP request latency
- Service availability
- SLO compliance
- Error budget remaining
- Blackbox probe success

Prometheus UI:

http://localhost:4104

Mimir UI:

http://localhost:4105

### Centralized Logging

Grafana Alloy collects container logs and forwards them to Loki.

Logs include structured application fields such as:

- Service name
- Log level
- Request ID
- Trace ID
- Span ID

Loki:

http://localhost:4107

### Distributed Tracing

OpenTelemetry instrumentation exports distributed traces to Tempo through the OpenTelemetry Collector.

Grafana supports cross-signal correlation between:

- Metrics and traces
- Logs and traces
- Service-level telemetry

Tempo:

http://localhost:4111

### Endpoint Monitoring

Blackbox Exporter probes the health endpoints of all three microservices.

Important metric:

```promql
probe_success{job="blackbox-http"}
```

A value of `1` indicates a successful probe; `0` indicates failure.

## Service Level Objectives (SLOs)

The platform evaluates service reliability using availability, latency, and payment success objectives.

The SLO monitoring system includes:

- Availability error-budget tracking
- Latency under 500 ms tracking
- Payment success tracking
- Multi-window burn-rate alerts
- Warning and critical alert severities

SLO recording rules and alert rules are maintained in:

```text
observability/prometheus/rules/
```

## Alerting and Notifications

Prometheus evaluates alert rules and forwards firing and resolved alerts to Alertmanager.

Alertmanager routes notifications to the Python webhook receiver.

The notification pipeline is:

```text
Prometheus
    |
    v
Alertmanager
    |
    v
Python Webhook Receiver
```

Alertmanager:

http://localhost:4109

## Runbooks and Incident Response

Operational documentation is available under:

```text
observability/runbooks/
```

| Runbook | Purpose |
|---|---|
| `slo-alerts.md` | SLO burn-rate investigation |
| `blackbox-monitoring.md` | Endpoint availability troubleshooting |
| `high-error-rate.md` | Application error investigation |
| `incident-simulation.md` | Controlled outage and alert lifecycle verification |

The incident simulation validates endpoint failure detection, Prometheus alert evaluation, Alertmanager routing, webhook delivery, service recovery, and resolved notifications.

## Testing

The project includes an automated smoke-test suite covering:

- User Service health
- Order Service health
- Payment Service health
- User lookup
- Unknown user handling
- Successful order workflow
- Failed payment workflow
- Invalid order validation

Run the smoke tests locally after starting the microservices:

```bash
node tests/smoke-test.mjs
```

## Continuous Integration

GitHub Actions runs automated validation on:

- Pushes to `main`
- Pull requests targeting `main`

Workflow file:

```text
.github/workflows/ci.yml
```

The CI pipeline:

1. Checks out the repository.
2. Sets up Node.js 22.
3. Validates Docker Compose configuration.
4. Builds the three microservices.
5. Starts the microservices.
6. Waits for container health checks.
7. Runs the smoke tests.
8. Collects service logs if a step fails.
9. Stops the containers.

## Repository Structure

```text

full-observability-stack/
├── .github/
│   └── workflows/
│       └── ci.yml
├── docs/
│   └── architecture/
│       ├── full-observability-stack.dot
│       └── full-observability-stack.png
├── observability/
│   ├── alert-receiver/
│   ├── alertmanager/
│   ├── alloy/
│   ├── blackbox/
│   ├── grafana/
│   │   ├── dashboards/
│   │   └── provisioning/
│   ├── loki/
│   ├── mimir/
│   ├── otel-collector/
│   ├── prometheus/
│   │   └── rules/
│   ├── runbooks/
│   └── tempo/
├── services/
│   ├── user-service/
│   ├── order-service/
│   └── payment-service/
├── tests/
│   └── smoke-test.mjs
├── docker-compose.yml
└── README.md
```
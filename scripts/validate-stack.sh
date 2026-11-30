#!/bin/bash

set -u

PASS=0
FAIL=0

check() {
  NAME="$1"
  URL="$2"

  if curl -fsS --max-time 5 "$URL" >/dev/null; then
    echo "[PASS] $NAME"
    PASS=$((PASS + 1))
  else
    echo "[FAIL] $NAME"
    FAIL=$((FAIL + 1))
  fi
}

echo "===== OBSERVABILITY STACK VALIDATION ====="

check "User Service" "http://localhost:4101/health"
check "Order Service" "http://localhost:4102/health"
check "Payment Service" "http://localhost:4103/health"
check "Prometheus" "http://localhost:4104/-/healthy"
check "Mimir" "http://localhost:4105/ready"
check "Tempo" "http://localhost:4111/ready"
check "Grafana" "http://localhost:4106/api/health"
check "Loki" "http://localhost:4107/ready"
check "Alertmanager" "http://localhost:4109/-/healthy"
check "Blackbox Exporter" "http://localhost:4110/"

echo ""
echo "Passed: $PASS"
echo "Failed: $FAIL"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi

echo "All checked components are healthy."
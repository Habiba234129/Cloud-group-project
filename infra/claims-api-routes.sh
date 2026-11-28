#!/usr/bin/env bash
# Adds the claims routes to the existing API. Anything not listed here is rejected by the gateway.
set -euo pipefail
API_ID=137b6615e4

INT_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" --query 'Items[0].IntegrationId' --output text)
echo "integration: $INT_ID"

for ROUTE in "GET /api/claims" "POST /api/claims" "GET /api/claims/{id}"; do
  aws apigatewayv2 create-route --api-id "$API_ID" --route-key "$ROUTE" --target "integrations/$INT_ID" > /dev/null
  echo "route added: $ROUTE"
done
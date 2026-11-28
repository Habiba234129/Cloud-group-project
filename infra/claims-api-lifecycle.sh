#!/usr/bin/env bash
# Adds the claim lifecycle routes (submit, withdraw). They go to the WRITE function.
set -euo pipefail
API_ID=137b6615e4

INT_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" \
  --query "Items[?contains(IntegrationUri, 'g27-claims-write-fn')].IntegrationId" --output text)
echo "write integration: $INT_ID"

for ROUTE in "POST /api/claims/{id}/submit" "POST /api/claims/{id}/withdraw"; do
  aws apigatewayv2 create-route --api-id "$API_ID" --route-key "$ROUTE" --target "integrations/$INT_ID" > /dev/null
  echo "route added: $ROUTE"
done
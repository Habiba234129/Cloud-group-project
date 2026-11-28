#!/usr/bin/env bash
# Draft delete -> write function, summary -> read function.
set -euo pipefail
API_ID=137b6615e4

WRITE_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" \
  --query "Items[?contains(IntegrationUri, 'g27-claims-write-fn')].IntegrationId" --output text)
READ_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" \
  --query "Items[?contains(IntegrationUri, 'g27-claims-read-fn')].IntegrationId" --output text)

aws apigatewayv2 create-route --api-id "$API_ID" --route-key "DELETE /api/claims/{id}" --target "integrations/$WRITE_ID" > /dev/null
echo "route added: DELETE /api/claims/{id} -> write function"
aws apigatewayv2 create-route --api-id "$API_ID" --route-key "GET /api/claims/summary" --target "integrations/$READ_ID" > /dev/null
echo "route added: GET /api/claims/summary -> read function"
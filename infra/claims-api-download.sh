#!/usr/bin/env bash
# Receipt download: GET -> read function.
set -euo pipefail
API_ID=137b6615e4

READ_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" \
  --query "Items[?contains(IntegrationUri, 'g27-claims-read-fn')].IntegrationId" --output text)

aws apigatewayv2 create-route --api-id "$API_ID" --route-key "GET /api/claims/{id}/receipts/{receiptId}" --target "integrations/$READ_ID" > /dev/null
echo "route added: GET /api/claims/{id}/receipts/{receiptId} -> read function"
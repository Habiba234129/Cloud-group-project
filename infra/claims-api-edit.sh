#!/usr/bin/env bash
# PUT /api/claims/{id} -> write function; the browser may now use PUT.
set -euo pipefail
API_ID=137b6615e4
WRITE_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" \
  --query "Items[?contains(IntegrationUri, 'g27-claims-write-fn')].IntegrationId" --output text)
aws apigatewayv2 create-route --api-id "$API_ID" --route-key "PUT /api/claims/{id}" --target "integrations/$WRITE_ID" > /dev/null
echo "route added: PUT /api/claims/{id} -> write function"
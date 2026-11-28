#!/usr/bin/env bash
# Browser access: the "prod" stage (matches frontend/js/config.js) and CORS for the frontend origin.
set -euo pipefail
API_ID=137b6615e4
ORIGIN=${FRONTEND_ORIGIN:-http://localhost:8080}

if ! aws apigatewayv2 get-stage --api-id "$API_ID" --stage-name prod > /dev/null 2>&1; then
  aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name prod --auto-deploy > /dev/null
  echo "stage prod created"
fi

aws apigatewayv2 update-api --api-id "$API_ID" --cors-configuration "{\"AllowOrigins\":[\"$ORIGIN\"],\"AllowMethods\":[\"GET\",\"POST\",\"PUT\",\"DELETE\",\"OPTIONS\"],\"AllowHeaders\":[\"authorization\",\"content-type\",\"idempotency-key\"],\"MaxAge\":300}" > /dev/null
echo "CORS set for $ORIGIN"
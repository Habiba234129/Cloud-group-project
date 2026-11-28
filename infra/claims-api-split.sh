#!/usr/bin/env bash
# Sends POST /api/claims to the write function. GET routes stay on the read function.
set -euo pipefail
API_ID=137b6615e4
FN=g27-claims-write-fn

OLD_URI=$(aws apigatewayv2 get-integrations --api-id "$API_ID" --query 'Items[0].IntegrationUri' --output text)
NEW_URI=${OLD_URI/g27-claims-read-fn/$FN}
echo "new target: $NEW_URI"

INT_ID=$(aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY \
  --integration-uri "$NEW_URI" --payload-format-version 1.0 --query IntegrationId --output text)

ROUTE_ID=$(aws apigatewayv2 get-routes --api-id "$API_ID" \
  --query "Items[?RouteKey=='POST /api/claims'].RouteId" --output text)
aws apigatewayv2 update-route --api-id "$API_ID" --route-id "$ROUTE_ID" --target "integrations/$INT_ID" > /dev/null

aws lambda add-permission --function-name "$FN" --statement-id apigw-invoke \
  --action lambda:InvokeFunction --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:us-east-1:000000000000:$API_ID/*/*" > /dev/null
echo "POST /api/claims now goes to $FN"
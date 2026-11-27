#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
FN=g27-claims-read-fn
FN_ARN=arn:aws:lambda:us-east-1:000000000000:function:$FN
NAME=g27-claims-api

API_ID=$(aws apigatewayv2 get-apis \
  --query "Items[?Name=='$NAME'].ApiId | [0]" --output text)

if [ "$API_ID" = "None" ] || [ -z "$API_ID" ]; then
  echo "1/4 Creating API"
  API_ID=$(aws apigatewayv2 create-api --name $NAME \
    --protocol-type HTTP --query ApiId --output text)

  echo "2/4 Connecting API to the Lambda function"
  INT_ID=$(aws apigatewayv2 create-integration --api-id $API_ID \
    --integration-type AWS_PROXY --integration-uri $FN_ARN \
    --payload-format-version 1.0 --query IntegrationId --output text)

  echo "3/4 Route allow-list: ONLY GET /api/health"
  aws apigatewayv2 create-route --api-id $API_ID \
    --route-key "GET /api/health" --target integrations/$INT_ID >/dev/null

  echo "4/4 Stage"
  aws apigatewayv2 create-stage --api-id $API_ID \
    --stage-name '$default' --auto-deploy >/dev/null
else
  echo "API already exists"
fi

aws lambda add-permission --function-name $FN \
  --statement-id apigw-health --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:us-east-1:000000000000:$API_ID/*/*/api/health" \
  >/dev/null 2>&1 || true

echo "API ID: $API_ID"
echo "URL: http://$API_ID.execute-api.localhost.floci.io:4566/api/health"
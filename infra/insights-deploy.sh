#!/usr/bin/env bash
# Deploys the Insights service to Floci: IAM role + policy, Lambda, HTTP API Gateway (route allow-list).
# Run from the project root:  bash infra/insights-deploy.sh
set -euo pipefail
export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
ACCOUNT=000000000000; REGION=us-east-1
FN=g27-insights-fn; ROLE=g27-insights-role; POLICY=g27-insights-policy; NAME=g27-insights-api
FN_ARN=arn:aws:lambda:$REGION:$ACCOUNT:function:$FN

echo "1/5 IAM role and least-privilege policy"
aws iam create-role --role-name $ROLE --assume-role-policy-document file://infra/iam/trust-policy.json >/dev/null 2>&1 || echo "  role already exists"
aws iam create-policy --policy-name $POLICY --policy-document file://infra/iam/insights-policy.json >/dev/null 2>&1 || echo "  policy already exists"
aws iam attach-role-policy --role-name $ROLE --policy-arn arn:aws:iam::$ACCOUNT:policy/$POLICY

echo "2/5 Build lambda.zip"
(cd services/insights && node scripts/build.js)

echo "3/5 Lambda function $FN"
ENV="Variables={DB_SECRET_ID=g27/db/insights,JWT_SECRET_ID=g27/jwt-secret,AUDIT_TABLE=G27AuditLog,CORS_ORIGINS=http://localhost:8080}"
if aws lambda get-function --function-name $FN >/dev/null 2>&1; then
  aws lambda update-function-code --function-name $FN --zip-file fileb://services/insights/lambda.zip >/dev/null
  aws lambda wait function-updated-v2 --function-name $FN 2>/dev/null || sleep 5
  aws lambda update-function-configuration --function-name $FN --environment "$ENV" >/dev/null
  echo "  updated"
else
  aws lambda create-function --function-name $FN --runtime nodejs24.x --handler lambda.handler \
    --role arn:aws:iam::$ACCOUNT:role/$ROLE --timeout 15 --memory-size 256 \
    --zip-file fileb://services/insights/lambda.zip --environment "$ENV" >/dev/null
  echo "  created"
fi
aws lambda wait function-active-v2 --function-name $FN 2>/dev/null || sleep 5

echo "4/5 HTTP API Gateway with a route allow-list (only our endpoints)"
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='$NAME'].ApiId | [0]" --output text)
if [ "$API_ID" = "None" ] || [ -z "$API_ID" ]; then
  API_ID=$(aws apigatewayv2 create-api --name $NAME --protocol-type HTTP --query ApiId --output text)
  INT_ID=$(aws apigatewayv2 create-integration --api-id $API_ID --integration-type AWS_PROXY \
    --integration-uri $FN_ARN --payload-format-version 1.0 --query IntegrationId --output text)
  for ROUTE in "GET /api/insights/health" "GET /api/insights/spend" "GET /api/insights/spend/export" \
               "GET /api/insights/date-check" "GET /api/insights/date-reviews" "POST /api/insights/date-reviews" \
               "OPTIONS /api/insights/{proxy+}"; do
    aws apigatewayv2 create-route --api-id $API_ID --route-key "$ROUTE" --target integrations/$INT_ID >/dev/null
    echo "  route: $ROUTE"
  done
  aws apigatewayv2 create-stage --api-id $API_ID --stage-name '$default' --auto-deploy >/dev/null
else
  echo "  API already exists"
fi

echo "5/5 Allow API Gateway (and only it) to call the function"
aws lambda add-permission --function-name $FN --statement-id apigw-insights --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com --source-arn "arn:aws:execute-api:$REGION:$ACCOUNT:$API_ID/*" >/dev/null 2>&1 || true

echo "Done. API URL: http://$API_ID.execute-api.localhost.floci.io:4566"

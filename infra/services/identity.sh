#!/usr/bin/env bash
# infra/services/identity.sh: shared login service (g27-identity-fn + g27-identity-api). Safe to re-run.
# Before the first run, create the secret g27/db/identity by hand (it is never in this file).
set -euo pipefail
cd "$(dirname "$0")/../.."
source infra/services/_lib.sh
export AWS_PAGER=""
exists() { "$@" >/dev/null 2>&1; }
ACC=000000000000
FN=g27-identity-fn

exists awsl secretsmanager describe-secret --secret-id g27/db/identity \
  || { echo "Missing secret g27/db/identity: create it first (step 3 of the guide)"; exit 1; }

# DynamoDB: failed-login counters, 15-minute TTL
if ! exists awsl dynamodb describe-table --table-name G27LoginAttempts; then
  awsl dynamodb create-table --table-name G27LoginAttempts \
    --attribute-definitions AttributeName=pk,AttributeType=S \
    --key-schema AttributeName=pk,KeyType=HASH --billing-mode PAY_PER_REQUEST
  awsl dynamodb wait table-exists --table-name G27LoginAttempts
  awsl dynamodb update-time-to-live --table-name G27LoginAttempts \
    --time-to-live-specification "Enabled=true,AttributeName=expiresAt"
fi

# IAM: own role, least privilege
exists awsl iam get-role --role-name g27-identity-role || awsl iam create-role --role-name g27-identity-role \
  --assume-role-policy-document file://infra/iam/trust-policy.json
POLICY_ARN=arn:aws:iam::$ACC:policy/g27-identity-access
exists awsl iam get-policy --policy-arn $POLICY_ARN || awsl iam create-policy --policy-name g27-identity-access \
  --policy-document file://infra/iam/identity-policy.json
awsl iam attach-role-policy --role-name g27-identity-role --policy-arn $POLICY_ARN

# Lambda (same endpoint setting as the approvals function, if it has one)
npm run zip -w services/identity
EXTRA=""
EP=$(awsl lambda get-function-configuration --function-name g27-approvals-fn \
  --query 'Environment.Variables.AWS_ENDPOINT_URL' --output text 2>/dev/null || true)
[ -n "$EP" ] && [ "$EP" != "None" ] && EXTRA=",AWS_ENDPOINT_URL=$EP"
ENV="Variables={DB_SECRET_ID=g27/db/identity,JWT_SECRET_ID=g27/jwt-secret,ATTEMPTS_TABLE=G27LoginAttempts,AUDIT_TABLE=G27AuditLog,CORS_ORIGINS=http://localhost:4566,NODE_ENV=production$EXTRA}"
if exists awsl lambda get-function --function-name $FN; then
  awsl lambda update-function-code --function-name $FN --zip-file fileb://services/identity/lambda.zip
  awsl lambda wait function-updated-v2 --function-name $FN
  awsl lambda update-function-configuration --function-name $FN --environment "$ENV"
  awsl lambda wait function-updated-v2 --function-name $FN
else
  awsl lambda create-function --function-name $FN --runtime nodejs24.x --handler lambda.handler \
    --timeout 10 --memory-size 256 --role arn:aws:iam::$ACC:role/g27-identity-role \
    --zip-file fileb://services/identity/lambda.zip --environment "$ENV"
  awsl lambda wait function-active-v2 --function-name $FN
fi

# API Gateway (REST, one {proxy+} route, like g27-approvals-api)
REST_ID=$(awsl apigateway get-rest-apis --query "items[?name=='g27-identity-api'].id" --output text)
if [ -z "$REST_ID" ] || [ "$REST_ID" = "None" ]; then
  REST_ID=$(awsl apigateway create-rest-api --name g27-identity-api --endpoint-configuration types=REGIONAL --query id --output text)
fi
PROXY_ID=$(awsl apigateway get-resources --rest-api-id $REST_ID --query 'items[?path==`/{proxy+}`].id' --output text)
if [ -z "$PROXY_ID" ] || [ "$PROXY_ID" = "None" ]; then
  ROOT_ID=$(awsl apigateway get-resources --rest-api-id $REST_ID --query 'items[?path==`/`].id' --output text)
  PROXY_ID=$(awsl apigateway create-resource --rest-api-id $REST_ID --parent-id $ROOT_ID --path-part '{proxy+}' --query id --output text)
  awsl apigateway put-method --rest-api-id $REST_ID --resource-id $PROXY_ID --http-method ANY --authorization-type NONE
  awsl apigateway put-integration --rest-api-id $REST_ID --resource-id $PROXY_ID --http-method ANY \
    --type AWS_PROXY --integration-http-method POST \
    --uri arn:aws:apigateway:us-east-1:lambda:path/2015-03-31/functions/arn:aws:lambda:us-east-1:$ACC:function:$FN/invocations
  awsl lambda add-permission --function-name $FN --statement-id apigw-rest-invoke \
    --action lambda:InvokeFunction --principal apigateway.amazonaws.com \
    --source-arn "arn:aws:execute-api:us-east-1:$ACC:$REST_ID/*" >/dev/null
fi
awsl apigateway create-deployment --rest-api-id $REST_ID --stage-name prod >/dev/null
awsl apigateway update-stage --rest-api-id $REST_ID --stage-name prod --patch-operations \
  'op=replace,path=/*/*/throttling/rateLimit,value=5' 'op=replace,path=/*/*/throttling/burstLimit,value=10' >/dev/null || true

echo "identity: done"
echo "API base URL: http://$REST_ID.execute-api.localhost.floci.io:4566/prod"

#!/usr/bin/env bash
# Builds the zip and creates (or updates) the receipt function with its own role.
set -euo pipefail
FN=g27-claims-receipt-fn
ZIP=fileb://services/claims/lambda.zip

(cd services/claims && npm run zip)

if aws lambda get-function --function-name "$FN" > /dev/null 2>&1; then
  aws lambda update-function-code --function-name "$FN" --zip-file "$ZIP" > /dev/null
  echo "updated $FN"
else
  aws lambda create-function --function-name "$FN" \
    --runtime nodejs24.x --handler receipts/handler.handler \
    --role arn:aws:iam::000000000000:role/g27-claims-receipt-role \
    --timeout 15 --zip-file "$ZIP" > /dev/null
  echo "created $FN"
fi

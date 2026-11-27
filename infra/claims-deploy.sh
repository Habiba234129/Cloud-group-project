#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci}
export MSYS_NO_PATHCONV=1
FN=g27-claims-read-fn
ROLE=arn:aws:iam::000000000000:role/g27-claims-read-role

echo "1/2 Building zip"
(cd services/claims && npm run zip)

echo "2/2 Deploying $FN"
if aws lambda get-function --function-name $FN >/dev/null 2>&1; then
  aws lambda update-function-code --function-name $FN \
    --zip-file fileb://services/claims/lambda.zip >/dev/null
  echo "  updated"
else
  aws lambda create-function --function-name $FN \
    --runtime nodejs24.x --handler lambda.handler \
    --role $ROLE --timeout 10 \
    --zip-file fileb://services/claims/lambda.zip >/dev/null
  echo "  created"
fi
echo "Done."
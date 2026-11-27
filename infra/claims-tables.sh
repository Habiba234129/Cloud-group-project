#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1

echo "1/3 Idempotency table"
aws dynamodb create-table --table-name g27-claims-idempotency \
  --attribute-definitions AttributeName=key,AttributeType=S \
  --key-schema AttributeName=key,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST >/dev/null 2>&1 || echo "  already exists"
aws dynamodb wait table-exists --table-name g27-claims-idempotency
aws dynamodb update-time-to-live --table-name g27-claims-idempotency \
  --time-to-live-specification "Enabled=true,AttributeName=expiresAt" >/dev/null

echo "2/3 Audit table"
aws dynamodb create-table --table-name g27-claims-audit \
  --attribute-definitions AttributeName=auditId,AttributeType=S \
  --key-schema AttributeName=auditId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST >/dev/null 2>&1 || echo "  already exists"
aws dynamodb wait table-exists --table-name g27-claims-audit

echo "3/3 Test: an audit ID can be written only once"
ID="test-$(date +%s)"
ITEM="{\"auditId\":{\"S\":\"$ID\"},\"action\":{\"S\":\"test\"}}"
aws dynamodb put-item --table-name g27-claims-audit --item "$ITEM" \
  --condition-expression "attribute_not_exists(auditId)"
echo "  first write: OK"
if aws dynamodb put-item --table-name g27-claims-audit --item "$ITEM" \
  --condition-expression "attribute_not_exists(auditId)" 2>/dev/null; then
  echo "  second write: ALLOWED (this is wrong)"
else
  echo "  second write: REFUSED (correct)"
fi
aws dynamodb delete-item --table-name g27-claims-audit \
  --key "{\"auditId\":{\"S\":\"$ID\"}}"
echo "Done."
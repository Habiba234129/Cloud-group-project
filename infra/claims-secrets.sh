#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
NAME=g27/db/claims

read -rsp "Paste the g27_claims connection string (hidden): " CONN
echo
aws secretsmanager put-secret-value --secret-id "$NAME" \
  --secret-string "$CONN" >/dev/null 2>&1 \
|| aws secretsmanager create-secret --name "$NAME" \
  --secret-string "$CONN" >/dev/null
echo "stored $NAME"
aws secretsmanager describe-secret --secret-id "$NAME" --query Name --output text
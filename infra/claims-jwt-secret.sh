#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
NAME=g27/jwt-key

KEY=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# Local copy, so dev-token.js signs with the same key (.env is not committed)
if grep -q '^JWT_SECRET=' services/claims/.env; then
  sed -i "s#^JWT_SECRET=.*#JWT_SECRET=$KEY#" services/claims/.env
else
  echo "JWT_SECRET=$KEY" >> services/claims/.env
fi

aws secretsmanager put-secret-value --secret-id "$NAME" \
  --secret-string "$KEY" >/dev/null 2>&1 \
|| aws secretsmanager create-secret --name "$NAME" \
  --secret-string "$KEY" >/dev/null
echo "stored $NAME (key not shown)"
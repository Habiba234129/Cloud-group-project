#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci}
export MSYS_NO_PATHCONV=1
ACCOUNT=000000000000

echo "1/4 Secret (placeholder value, the real one comes later)"
aws secretsmanager create-secret --name g27/claims-db-ro \
  --secret-string "placeholder-replace-later" >/dev/null \
  || echo "  already exists"

echo "2/4 Role"
aws iam create-role --role-name g27-claims-read-role \
  --assume-role-policy-document file://infra/iam/trust-policy.json >/dev/null \
  || echo "  already exists"

echo "3/4 Policy"
aws iam create-policy --policy-name g27-claims-read-policy \
  --policy-document file://infra/iam/claims-read-policy.json >/dev/null \
  || echo "  already exists"

echo "4/4 Attach policy to role"
aws iam attach-role-policy --role-name g27-claims-read-role \
  --policy-arn arn:aws:iam::${ACCOUNT}:policy/g27-claims-read-policy

echo "Done."
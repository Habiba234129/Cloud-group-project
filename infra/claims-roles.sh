#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
ACCOUNT=000000000000

make_role() {
  N=$1
  echo "Role g27-claims-$N-role"
  aws iam create-role --role-name g27-claims-$N-role \
    --assume-role-policy-document file://infra/iam/trust-policy.json \
    >/dev/null 2>&1 || echo "  role already exists"
  aws iam create-policy --policy-name g27-claims-$N-policy \
    --policy-document file://infra/iam/claims-$N-policy.json \
    >/dev/null 2>&1 || echo "  policy already exists"
  aws iam attach-role-policy --role-name g27-claims-$N-role \
    --policy-arn arn:aws:iam::$ACCOUNT:policy/g27-claims-$N-policy
}

make_role write
make_role receipt
echo "Done."
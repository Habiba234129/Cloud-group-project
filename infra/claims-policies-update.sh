#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
ACCOUNT=000000000000

for N in read write receipt; do
  aws iam create-policy-version \
    --policy-arn arn:aws:iam::$ACCOUNT:policy/g27-claims-$N-policy \
    --policy-document file://infra/iam/claims-$N-policy.json \
    --set-as-default >/dev/null
  echo "updated $N policy"
done
echo "Done."
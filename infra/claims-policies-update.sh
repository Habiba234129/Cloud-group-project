#!/usr/bin/env bash
# Re-sends every claims policy file to Floci. IAM keeps at most 5 versions per policy,
# so when a policy is full the oldest non-active version is removed first.
set -euo pipefail

for NAME in read write receipt fx; do
  ARN="arn:aws:iam::000000000000:policy/g27-claims-$NAME-policy"

  COUNT=$(aws iam list-policy-versions --policy-arn "$ARN" --query 'length(Versions)' --output text)
  if [ "$COUNT" -ge 5 ]; then
    OLD=$(aws iam list-policy-versions --policy-arn "$ARN" \
      --query 'Versions[?!IsDefaultVersion] | sort_by(@, &CreateDate)[0].VersionId' --output text)
    aws iam delete-policy-version --policy-arn "$ARN" --version-id "$OLD"
  fi

  aws iam create-policy-version --policy-arn "$ARN" \
    --policy-document "file://infra/iam/claims-$NAME-policy.json" --set-as-default > /dev/null
  echo "updated $NAME policy"
done
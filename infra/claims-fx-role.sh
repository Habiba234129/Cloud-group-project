#!/usr/bin/env bash
# Role for the FX function: lambda may assume it; it may only use the rates cache table.
set -euo pipefail
ROLE=g27-claims-fx-role

TRUST='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'

aws iam create-role --role-name "$ROLE" --assume-role-policy-document "$TRUST" > /dev/null

ARN=$(aws iam create-policy --policy-name g27-claims-fx-policy \
  --policy-document file://infra/iam/claims-fx-policy.json \
  --query Policy.Arn --output text)

aws iam attach-role-policy --role-name "$ROLE" --policy-arn "$ARN"
echo "role $ROLE ready"
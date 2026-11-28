#!/usr/bin/env bash
# Cache table for exchange rates. Items expire after 24h (TTL on expiresAt).
set -euo pipefail

aws dynamodb create-table \
  --table-name g27-claims-fx-cache \
  --attribute-definitions AttributeName=currency,AttributeType=S \
  --key-schema AttributeName=currency,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST > /dev/null

aws dynamodb update-time-to-live \
  --table-name g27-claims-fx-cache \
  --time-to-live-specification Enabled=true,AttributeName=expiresAt > /dev/null

echo "created g27-claims-fx-cache"

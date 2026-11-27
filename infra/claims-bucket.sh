#!/usr/bin/env bash
set -euo pipefail

export AWS_PROFILE=${AWS_PROFILE:-floci} AWS_PAGER="" MSYS_NO_PATHCONV=1
B=g27-claims-receipts

echo "1/4 Bucket"
aws s3api create-bucket --bucket $B >/dev/null 2>&1 || echo "  already exists"

echo "2/4 Block all public access"
aws s3api put-public-access-block --bucket $B \
  --public-access-block-configuration \
  "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

echo "3/4 Versioning (old receipt versions are kept)"
aws s3api put-bucket-versioning --bucket $B \
  --versioning-configuration Status=Enabled

echo "4/4 Encryption at rest"
aws s3api put-bucket-encryption --bucket $B \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

echo "Check: public access settings"
aws s3api get-public-access-block --bucket $B
echo "Done."
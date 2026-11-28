#!/usr/bin/env bash
# Approvals: extra Floci setup (safe to re-run). Run: bash infra/services/approvals.sh
source infra/services/_lib.sh
# EventBridge audit -> SQS (Floci doesn't deliver to a CloudWatch Logs target)
awsl sqs create-queue --queue-name g27-approvals-audit-q >/dev/null
awsl events put-targets --rule g27-approvals-audit-rule --event-bus-name g27-event-bus --targets 'Id=audit-sqs,Arn=arn:aws:sqs:us-east-1:000000000000:g27-approvals-audit-q' >/dev/null
echo "approvals audit target ready"

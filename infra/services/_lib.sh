# Shared helpers + env for infra/services/*.sh. Each service script sources
# this, which is what keeps it runnable standalone:
#   bash infra/services/03-sqs.sh

export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
export AWS_DEFAULT_REGION=us-east-1
export ENDPOINT="http://localhost:4566"
export ACCOUNT_ID="000000000000"

LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PROJECT_ROOT="$(cd "${LIB_DIR}/../.." && pwd)"

awsl() {
  MSYS_NO_PATHCONV=1 aws --endpoint-url "$ENDPOINT" "$@"
}

# Run a provisioning command; tolerate "already exists" errors so each
# service script is safe to re-run on its own.
ok() {
  local output
  if ! output=$("$@" 2>&1); then
    if echo "$output" | grep -qiE 'already exists|ResourceInUseException|ResourceAlreadyExistsException|EntityAlreadyExists|BucketAlreadyOwnedByYou|QueueAlreadyExists|TopicAlreadyExists'; then
      echo "  (already exists, skipping)"
    else
      echo "$output" >&2
      return 1
    fi
  fi
}

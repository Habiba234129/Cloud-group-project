CREATE SCHEMA IF NOT EXISTS claims;

CREATE TABLE IF NOT EXISTS claims.claims (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id  text NOT NULL,
  title        text NOT NULL,
  category     text NOT NULL
    CHECK (category IN ('travel','meals','accommodation','equipment','other')),
  total_egp    numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_egp >= 0),
  status       text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','submitted','returned','withdrawn',
      'manager_approved','finance_approved','rejected','reimbursed')),
  round        int NOT NULL DEFAULT 1 CHECK (round BETWEEN 1 AND 3),
  policy_flag  boolean NOT NULL DEFAULT false,
  duplicate_flag boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS claims.claim_items (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id       uuid NOT NULL REFERENCES claims.claims(id) ON DELETE CASCADE,
  description    text NOT NULL,
  expense_date   date NOT NULL,
  amount         numeric(12,2) NOT NULL CHECK (amount > 0),
  currency       char(3) NOT NULL DEFAULT 'EGP',
  fx_rate        numeric(14,6) NOT NULL DEFAULT 1,
  amount_egp     numeric(12,2) NOT NULL CHECK (amount_egp > 0),
  receipt_key    text,
  receipt_sha256 char(64)
);

-- Same receipt file can never be used twice (hard duplicate block)
CREATE UNIQUE INDEX IF NOT EXISTS uq_receipt_sha
  ON claims.claim_items (receipt_sha256) WHERE receipt_sha256 IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_claims_employee ON claims.claims (employee_id);
CREATE INDEX IF NOT EXISTS ix_items_claim ON claims.claim_items (claim_id);
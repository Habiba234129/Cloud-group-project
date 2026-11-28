# Communication policy: Claims service

Every call between two parts of the system has an owner (who may make it) and a rule (what stops everyone else). The rules are in code, IAM policies, database grants and the gateway, not in the browser.

| # | Call | Who may make it | Rule that enforces it | Evidence |
|---|------|-----------------|-----------------------|----------|
| 1 | Browser → API Gateway | Pages from the frontend origin only | CORS answers only the frontend origin and only the needed methods and headers; the route allow-list refuses unknown paths with 404 | tests 1, 16, 47 |
| 2 | API Gateway → read function | GET routes only | The gateway sends GET routes to the read integration | test 30 |
| 3 | API Gateway → write function | POST and PUT routes only | The gateway sends POST and PUT routes to the write integration | test 30 |
| 4 | Caller → any Claims route | A logged-in employee | The Lambda checks the token (signature and expiry, key from Secrets Manager) and the role; no token gives 401, wrong role gives 403; the user ID comes only from the token | tests 6, 9, 10, 13, 14, 15, 27 |
| 5 | Claims function → Neon | Claims functions only | Own database user `g27_claims` with table grants only (no access to password hashes); TLS; connection string only in Secrets Manager | test 11, neon-02 |
| 6 | Claims function → Secrets Manager | Each function, its own secrets only | IAM: read and write functions may read `g27/db/claims*` and `g27/jwt-key*`; the receipt function only `g27/db/claims*`; the FX function none | test 5 |
| 7 | Write function → FX function | Write function only | IAM: `lambda:InvokeFunction` on `g27-claims-fx-fn` only | test 31 |
| 8 | Write function → receipt function | Write function only | IAM: `lambda:InvokeFunction` on `g27-claims-receipt-fn` only; the claim ownership check runs first | tests 42, 45 |
| 9 | Write function → Approvals function | Write function only, after a successful submit | IAM: `lambda:InvokeFunction` on `g27-approvals-fn` only; best effort, a failure is only logged and never blocks the submit | test 59 |
| 10 | Write function → DynamoDB | Write function only | IAM: idempotency table Put, Get and Update; audit table PutItem only (records cannot be changed or deleted) | tests 2, 38 to 41 |
| 11 | FX function → DynamoDB | FX function only | IAM: GetItem and PutItem on the FX cache table only | test 17 |
| 12 | Receipt function → S3 | Receipt function only | IAM: PutObject and GetObject under `receipts/*` of `g27-claims-receipts`; the bucket is private (Block Public Access), versioned and encrypted | tests 3, 4, 19, 20 |
| 13 | FX function → ExchangeRate-API | FX function only | HTTPS, 3 second timeout, the response is checked; the browser never calls it; if it fails the cache or a fallback rate is used | test 17 |
| 14 | Every function → CloudWatch Logs | Each function, its own log group only | IAM: write to its own log group only; log lines hold method and path, never bodies or tokens | section 11 |

Note on Floci: the local emulator stores IAM policies but does not enforce them. The rules above are written as real IAM policies in `infra/iam/` and are the ones that apply on AWS; the code-level rules (rows 4 and 8) are enforced locally too.
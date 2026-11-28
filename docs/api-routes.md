# Claims service: API routes

Base URL (Floci): `http://137b6615e4.execute-api.localhost.floci.io:4566/prod`

Every claims route needs `Authorization: Bearer <token>` and the **employee** role. The user ID comes only from the token. Another user's claim always gives 404, the same answer as a claim that does not exist.

| Method | Route | Purpose | Function | Success | Errors |
|--------|-------|---------|----------|---------|--------|
| GET | /api/health | Health check, no login | read | 200 | none |
| GET | /api/claims | List my claims | read | 200 | 401, 403 |
| GET | /api/claims/categories | List the categories for the claim form | read | 200 | 401, 403 |
| GET | /api/claims/{id} | One of my claims with its items | read | 200 | 401, 403, 404 |
| GET | /api/claims/{id}/receipts | List the receipts of my claim | read | 200 | 401, 403, 404 |
| POST | /api/claims | Create a draft claim (server calculates totals, flags and the FX rate) | write | 201 | 400, 401, 403 |
| PUT | /api/claims/{id} | Edit my draft or returned claim (items replaced in one transaction) | write | 200 | 400, 401, 403, 404, 409 |
| POST | /api/claims/{id}/submit | Submit my draft or returned claim (server sets approver and routing, then notifies Approvals) | write | 200 | 401, 403, 404, 409 |
| POST | /api/claims/{id}/withdraw | Withdraw my submitted claim | write | 200 | 401, 403, 404, 409 |
| POST | /api/claims/{id}/receipts | Upload a receipt (PDF, JPEG or PNG, up to 2 MB, checked by content) | write | 201 | 400, 401, 403, 404, 409, 413, 415 |

## Status codes used

| Code | Meaning in this service |
|------|-------------------------|
| 400 | Validation failed (missing field, bad amount, date, currency, category or file data) |
| 401 | No token, or a bad, tampered or expired token |
| 403 | Logged in, but not an employee |
| 404 | The claim does not exist, or it is not mine |
| 409 | The claim's status does not allow this action (for example submitting twice, editing a submitted claim), or there are no items to submit |
| 413 | Receipt larger than 2 MB |
| 415 | Receipt is not really a PDF, PNG or JPEG |

## Protection on every route

- **Token and role:** checked inside the Lambda (signature, expiry, key from Secrets Manager).
- **Ownership:** every query filters by the user ID from the token.
- **Server decides:** the client cannot set the status, owner, totals, flags, approver or FX rate.
- **Safe repeats:** POST and PUT accept an `Idempotency-Key` header. A repeat with the same key (same user, method and path, within 24 hours) returns the first answer with an `idempotent-replay: true` header and does nothing twice.
- **Gateway:** only the routes in this table exist; anything else gets 404 from the gateway. GET goes to the read function, POST and PUT to the write function.V
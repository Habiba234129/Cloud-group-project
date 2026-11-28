# Claims service: security evidence

| # | Rule being tested | What I did | Expected | Result | Screenshot |
|---|-------------------|------------|----------|--------|------------|
| 1 | API Gateway route allow-list | GET /api/health, then GET /api/issues | Health answers 200, issues is refused with 404 from the gateway | Pass | test-01-route-allowlist.png |
| 2 | Audit log is write-once | Wrote the same audit ID twice | First accepted, second refused | Pass | test-02-audit-write-once.png |
| 3 | Receipts bucket is private | Checked the public access block | All four settings true | Pass | test-03-receipts-bucket-private.png |
| 4 | Receipts are versioned and encrypted | Checked versioning and default encryption | Versioning Enabled, encryption AES256 | Pass | test-04a-bucket-versioning.png, test-04b-bucket-encryption.png |
| 5 | One role per function, least privilege | Listed the policies attached to the read, write and receipt roles | Each role has only its own policy | Pass | test-05-separate-roles.png |
| 6 | Login required | GET /api/claims with no token | 401 UNAUTHENTICATED | Pass | test-06-no-token-401.png |
| 7 | Server calculates the total | POST a claim with a fake totalEgp of 1 | Stored total is 150, the sum of the items | Pass | test-07-server-calculated-total.png |
| 8 | Ownership check | emp-2 reads emp-1's claim | Owner gets 200, the other employee gets 404 | Pass | test-08-ownership-404.png |
| 9 | Role check | A manager token on an employee-only route | 403 FORBIDDEN | Pass | test-09-wrong-role-403.png |
| 10 | Token integrity | A token with a changed signature | 401 Invalid or expired token | Pass | test-10-tampered-token-401.png |
| 11 | Claims connects to Neon as its own limited user | Read the secret from Secrets Manager and ran a query | Connected as g27_claims | Pass | test-11-neon-connection-g27-claims.png |
| 12 | Employee lists own claims through API Gateway → Lambda (200); key read from Secrets Manager | test-12-claims-list-via-gateway.png |
| 13 | No token → 401, rejected by the Lambda login check | test-13-no-token-via-gateway.png |
| 14 | Finance token on an employee route → 403 | test-14-wrong-role-via-gateway.png |
| 15 | Tampered token → 401 | test-15-tampered-token-via-gateway.png |
| 16 | `/api/issues` not in the gateway allow-list → 404 from the gateway itself | test-16-route-not-allowed-via-gateway.png |
| 17 | FX function g27-claims-fx-fn: USD rate served from the 24h DynamoDB cache; unsupported currency rejected | test-17-fx-function.png |
| 18 | Receipt check: only real PDF/PNG/JPEG accepted (by file content, not name), max 2 MB, SHA-256 computed; fake and oversized files rejected | test-18-receipt-validation.png |
| 19 | Receipt function g27-claims-receipt-fn stores a valid PDF privately in S3 and returns its SHA-256 | test-19-receipt-stored.png |
| 20 | The receipt is present in the private bucket g27-claims-receipts under receipts/<user>/<claim>/ | test-20-receipt-in-bucket.png |
| 21 | A program renamed as a receipt is rejected (type decided by file content, not name) | test-21-receipt-fake-file-rejected.png |
| 22 | A path-trick user ID (../emp-2) is rejected, so users cannot write outside their own folder | test-22-receipt-bad-id-rejected.png |
| 23 | Claim rules calculated on the server: totals, over-limit flag, weekend flag; client-sent totals ignored; bad category, amount, date, currency rejected | test-23a-claim-rules.png, test-23b-claim-rules.png |
| 24 | Employee lists own claims through API Gateway → Lambda → Neon (real database, 200) | test-24-claims-list-neon-via-gateway.png |
| 25 | Employee creates a draft claim through API Gateway → Lambda → Neon (201); totals calculated on the server | test-25-claim-created-via-gateway.png |
| 26 | Another employee requests someone else's claim through the gateway → 404 (same answer as a claim that does not exist) | test-26-other-employee-404-via-gateway.png |
| 27 | A manager token on the employee claims route → 403 | test-27-manager-403-via-gateway.png |
| 28 | Control: the owner reads their own claim → 200 (proves test 26 is an ownership block) | test-28-owner-reads-own-claim.png |
| 29 | POST /api/claims is now handled by the separate write function (own role) → 201 | test-29-write-fn-creates-claim.png |
| 30 | API Gateway has two integrations: read function for GET, write function for POST | test-30-two-functions-behind-gateway.png |
| 31 | USD claim through the gateway: write function calls the FX function; rate, date and source stored; amount converted to EGP | test-31-usd-claim-fx-via-gateway.png |
| 32 | Unsupported currency (XYZ) rejected with 400 before any conversion | test-32-unsupported-currency-400.png |
| 33 | Submitting a claim with no items is refused: 409 NO_ITEMS | test-33-submit-empty-claim-409.png |
| 34 | Owner submits a draft claim: status submitted, routing and submit time set by the server | test-34-claim-submitted.png |
| 35 | Submitting the same claim twice is refused: 409 WRONG_STATE (no double submit) | test-35-double-submit-409.png |
| 36 | Another employee tries to withdraw someone else's claim: 404 | test-36-other-employee-withdraw-404.png |
| 37 | Owner withdraws a submitted claim: status withdrawn | test-37-claim-withdrawn.png |
| 38 | Idempotency-Key: first create request runs normally (201) | test-38-idempotent-first-request.png |
| 39 | Same request and key repeated: same claim returned with idempotent-replay header, no second claim created | test-39-idempotent-replay.png |
| 40 | Audit trail: one tamper-resistant DynamoDB record per action (who, what, which claim, when); replays add nothing | test-40-audit-trail.png |
| 41 | Submit repeated with the same key returns the first answer (200), not an error; submitted once | test-41-submit-replay-same-answer.png |
| 42 | Receipt uploaded through API Gateway → write function → receipt function → S3, recorded in Neon with SHA-256 | test-42-receipt-uploaded-via-api.png |
| 43 | Owner lists the receipts of their claim | test-43-receipt-list.png |
| 44 | A program renamed as a receipt is rejected with 415 | test-44-fake-receipt-415.png |
| 45 | Another employee cannot upload to someone else's claim: 404 | test-45-other-employee-receipt-404.png |
| 46 | The rejected upload stored nothing: the claim ownership check runs before the file is stored | test-46-bucket-no-stray-files.png |
| 47 | Browser permission check (CORS preflight) answered by the API Gateway: only the frontend origin, only the needed methods and headers | test-47-cors-preflight.png |
| 48 | Frontend "My claims" page (browser → API Gateway → Lambda → Neon) lists the logged-in employee's claims | test-48-frontend-my-claims.png |
| 49 | Frontend "New claim" form creates a draft (server flags it Over limit); it appears in the list | test-49-frontend-claim-created.png |
| 50 | Frontend claim detail page: items, flags, status, receipts, and only the buttons the status allows | test-50-frontend-claim-detail.png |
| 51 | Receipt uploaded from the browser: stored in S3, listed with its fingerprint | test-51-frontend-receipt-uploaded.png |
| 52 | A fake receipt uploaded from the browser is rejected (only PDF, PNG, JPEG accepted) | test-52-frontend-fake-receipt-rejected.png |
| 53 | Submit from the browser: status becomes submitted; edit and upload controls disappear, Withdraw appears | test-53-frontend-claim-submitted.png |
| 54 | Withdraw from the browser: status becomes withdrawn, no actions left | test-54-frontend-claim-withdrawn.png |
| 55 | Owner edits a draft: items replaced in one transaction, totals recalculated on the server (450.00) | test-55-claim-edited.png |
| 56 | Another employee tries to edit someone else's claim: 404 | test-56-other-employee-edit-404.png |
| 57 | Editing a submitted claim is refused: 409 WRONG_STATE | test-57-edit-submitted-claim-409.png |
| 58 | Frontend edit form: the claim's current values load into the form (draft or returned claims only) | test-58-frontend-edit-form.png |
| 59 | After saving an edit the claim page shows the new values and a "Changes saved." message | test-59-frontend-claim-edited.png |
| 60 | Submitting a claim notifies Approvals (best effort): the submit succeeds even when `g27-approvals-fn` is not deployed, and the failure is only logged | test-60-submit-notify-approvals.png |
| 60 | Owner downloads their receipt: ownership checked in Neon, file read from the private bucket, fingerprint verified (200) | test-60-receipt-download.png |
| 61 | Another employee tries to download someone else's receipt: 404, same answer as a receipt that does not exist | test-61-other-employee-receipt-download-404.png |
| 61 | My summary: claim counts and EGP totals by status, plus pending and reimbursed amounts (own claims only) | test-61-claims-summary.png |
| 62 | Another employee tries to delete someone else's draft: 404, same answer as a claim that does not exist | test-62-other-employee-delete-404.png |
| 63 | Deleting a submitted claim is refused: 409 WRONG_STATE (only drafts can be deleted) | test-63-delete-submitted-claim-409.png |
| 64 | Owner deletes their own draft: 200, the claim, its items and receipt records are removed in one transaction | test-64-owner-deletes-draft-200.png |
| 65 | The deleted claim is gone: reading it gives 404 | test-65-deleted-claim-gone-404.png |
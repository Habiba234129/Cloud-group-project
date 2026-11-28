# Claims service: security evidence

| # | Rule being tested | What I did | Expected | Result | Screenshot |
|---|-------------------|------------|----------|--------|------------|
| 1 | API Gateway route allow-list | GET /api/health, then GET /api/issues | Health answers 200, issues is refused with 404 from the gateway | Pass | test-01-route-allowlist.png |
| 2 | Audit log is write-once | Wrote the same audit ID twice | First accepted, second refused | Pass | test-02-audit-write-once.png |
| 3 | Receipts bucket is private | Checked the public access block | All four settings true | Pass | test-03-receipts-bucket-private.png |
| 4 | Receipts are versioned and encrypted | Checked versioning and default encryption | Versioning Enabled, encryption AES256 | Pass | test-04a-bucket-versioning.png, test-04b-bucket-encryption.png |
| 5 | One role per function, least privilege | Listed the policies attached to the read, write and receipt roles | Each role has only its own policy | Pass | test-05-separate-roles.png |
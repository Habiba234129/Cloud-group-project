# Claims service: security evidence

| # | Rule being tested | What I did | Expected | Result | Screenshot |
|---|-------------------|------------|----------|--------|------------|
| 1 | API Gateway route allow-list | GET /api/health, then GET /api/issues | Health answers 200, issues is refused with 404 from the gateway | Pass | test-01-route-allowlist.png |
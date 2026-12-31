# Security Baseline

- Keep secrets out of Git; use ignored local environment files and managed production secrets.
- Validate configuration at process startup.
- Use HTTPS in production.
- Apply Helmet security headers and a bounded JSON request body.
- Keep database credentials server-side; never ship them in the mobile app.
- Use parameterized SQL queries.
- Enforce authorization and ownership checks in the API, not the client.
- Treat uploaded media as untrusted; validate type, size, and content before processing.
- Run dependency and code checks in CI before merge.
- Never log passwords, tokens, or private media URLs.

This is a starter baseline, not a completed threat model or production security approval. Stage 2 must expand and validate it.


## Stage 2 reporting and moderation API

- Authenticated users can submit reports against creator accounts using a controlled category list and bounded details.
- Only accounts with a server-side moderator or admin role can read the pending moderation queue or change report status.
- Moderation status changes and reasons are recorded in an append-only event table.
- A reported account can submit one appeal after a report is marked actioned.
- New registrations always receive the member role; moderator/admin roles must be assigned through a controlled operational process, never through public registration or client input.
- This is an initial manual-review workflow, not automated content moderation, a staffed moderation operation, a complete appeals process, or legal approval.

- Registration and login attempts are limited using shared PostgreSQL IP/account buckets with a 15-minute window; this avoids per-process bypass across API instances. Database unavailability fails closed for authentication attempts.

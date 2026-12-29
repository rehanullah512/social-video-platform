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

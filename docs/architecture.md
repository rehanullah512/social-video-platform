# Foundation Architecture

## Approved baseline
- Mobile client: Flutter, Android-first.
- API: Node.js 22+ with TypeScript and Express.
- Primary database: PostgreSQL 16+.
- Delivery: closed beta before public launch.
- Product direction: Pakistan-first and creator-first.

## Runtime boundaries
The Flutter client communicates with the API over HTTPS. The API owns validation, authorization, business rules, and persistence. PostgreSQL is never exposed directly to mobile clients.

## Current implementation boundary
This scaffold provides health endpoints, a PostgreSQL pool, ordered SQL migrations, a starter users table, and a Flutter app shell. Authentication, media ingestion/transcoding, feed ranking, messaging, moderation, and production deployment are not implemented yet.

## Stage 2 decisions
Authentication/session lifecycle; media storage/CDN/transcoding; feed data model; moderation/reporting; privacy/retention/account deletion; regional hosting and data-residency requirements.

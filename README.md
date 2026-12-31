# Social Video Platform

A Pakistan-first, creator-first short-video platform. Approved baseline: Android-first Flutter client, Node.js/TypeScript API, PostgreSQL, and a closed beta before public launch.

## Repository layout
- `backend/` — TypeScript REST API, PostgreSQL connection, SQL migrations, and tests.
- `mobile/` — Flutter Android-first application.
- `docs/` — architecture, security baseline, and Stage 1 acceptance evidence.
- `.github/workflows/` — continuous integration.

## Prerequisites
Node.js 22+, npm 10+, PostgreSQL 16+, Flutter stable, Java 17+ and Android SDK.

## Backend quick start
1. Copy `backend/.env.example` to `backend/.env`.
2. Start PostgreSQL: `docker compose -f backend/docker-compose.yml up -d`.
3. From `backend/`, run `npm install`.
4. Run `npm run migrate`, then `npm run dev`.
5. Check `GET /health/live` and `GET /health/ready`.

## Mobile quick start
From `mobile/`, run `flutter create . --platforms=android` if the Android platform folder is absent, then `flutter pub get`. Configure the API address at build/run time with `--dart-define=API_BASE_URL=https://your-api-host` (use HTTPS outside local development), then run `flutter run --dart-define=API_BASE_URL=https://your-api-host`. The client stores bearer session tokens using platform secure storage. Without this setting, the app shell remains usable but account registration and login are disabled.

## Engineering rules
Never commit secrets. Version all schema changes as SQL migrations. Validate configuration at startup. CI must pass before merge. Stage 2 remains gated on documented Stage 1 acceptance evidence.

## Delivery status
Foundation scaffolding is in progress. A committed file is not proof that its build, tests, database migration, or runtime have passed. See `docs/stage-1-acceptance.md`.

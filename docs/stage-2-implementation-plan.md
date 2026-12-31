# Stage 2 — Core Product Implementation Plan

**Status: Authorized — CEO decision recorded 2026-12-31**
**Architecture:** Flutter Android-first client; Node.js 22+ / TypeScript / Express API; PostgreSQL 16+.
**Release approach:** Internal development, controlled testing, then closed beta. No public launch without release-gate approval.

## Objective

Turn the Stage 1 foundation into a usable, secure creator-first social-video product through small, testable vertical slices. Keep backend business rules authoritative; never trust the mobile client for permissions, ownership or security-sensitive state.

## Workstreams and delivery sequence

### 2.1 Identity, sessions and profiles
- [x] Add initial account schema and session persistence.
- [x] Implement registration with input validation and scrypt password hashing.
- [x] Implement login with opaque random bearer tokens; store only token hashes.
- [x] Implement authenticated current-user lookup and session revocation.
- [x] Add initial authentication integration tests.
- [x] Use a dummy scrypt verification for unknown accounts and test uniform login failure responses.
- [x] Add per-process rate limiting to registration and login attempts.
- [x] Replace process-local rate-limit storage with shared PostgreSQL IP/account buckets and 15-minute windows.
- [ ] Add email verification, password reset and stronger session lifecycle controls.
- [ ] Add security tests for brute force, expiry, concurrency and token leakage.
- [x] Implement Flutter registration and login forms against the auth API contract; persist session tokens with platform secure storage and restore/revoke sessions.
- [ ] Validate mobile authentication against a deployed HTTPS API and test it on physical Android devices.
- [x] Build editable profile management screens and connect them to the authenticated profile API.

### 2.2 Creator social foundation
- [x] Public creator profile lookup by username with follower/following counts.
- [x] Authenticated follow/unfollow endpoints with idempotent persistence and self-follow protection.
- [x] Authenticated follow-status lookup so clients can render the correct relationship state.
- [x] Profile visibility settings with server-side private-profile access enforcement.
- [x] Authenticated block/unblock and mute/unmute endpoints; blocking removes follow relationships in both directions.
- [x] Flutter privacy settings screen for public/private profile visibility and block/unblock/mute/unmute actions.
- [ ] Deployed API and physical-device end-to-end validation of privacy/block/mute.
- [x] Authenticated keyset-paginated chronological feed with public/follower/private visibility, block and mute filtering.
- [x] Flutter feed UI with video playback cards, likes, pagination and post reporting.
- [x] Post creation restricted to owned media assets in ready state; idempotent like/unlike endpoints enforce post visibility.
- [x] Block and mute relationships (API and database foundation; feed filtering integration remains pending).
- [ ] Expand API-level ownership and visibility enforcement across all social resources.

### 2.3 Media pipeline
- [x] Define provider-neutral private object-storage, CDN, quarantine and isolated-worker architecture; provider/budget approval remains open.
- [x] Implement signed upload initiation, allowlisted video types, 250 MB cap, five-minute scoped PUT URLs and owner-scoped random object keys.
- [x] Verify uploaded object size/type using storage HEAD and move completed uploads to quarantine state.
- [ ] Select/approve provider and configure bucket credentials, bucket CORS and integration test against real storage.
- [ ] Validate file signatures/codecs, malware policy and duration/resolution; isolate transcoding in a deployed worker.
- [x] Add authorization-checked five-minute signed playback URLs; never return permanent public object URLs.
- [ ] Complete real-provider playback integration, processed renditions and Android video-player validation.
- [x] Add PostgreSQL media-asset metadata and processing-state schema; signed uploads, worker processing and playback remain blocked on provider/deployment selection.

### 2.4 Safety, privacy and operations
- [x] User reporting endpoint, role-protected moderation queue, moderation decision audit events and appeal submission API (automated integration coverage added).
- [x] Content reports, role-protected content moderation queue, audited decisions and removal of actioned posts.
- [ ] Appeal review tooling, enforcement policy, moderation staffing and trained operations.
- [x] Draft data inventory, retention proposal, privacy controls and open approvals (docs/data-governance-plan.md).
- [x] Initial engineering threat model and security acceptance gates (docs/threat-model.md); independent review remains open.
- [x] Draft backup/recovery and incident-response runbooks.
- [x] Authenticated JSON account export for profile, social graph, posts, likes, reports and session metadata; excludes password hashes and bearer tokens.
- [x] Versioned privacy-notice and consent record APIs; consent history included in account export (current notice remains a draft and must not be used as final legal consent).
- [ ] Publish counsel-reviewed privacy notice/terms, implement consent UI and account deletion endpoint, and test media/backup retention deletion jobs.
- [ ] Configure production backups/monitoring, complete restore drill and approve RPO/RTO.
- [ ] Qualified legal/privacy and independent security review before closed beta.

### 2.5 Beta readiness
- End-to-end tests on supported Android devices and Pakistan networks.
- Load, abuse, security and recovery tests.
- Moderation staffing and escalation readiness.
- CEO release review and explicit closed-beta authorization.

## Engineering acceptance rules

- Each vertical slice includes API validation, authorization, automated tests, migration and documentation.
- Database changes are versioned SQL migrations.
- Secrets remain outside source control and mobile binaries.
- CI must pass for every source change.
- No production credentials or real user data in development fixtures.
- Do not mark a feature complete based only on UI presence; require working backend behavior and tests.

## Current implementation note

The first Stage 2 identity slice is committed: registration, login, authenticated current-user lookup and logout/revocation; password hashes use Node.js scrypt, session tokens are random opaque values and only SHA-256 token hashes are stored. Registration/login use a shared PostgreSQL-backed IP/account limiter with 15-minute windows. Automated integration tests cover the main lifecycle and uniform login failure responses; unknown-account login attempts perform a dummy scrypt verification to reduce account-enumeration timing differences. The Flutter client now has registration/login forms, API calls, secure token storage and session restoration; it requires an API endpoint supplied at build time with `--dart-define=API_BASE_URL=https://...`. The latest authentication/profile mobile source has passed CI analysis, widget tests and ARM64 debug APK build, but still requires a deployed HTTPS API and physical-device account-flow testing. The authenticated profile update endpoint and persistence test are implemented; the mobile editor validates profile fields before submitting. The creator social slice adds public profile lookup, follower/following counts, authenticated follow-status lookup, follow/unfollow, idempotent relationship writes and self-follow protection. A subsequent privacy slice adds public/private profile visibility, server-side private-profile checks (owner or follower access), block/unblock and mute/unmute APIs, and transactional removal of follow relationships when blocking. PostgreSQL migrations and integration tests cover privacy and relationship controls. The provider-neutral media architecture is documented in ADR-004, and a media-asset metadata migration records ownership, object key, validation metadata and processing states; The API now creates short-lived S3-compatible signed PUT URLs, enforces an allowlist and 250 MB declared-size limit, verifies uploaded object size/type with HEAD, and moves uploads into quarantine. Real-provider integration, content/codec inspection, isolated transcoding, real-provider playback integration and Android video-player validation are still not implemented. The API issues five-minute signed playback URLs only after checking ownership, post visibility, follows and blocks. The post/feed slice now includes keyset-paginated chronological feed reads, public/follower/private visibility checks, block/mute filtering, post creation gated on owned ready media, and like/unlike endpoints. Content reports and moderator removal of actioned posts are covered by integration tests. The safety API now supports user reports, a role-protected pending-report queue, audited status decisions and appeals for actioned reports; moderation staffing, written enforcement standards, content-level reporting and review operations are still open. The Flutter creator discovery screen supports profile lookup and follow/unfollow. A Flutter privacy/safety screen now connects profile visibility, block/unblock and mute/unmute actions to the API. A Flutter feed screen now renders chronological posts, requests short-lived playback URLs, plays video, supports likes, pagination and user reports; this requires the configured media provider and processed ready assets to show actual video. Deployed API and physical-device end-to-end validation remain pending. This remains an early development build, not a beta-ready system: shared rate-limit storage, email verification, password reset, stronger session controls, privacy settings, feed, block/mute, additional abuse/security tests and independent review remain required.

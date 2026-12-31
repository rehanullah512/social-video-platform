# Initial Threat Model — Stage 2

**Status:** Engineering working draft; not an independent security audit or production approval.

## Assets

- User credentials, bearer sessions and account identifiers.
- Creator profiles and social graph.
- Original video uploads, derived renditions and private object keys.
- Reports, moderation decisions, appeals and audit records.
- Database, object-storage credentials, signing keys and operational secrets.

## Trust boundaries

1. Android client to HTTPS API.
2. API to PostgreSQL.
3. API to private object storage using server-side credentials.
4. Object storage quarantine area to isolated media-processing workers.
5. Moderators/admins to restricted moderation tools.
6. CI/deployment system to production secrets and infrastructure.

## Threats and current controls

| Threat | Current control | Residual work |
|---|---|---|
| Credential theft/replay | scrypt password hashing; opaque random bearer tokens; token hashes stored; logout revocation | Email verification/reset, session rotation/revocation policy, secure device tests |
| Brute-force login | Shared PostgreSQL IP/account rate-limit buckets | Load/abuse tests, alerting and operational tuning |
| SQL injection | Parameterized SQL and Zod validation | Independent review and fuzz testing |
| Unauthorized profile access | Private-profile checks; block checks | Complete authorization matrix for every endpoint |
| Abuse via follow/block | Server-side authentication; self-follow prevention; block removes both follow edges | Race/concurrency tests and block-list UX |
| Malicious media | Upload allowlist, size declaration cap, short-lived signed upload, quarantine state | Actual provider integration, byte-level validation, codec sandbox and malware policy |
| Storage credential exposure | Credentials server-side only; signed URL scope | Secret manager, rotation and cloud policy validation |
| Unsafe content | User reporting, moderator-only queue, audited decisions, post removal | Moderation staffing, policy, appeals review, escalation and child-safety procedure |
| Data loss | PostgreSQL schema/migrations | Production backups, restore drills, retention and disaster recovery |
| Supply-chain vulnerabilities | CI secret scan and dependency audit report | Remediate all advisories, lock dependencies and enforce policy |

## Security acceptance gates

- Threat-model review by qualified security reviewer.
- API authorization tests for owner, follower, blocked, muted, moderator and anonymous roles.
- Dependency audit with no unresolved critical/high runtime vulnerabilities.
- Storage integration test proving private bucket, scoped URL, quarantine and deletion.
- Worker sandbox and malicious media test suite.
- Backup restore and account/media deletion drills.
- Incident response and moderation escalation exercises.

## Known exclusions

No formal penetration test, privacy impact assessment, legal review, cloud configuration review, or independent security audit has been completed.

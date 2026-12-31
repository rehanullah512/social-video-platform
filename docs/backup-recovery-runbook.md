# Backup and Recovery Runbook

**Status:** Operational design draft. No production database or backup service is currently configured.

## Required production controls

- Automated encrypted PostgreSQL backups and point-in-time recovery (PITR) where supported.
- Separate backup credentials and storage from the primary application account.
- Restrict backup access to named operators; log access and restore actions.
- Define approved retention, recovery point objective (RPO) and recovery time objective (RTO) with the CEO.
- Back up media metadata and maintain a separate object-storage replication/versioning policy.
- Never assume a database backup includes video objects.

## Restore drill

1. Declare a scheduled restore exercise and use an isolated environment.
2. Restore a recent encrypted database backup without connecting it to production traffic.
3. Apply/verify migrations and compare row counts/integrity checks.
4. Restore a sample media object and confirm object-key mapping and access controls.
5. Verify revoked sessions, deleted-account suppression and moderation audit consistency.
6. Record elapsed time, missing data, errors and corrective actions.
7. Obtain engineering sign-off; repeat after major schema/storage changes.

## Incident recovery

- Stop destructive jobs and preserve relevant logs.
- Rotate credentials if compromise is suspected.
- Restore to a clean environment and validate before routing traffic.
- Do not restore deleted user data into production without applying deletion/retention tombstones.
- Record the incident timeline and post-incident actions.

## Release gate

No closed beta until backups are configured, a restore drill has passed, and RPO/RTO are approved.

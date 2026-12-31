# Data Governance and Retention Plan

**Status:** Engineering draft only — requires CEO approval and qualified Pakistan privacy/legal review before closed beta.

## Data inventory

| Data | Purpose | Proposed handling |
|---|---|---|
| Account identifiers (email, username, display name) | Authentication and creator identity | Restrict access; normalize; do not expose email publicly |
| Password hashes | Account authentication | Store scrypt hashes only; never log or export hashes |
| Session token hashes | Session validation | Store hashes only; revoke on logout/deletion |
| Follow/block/mute relationships | Social graph and safety preferences | User-controlled; remove or anonymize with account deletion |
| Uploaded media and renditions | Creator publishing and playback | Private storage; quarantine until validated; enforce ownership |
| Captions, likes and reports | Social interaction and safety | Apply moderation access controls and retention rules |
| Moderation decisions and audit events | Safety, appeals and accountability | Restrict access; preserve integrity; retain only under approved schedule |
| Operational logs | Reliability and security | Exclude passwords, bearer tokens and private media URLs |

## Proposed retention schedule (not yet approved)

- Active account data: while the account is active.
- Revoked/expired sessions: remove after a short operational grace period (proposed 30 days).
- Abandoned uploads: remove after a short expiry window (proposed 24 hours after upload authorization expires).
- Deleted media: remove originals and renditions from storage and CDN caches after deletion is verified.
- User-generated content after account deletion: delete or irreversibly anonymize unless a documented legal/safety hold applies.
- Security and moderation audit records: retain under a defined, counsel-reviewed schedule; restrict access.
- Backups: expire under an approved rolling retention schedule; deleted data may remain in encrypted backups until backup expiry, with restoration controls preventing deleted accounts from being reintroduced.

## Versioned notice and consent implementation

- PostgreSQL stores notice versions and a content hash, plus per-user acknowledgement, terms acceptance and optional marketing choices.
- Authenticated API endpoints read the current notice version and record/read consent history.
- The seeded `draft-2026-12-31` record is a placeholder only; it is explicitly marked as draft and must not be presented as a final legal policy or used to represent completed consent.
- Consent history is included in the account export.

## User controls required before beta

- Provide an understandable privacy notice and versioned acceptance records.
- Provide account data export in a portable format.
- Provide account deletion with clear timing and exceptions.
- Explain public/private profile visibility and what is visible to followers.
- Explain report, block and mute behavior.
- Provide contact/support channel for privacy requests and complaints.

## Access and minimization

- Use least-privilege service credentials and role-based operational access.
- Never place passwords, tokens, or provider secrets in analytics or logs.
- Restrict moderators to report and content metadata needed for review.
- Keep production user data out of development/test fixtures.
- Document subprocessors, hosting regions, transfer paths and deletion guarantees before selecting vendors.

## Open approvals

1. CEO approves product purposes, retention periods and support contact.
2. Qualified counsel reviews applicable Pakistan requirements and any other target market requirements.
3. Select storage, hosting, analytics and email vendors; document data locations and contracts.
4. Implement export/deletion endpoints and verify storage/backup deletion behavior.
5. Publish the final notice only after review; this draft is not a legal policy.

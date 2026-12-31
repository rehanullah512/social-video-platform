# ADR-004: Private object storage and isolated media processing

- **Status:** Proposed architecture baseline; provider selection and paid-resource approval remain open.
- **Date:** 2026-12-31
- **Decision owners:** Product/engineering; CEO approval required before creating paid infrastructure.

## Context

The mobile API must not receive large video payloads, expose storage credentials, or process untrusted media in the API process. Media uploads need resumable state, validation, quarantine, asynchronous transcoding, and controlled playback delivery.

## Decision

Use a private S3-compatible object-storage interface behind a server-side adapter. Do not bind application domain code to a single vendor. Keep original uploads private and quarantined until validation and processing succeed. Use short-lived, single-object signed upload URLs for clients. Store only object keys and media metadata in PostgreSQL; never store provider credentials in the app or repository.

A separate worker pool will:
1. Verify object existence, actual size, declared and detected media type, and checksum.
2. Reject unsupported or malformed media and enforce duration/resolution/size policy.
3. Run media probing and transcoding in an isolated, resource-limited environment with no unnecessary network access.
4. Write normalized renditions to a private processed-media namespace.
5. Mark the asset ready only after outputs are verified.
6. Publish through a CDN or signed playback endpoint; private media must not receive public permanent URLs.

## Required security controls

- Random, unguessable object keys; never use user-supplied filenames as storage paths.
- Signed upload URL expiry measured in minutes, scoped to one object and one method.
- Server-enforced upload size, MIME allowlist, checksum and ownership.
- Quarantine by default; no playback before validation and moderation checks.
- Worker isolation, CPU/memory/time limits, patched codecs and no shell interpolation.
- Authorization checks on every metadata and playback request.
- Retention/deletion jobs remove originals and derived renditions.
- Audit events for upload creation, completion, rejection, moderation and deletion.

## Provider selection gate

Compare at least two S3-compatible providers on Saudi/Pakistan access latency, regional availability, egress/CDN cost, signed URL support, lifecycle rules, data-processing terms, deletion guarantees and operational support. No paid bucket, CDN, domain or compute resource should be created until the CEO approves provider, region, budget and billing owner.

## Consequences

The application can implement provider-neutral media metadata and upload state now. Signed upload completion and playback delivery remain blocked on provider selection, credentials, a worker deployment and security validation. This ADR is not a production security approval.

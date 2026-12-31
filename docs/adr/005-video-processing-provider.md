# ADR-005: Managed video processing and delivery provider

- **Status:** CEO decision required before account setup or paid usage.
- **Research date:** 2026-12-31
- **Recommendation:** Cloudflare Stream for the closed-beta video ingest, encoding and playback service.

## Decision context

A social-video product needs adaptive bitrate encoding, playback delivery, private upload authorization, processing status and abuse controls. Building and operating a secure FFmpeg worker plus CDN is a significant Stage 2 risk for a small team. Storage-only providers do not transcode or provide a complete video playback service.

## Current public pricing comparison

| Option | Published pricing | Includes | Main trade-off |
|---|---:|---|---|
| Cloudflare Stream | $5 per 1,000 stored video minutes/month; $1 per 1,000 delivered minutes | Direct creator uploads, encoding, adaptive playback, delivery; ingress and encoding included | Delivery is usage-metered; must enforce duration, quota and spend alerts |
| Cloudflare R2 Standard | 10 GB-month free; then $0.0185/GB-month for new subscriptions from 2027-01-01; egress free | S3-compatible object storage and free internet egress | No video encoding or adaptive streaming; requires separate processing and delivery design |
| Backblaze B2 | $6.95/TB/month; egress free up to 3x average stored data, then $0.01/GB | S3-compatible object storage and low storage cost | Not a video transcoding/playback platform; CDN/processing must be added |

## Recommendation

Use Cloudflare Stream as the initial video service for closed beta. Its direct creator upload flow gives the client a one-time upload URL without exposing the API token; files over 200 MB require resumable tus uploads. It removes the need to run our own codec/transcoding worker for the first beta and provides a managed playback pipeline.

Keep the existing S3-compatible adapter as an optional future archive/original-storage integration, not as the initial playback pipeline. Do not operate two paid video stores until there is a clear retention or cost reason.

## Illustrative closed-beta budget

A small initial usage envelope of 1,000 minutes stored and 10,000 minutes delivered per month is approximately:
- Storage: $5/month.
- Delivery: $10/month.
- Stream subtotal: approximately $15/month, before taxes and any unrelated hosting/database costs.

This is an illustrative cap, not a forecast. Actual costs depend on total video duration stored and minutes delivered to all viewers. Add hard application quotas, account-level billing alerts and a kill switch before enabling uploads.

## Implementation changes after approval

1. Replace the initial S3 upload endpoint with a Cloudflare Stream direct-creator upload adapter.
2. Keep account API token server-side; return only one-time upload URLs.
3. Enforce max duration, file size and creator quotas before issuing upload URLs.
4. Persist Stream UID and processing status; verify webhook signatures and reconcile status via API.
5. Require signed playback URLs/tokens and apply profile, follow and block authorization in our API.
6. Add usage reporting, spend alerts, deletion synchronization and provider outage handling.
7. Verify upload and playback performance from Pakistan Zong and Saudi mobile networks.

## CEO approval required

- Approve Cloudflare Stream as the initial video provider.
- Approve a monthly Stream budget cap (recommended initial cap: **$25/month**, with alerts at 50%, 80% and 100%).
- Confirm who owns the Cloudflare account and billing method.
- Authorize creation of the Stream account/API token and test upload.

No paid account, billing method, API token or production storage has been created by this ADR.

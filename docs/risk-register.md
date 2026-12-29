# Initial Technical Risk Register

| ID | Risk | Impact | Initial control | Owner/status |
|---|---|---|---|---|
| R-01 | Unauthorized access to user accounts or creator content | Critical | Stage 2 authentication, authorization, ownership checks, and threat model | Open |
| R-02 | Unsafe or oversized media uploads | High | Treat uploads as untrusted; define limits, scanning, transcoding isolation, and storage controls in Stage 2 | Open |
| R-03 | Feed abuse, spam, and harmful content | High | Moderation/reporting policy and operational workflow required before beta | Open |
| R-04 | Data loss or database outage | High | Backups, restore drills, migration rollback strategy, and monitoring not yet implemented | Open |
| R-05 | Secrets exposed through source or CI | High | Ignore local env files; no production secrets in repo; add secret scanning and rotation procedure | Open |
| R-06 | Regional legal/privacy requirements not validated | High | Pakistan-first legal/privacy review and documented data-flow assessment before beta | Open |
| R-07 | Scale and video delivery costs exceed budget | High | Capacity and media-delivery cost model required before beta | Open |
| R-08 | CI platform drift breaks Android builds | Medium | Pin supported toolchain versions and keep Android build in CI | Open |

This is an initial engineering risk register, not a completed security assessment. Risk owners and residual risk acceptance require project leadership approval.

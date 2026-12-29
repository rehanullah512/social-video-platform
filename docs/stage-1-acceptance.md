# Stage 1 — Foundation & Acceptance

Stage 1 remains OPEN until every required item has reproducible evidence and CEO approval.

| Requirement | Status | Evidence required |
|---|---|---|
| Repository exists and is accessible | Verified | Successful read/write verification |
| Backend source scaffold committed | In progress | Commit and code review |
| Flutter source scaffold committed | In progress | Commit and code review |
| Android project builds and launches | Not verified | Green Android CI build and smoke test |
| Backend API builds and runs | Not verified | CI build and runtime health check |
| PostgreSQL connects | Not verified | Successful readiness check |
| Database migrations execute | Not verified | Migration job output on PostgreSQL |
| Automated tests pass | Not verified | Green CI test results |
| Environment validation works | Not verified | Valid/invalid configuration tests |
| No credentials/secrets exposed | Pending review | Secret scan and manual review |
| Architecture/setup documentation exists | In progress | Docs reviewed and complete |
| Regional requirements tested | Not started | Documented test matrix and results |
| Technical risks documented | In progress | Risk register and owners |

Do not mark Stage 1 complete based only on committed files. Stage 2 is gated until acceptance evidence is complete.

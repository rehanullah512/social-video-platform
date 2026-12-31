# Incident Response Runbook

**Status:** Draft; requires named on-call owners, contact details and legal review before beta.

## Severity examples

- **Critical:** suspected credential/secret compromise, unauthorized access to private media or user data, active destructive attack, or child-safety emergency.
- **High:** widespread outage, data corruption, sustained abuse campaign, or moderation queue unavailable during a serious safety event.
- **Medium:** isolated account abuse, limited feature outage, or suspected policy bypass without confirmed data exposure.
- **Low:** cosmetic issue or non-urgent operational defect.

## Response sequence

1. **Triage:** record reporter, observed impact, time, affected systems and evidence. Do not include passwords or bearer tokens in tickets.
2. **Contain:** disable affected credentials, revoke compromised sessions, restrict endpoints or isolate workers as appropriate.
3. **Preserve:** retain relevant security logs and audit events with controlled access; avoid collecting unnecessary user content.
4. **Assess:** identify data types, affected accounts, exposure window, vendor involvement and continuing risk.
5. **Escalate:** notify the designated engineering lead, CEO and qualified legal/privacy contact according to the approved escalation matrix.
6. **Communicate:** make user/regulator/vendor notifications only after the applicable legal requirements and facts are reviewed.
7. **Recover:** restore safe service, rotate secrets, validate controls and monitor for recurrence.
8. **Learn:** publish a blameless post-incident review with root cause, impact, timeline and assigned corrective actions.

## Required before beta

- Named primary/backup incident commanders and contact channels.
- Vendor escalation contacts and credential-rotation instructions.
- Approved notification decision tree with counsel.
- Moderation and child-safety escalation process.
- Tabletop exercise and recorded corrective actions.

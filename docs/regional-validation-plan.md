# Pakistan Regional Validation Plan

Target market: Pakistan-first. Regional validation is a release gate, not assumed complete by this plan.

## Required validation matrix

| Area | Validation activity | Evidence required | Status |
|---|---|---|---|
| Network quality | Test app startup, feed loading, and upload retry behavior on constrained mobile networks | Device/network test results | Partial Saudi smoke test: current app shell opened on both Wi-Fi and mobile data; feed/upload/retry performance cannot be tested because those features are not implemented. Pakistan networks not tested. |
| Android compatibility | Test supported Android versions and low-memory devices selected for beta | Device matrix and test report | One Saudi Arabia device smoke test passed: Redmi Note 13 (23129RAA4G), Android 15; ARM64 APK installed, opened and relaunched. No freeze/crash during a two-minute observation. Pakistan device coverage not run. |
| Localization | Review Urdu and English layouts, RTL behavior, numerals, and text truncation | Screenshot-based QA checklist | Implementation committed: English/Urdu supported locales, localized home-screen strings, language menu and RTL-aware directionality. CI run #52801870987 queued; physical-device screenshots and layout verification still pending. |
| Phone/account flows | Verify selected signup and recovery flows against supported local delivery channels | Provider approval and end-to-end test | Not run; account flows are not implemented in the initial scaffold |
| Privacy and consent | Review notices, consent, retention, deletion, and user reporting | Approved policy and test evidence | Not run |
| Content safety | Validate reporting, moderation escalation, age-appropriate controls, and response procedures | Moderation runbook and scenario tests | Not run |
| Data handling | Map personal data, media storage, processors, access, backups, and deletion | Data-flow inventory and legal review | Not run |
| Payments/monetization | If enabled, validate payment provider availability and applicable requirements | Provider confirmation and legal review | Not in initial scaffold |

## Recorded preliminary Saudi device test

- Date: 2026-12-30.
- Test location: Riyadh, Saudi Arabia (not a Pakistan regional test).
- Device: Redmi Note 13, model 23129RAA4G, Android 15.
- First universal APK attempt: installation failed with generic “App not installed”.
- Subsequent ARM64 debug APK: installation succeeded; app opened to the current static HomeScreen.
- Startup observation: plain white screen for approximately 2–3 seconds before the HomeScreen.
- Restart/relaunch: passed; tester reports no stop or crash.
- Wi-Fi: passed for opening the current app shell.
- Mobile data: passed for opening the current app shell.
- Stability: passed for two minutes with no reported freeze or unexpected close.
- Initial Urdu system-language check before localization commit: app remained in English. Localization code has since been committed; verify after the new ARM64 build passes CI.
- Product navigation: not implemented in the current shell.
- Evidence: user-supplied HomeScreen screenshot and written results in conversation dated 2026-12-30.

## Release gate

No Pakistan regional item is marked passed based on Saudi testing. The Urdu localization implementation still requires a physical device retest in Saudi Arabia and separate Pakistan tester review. No regional item is marked passed without a named tester, date, environment/device, expected result, actual result, and evidence link. Saudi Arabia preliminary device results do not substitute for Pakistan network/operator and local-market validation. Obtain qualified local legal/privacy review before public beta; this document is not legal advice.

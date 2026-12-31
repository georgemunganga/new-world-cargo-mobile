# Production stabilisation — milestone 1: candidate integrity
31 December 2026 (CAT).

Reference: backend docs/mobile-production-stabilisation.md and the production UAT register. The release gate remains **HOLD**. Source-level release profile safeguards now distinguish production from the existing preview/device-QA paths. Preserve existing QA identifiers, native fingerprints, channels and signing configuration. The Customer store profile uses its existing disabled-OTA policy and approved production API/admin/tracking hosts; Agent and Driver's explicit store profiles use app-bundle, production environment and separate production channel. A profile is not permission to publish; production operational routes remain gated at Laravel. Full locked dependencies, CI billing, migration, provider isolation, approved production grants and actual installed update IDs still require acceptance.

No visual/UI changes. This milestone performs no deployment, live collection, backend migration or release publication. Tests: Customer profile/host/upload gate 21 passed; Agent 211 and Driver 170 portable regression tests passed (includes profile/session; excludes missing native/asset dependencies); backend verification scripts 12 passed (isolated). Keep preview pipelines untouched. Record exact candidate SHA and compatible QA device evidence before release. Do not configure staging credentials in production.

Next: Customer draft integrity and signed local ZMW price; then approved sandbox payment and manual custody UAT. Do not advance an acceptance gate solely because source was pushed.

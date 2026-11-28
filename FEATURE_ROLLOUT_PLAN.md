# Gym Platform — Feature Rollout Plan

**Prepared:** 2026-11-15

**Projects:** Mobile (`app/V3Features`), backend (`backend`), web (`v2web`)

> Roadmap items below are proposals from `PROJECT_SOURCE_OF_TRUTH.md`, not approved feature contracts. Before implementation, the owner must agree to each feature's behavior, roles, API/data contract, acceptance criteria, and release plan in the source of truth.

## Current release baseline

| Project | Branch | Current commit | Current state |
|---|---|---|---|
| Mobile | `app/V3Features` | `c2d0758` | Committed locally; one commit ahead of origin |
| Backend | `backend` | `a2094ae` | Committed locally; one commit ahead of origin |
| Web | `v2web` | `d1a757d` | Committed locally; one commit ahead of origin |

The mobile TypeScript check, backend helper check and JavaScript syntax checks, web production build, and repository whitespace checks passed. Render deployment and live Chapa flows have not been verified. Complete this baseline release gate before using it as the starting point for new feature work.

## Suggested sequencing

This sequence is a planning recommendation based on the dependencies recorded in the roadmap. The owner can change priorities. No feature is implementation-ready until its decision record is agreed.

| Order | Feature | Dependency or reason for order | Current state |
|---:|---|---|---|
| 0 | Release the current V3 and checkout baseline | Confirm Render serves `a2094ae`; configure the mobile production API origin; complete the baseline smoke checks. | Committed; release verification pending |
| 1 | Admin profile update | Confirm editable fields and permissions; existing admin profile reads/UI provide a starting point. | Proposed; contract not agreed |
| 2 | Super-admin supervision and approval | Define platform authority, approval targets, audit trail, and account recovery/security. This can establish the approval workflow used by gym onboarding. | Proposed; contract not agreed |
| 3 | Self-registration for gyms | Decide verification, duplicate handling, and when a registered gym becomes bookable; coordinate with the approval model. | Proposed; contract not agreed |
| 4 | Customizable individual gym websites | One shared template at `/gyms/:gymId`; admin-wide branding; explicit draft preview/publish; show approved gym details and active packages. | Implemented and locally verified; production deployment verification pending |
| 5 | Trainer relationship types | Decide private-hired vs gym-assigned relationships and how these interact with independent vs gym-affiliated onboarding. This is a prerequisite to trainer payment rules. | Proposed; contract not agreed |
| 6 | Trainer payment options | Specify direct and gym-mediated collection, settlement, fees, refunds, receipts, and payout responsibility using the relationship model. | Proposed; contract not agreed |
| 7 | Trainer video sharing with clients | Decide media storage/hosting, client access, retention, format/size limits, and moderation. | Proposed; contract not agreed |
| 8 | Content sharing for users | Decide content types, audience/privacy, moderation, reporting, and ownership before building publishing flows. | Proposed; contract not agreed |

Trainer relationship types and trainer payments should be specified together, even if they ship as separate increments. Gym self-registration and super-admin approval should also agree on a shared approval lifecycle before either client implements it.

## Required delivery checkpoints for every feature

Use this sequence for each feature. Do not skip a gate; record evidence and commit/deployment IDs in the feature's tracker row.

### 1. Decide and contract

- [ ] Confirm user outcome, roles, permissions, and edge cases.
- [ ] Complete the feature's decision record in `PROJECT_SOURCE_OF_TRUTH.md`.
- [ ] Agree API methods/paths, request and response envelopes, error codes, authorization, and compatibility.
- [ ] Agree data model, migration/backfill/rollback plan, privacy/security/payment implications, and acceptance criteria.
- [ ] Mark backend, mobile, web, and operational owners; identify the test environment and release target.

**Gate:** owner and affected project owners agree the contract. If a decision is unresolved, do only independent work.

### 2. Implement backend and prove server behavior

- [ ] Implement server-side validation, authorization, ownership, and state transitions first.
- [ ] Add or update focused unit/integration tests, including failure and unauthorized paths.
- [ ] Test migrations and rollback against a disposable/staging database when schema changes apply.
- [ ] Verify idempotency, concurrency, and external provider failures for booking/payment/media features.
- [ ] Run backend lint/type/syntax/test checks and capture command output or CI run ID.

**Gate:** backend contract and acceptance tests pass before client integration is considered complete.

### 3. Integrate each affected client

- [ ] Update typed API services/adapters and preserve response envelopes.
- [ ] Implement loading, empty, error, retry, success, and unauthorized states.
- [ ] Test mobile and web against the same backend contract and test data.
- [ ] Run mobile typecheck/build and web production build; record results.
- [ ] Run feature-specific manual end-to-end scenarios and capture environment, tester, date, and sanitized evidence.

**Gate:** all affected clients pass the feature acceptance criteria; no client-only simulation of server-owned decisions.

### 4. Commit the feature

- [ ] Review the complete diff and confirm only feature-related files are included.
- [ ] Run whitespace checks and the agreed automated checks on the final staged diff.
- [ ] Commit backend, web, and mobile changes on their current feature branches with linked commit IDs.
- [ ] Update the source-of-truth decision record with implementation references and verification results.

**Gate:** all affected repositories are clean and the coordinated commits are recorded. Push only after the project owner authorizes the push/release step.

### 5. Deploy and verify

- [ ] Deploy backend first using the agreed Render service/environment; confirm migration and health/readiness.
- [ ] Run API smoke checks against the deployed backend before deploying clients.
- [ ] Deploy the web client and build/release the mobile client with the correct API origin and deep-link configuration.
- [ ] Run the production smoke checklist with test accounts and sandbox payment/media providers where available.
- [ ] Check logs/metrics for errors and confirm no test records or payments remain unresolved.
- [ ] Record deployment IDs/URLs, commit SHAs, test results, and rollback instructions.
- [ ] Mark the feature shipped only after post-deploy checks pass; otherwise record the issue and rollback/repair action.

**Gate:** deployed backend and every affected client pass smoke checks against the same contract.

## Feature-specific decision and test focus

| Feature | Decisions required before coding | Minimum verification focus |
|---|---|---|
| Admin profile update | Editable fields, immutable fields, role/ownership, validation, password/security changes | Allowed/disallowed field updates, invalid values, unauthorized role, persisted values across reload |
| Super-admin supervision | Role grant/recovery, approval targets, scope boundaries, audit events, account protection | Role boundary matrix, unauthorized requests, audit completeness, recovery and lockout behavior |
| Gym self-registration | Registration identity, duplicates, verification, approval lifecycle, public/bookable transition | Duplicate registrations, pending/rejected/approved flows, public visibility and booking gates |
| Gym websites | Shared admin branding, stable gym route, publication gates, and public field set are agreed in `PROJECT_SOURCE_OF_TRUTH.md`. | Owner-only edits, approval/activity/publication gates, guest booking return, responsive/accessibility, and no private data exposure |
| Trainer relationships | Relationship dimensions, assignment/removal, trainer affiliation, client consent, permissions | Private vs assigned access, independent vs gym-affiliated combinations, removal and reassignment |
| Trainer payment options | Collector, payee/merchant, settlement, fees, refunds, receipts, payout reconciliation | Success/failure/retry/idempotency, fee calculations, refund lifecycle, ledger/payout reconciliation |
| Trainer video sharing | Upload limits/formats, storage, access, retention/deletion, moderation | Unauthorized access, upload validation, expired/revoked access, retention deletion, provider errors |
| User content sharing | Content/audience types, privacy defaults, reporting, moderation, ownership/deletion | Audience visibility, blocked/reported content, moderation actions, deletion and abuse cases |

## Per-feature tracking template

Copy this block into the project tracker for each feature and update it at every checkpoint.

### Feature: `<name>`

- **Status:** Proposed / Specifying / Contract agreed / Implementing / Testing / Ready to commit / Deployed / Shipped
- **Decision record:** link or section in `PROJECT_SOURCE_OF_TRUTH.md`
- **Affected projects:** Backend / Web / Mobile / Operations
- **Owner(s):**
- **Acceptance criteria:**
- **Test environment and test data:**
- **Checkpoint 1 — Contract:** date, decision owner, outcome
- **Checkpoint 2 — Backend tests:** commands/CI, result, evidence
- **Checkpoint 3 — Client checks:** commands/CI, result, evidence
- **Checkpoint 4 — Manual end-to-end:** tester, date, environment, pass/fail, issues
- **Checkpoint 5 — Commits:** backend SHA / web SHA / mobile SHA
- **Checkpoint 6 — Deployment:** Render service/deploy ID, web URL/deploy ID, mobile build/release ID
- **Checkpoint 7 — Post-deploy smoke:** result, logs/metrics, rollback decision
- **Open issues / rollback plan:**

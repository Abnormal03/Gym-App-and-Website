# Gym Platform — Shared Project Source of Truth

**Purpose:** Coordinate mobile app, backend, and web work from the same description of the current system and the agreed future scope.

**Last reviewed:** 2026-11-27
**Status:** Baseline captured; roadmap items are proposals until their decision records are completed.  
**Maintainer:** Product/engineering team. The mobile app developer maintains this document with input from backend and web owners.

## How to use this document

- Treat **Current system** as a code-based snapshot, not a guarantee that every flow has been verified against a running deployment.
- Treat **Planned features** as requested scope, not implemented functionality or settled requirements.
- Before starting an item, agree on its decisions and acceptance criteria below. Update the API/data contract here before or alongside implementation.
- Backend authorization and validation are authoritative. A client-side route guard or hidden control is not a security boundary.
- Keep this file in version control. For a change spanning projects, each project owner should review the contract and record the implementation PR/commit under the feature.

## Projects and code locations

| Project | Location | Current role |
|---|---|---|
| Member mobile application | `Gym-App-and-Website/application` (this repo, branch `app/V3Features`) | Expo / React Native member app |
| Backend | `~/projects/gym-backend/backend` (separate repo, observed branch `backend`) | Express API, Prisma/PostgreSQL, JWT auth, payments, Socket.IO |
| Web application | `~/projects/gym-website/website` (observed branch `v2web`) | React / Vite portal for members, gym admins, providers, nutrition consultants, and staff |

The `backend/` folder and `backend` branch inside the mobile repository are an older, reduced snapshot. Use `~/projects/gym-backend` as the backend implementation reference unless the team explicitly changes that source. Do not copy an API contract from the old snapshot without checking the expanded backend.

## Current system

### Architecture

- The mobile and web clients call the same HTTP API under `/api` using Bearer JWTs.
- The backend is Express with Prisma and PostgreSQL. It owns persisted state, business rules, role checks, bookings, payments, and provider/staff management.
- Chapa handles hosted payment. The backend creates/validates payment state and handles callback/webhook verification; clients must not treat a browser redirect as proof of payment.
- The web portal is one React application with role-specific routes. The mobile app is an Expo Router application focused on members.
- Real-time chat is available in the backend through Socket.IO. The mobile client has a Socket.IO chat-thread flow. The web README describes polling for chat; the web client should be checked before assuming parity.

### Roles present in the code

`MEMBER`, `GYM_ADMIN`, `GYM_STAFF`, `TRAINER`, `PHYSIOTHERAPIST`, and `NUTRITION_CONSULTANT` are represented in current backend/web flows. The requested **super admin** role is not established by the reviewed routes and is a future design item.

### Current member flow

1. Register/login through `/api/auth/register` and `/api/auth/login`.
2. Browse gyms and availability via `/api/gyms`; inspect packages via `/api/packages`.
3. Quote and create a checkout via `/api/checkout/quote` and `/api/checkout`.
4. If payment is needed, initialize/verify through `/api/payments`; the payment page is hosted by Chapa.
5. Read bookings via `/api/bookings` or `/api/bookings/my-bookings`. The app's booking service exposes both forms.
6. Request a member check-in pass through `/api/me/pass`; gym staff/admin scan through `/api/checkins/scan`.

The mobile booking screen currently uses the combined checkout endpoint. Older guides describe a separate booking creation followed by payment initialization; use the current implementation and live backend contract when changing this flow.

### Current web portal

The web code has member booking/profile/session/chat views; gym admin pages for gyms, packages, bookings, members, providers, staff, payouts, leaderboard, and profile; provider pages for profile/account, availability, packages, clients, sessions, reviews, and earnings; nutrition consultant pages; and staff dashboard/check-in/account pages.

Web auth supports member, admin, provider, and staff login entry points. It normalizes the different token response envelopes and validates/restores sessions via `/api/auth/me`. The portal README says gym admin, trainer, physiotherapist, nutrition consultant, and staff are role-specific experiences.

### Current trainer/provider and payment groundwork

- Backend provider records are typed (trainer, physiotherapist, nutrition consultant) and associated with a gym when applicable. Provider self-service endpoints exist for profile, availability, packages, clients, and nutrition consultation plans.
- Members can select a provider as part of a gym checkout/session flow.
- Provider earnings and payout endpoints/UI exist. Gym admins have payout management in the web UI.
- The reviewed model/routes do **not** establish the requested distinction among private-hired, gym-assigned, and independently registered trainers as full business relationships. Nor do they settle who collects/owes each payment in all three cases.

## V3 mobile UI refresh: home and member navigation

- **Status:** UI implementation complete locally; product review and runtime verification pending.
- **User outcome:** Members can find a gym quickly and reach their main destinations from the bottom navigation, drawer, and refreshed member screens.
- **Scope:** Refresh the home, bottom tabs, drawer, auth, gym details, bookings, sessions, profile, settings, payment history, and booking-related screens to follow the supplied references. Booking/payment API behavior is tracked separately in the checkout contract below.
- **Home behavior:** Show a greeting using the signed-in member's name, a gym search field, the existing near-me action, quick gym filters, a “Nearby gyms” list with “See all”, and gym cards showing the available gym information. Preserve current gym details navigation, loading, retry, and empty/error handling.
- **Bottom navigation shown in reference:** Home, Feed, Bookings, Chats, Profile. Bookings, Chats, and Profile keep their existing routes. Feed opens a clearly labeled empty “Coming soon” state for this slice; content-sharing behavior remains a separate future feature.
- **Drawer shown in reference:** Member initials/photo, name and email; Home, My Bookings, My Sessions, Payment History, My Ratings and Reviews, Settings, Help and Support, Terms of Service, Privacy Policy, and Log Out. Keep existing route/logout behavior unless a separate route contract is agreed.
- **Existing app data shapes:** signed-in member from the auth store; gym cards use the existing `Gym` type. No mobile API, database, or payment contract change is part of this UI slice.
- **Existing backend dependency (verified in source):** `GET /api/gyms` and `GET /api/gyms/search` provide the current gym list/search flow; the app already uses device location and gym detail requests for “Near me”. The list fields include name, address, hours, capacity, photos, and amenities.
- **Known data gap:** The expanded backend's gym-list query does not include package data or a monthly price. Do not hard-code a sample price or silently add a request per gym. The card shows a monthly price only if monthly package data is already present on the gym object; current live gym-list responses therefore omit it.
- **Working UI assumptions:** (1) Feed opens a labeled “Coming soon” empty state with no fabricated posts; (2) the 24/7 chip recognizes `00:00`–`23:59` hours because the current backend requires opening time to be earlier than closing time; (3) show a gym price only when the current list data includes a valid monthly package, and make no extra request per card. The current gym list contains no package data, so current live cards will omit the price. These assumptions can be changed by the project owner during review.
- **Acceptance criteria:** Match the supplied home/drawer/tab visual hierarchy; remain usable in light and dark themes; provide accessible labels and selected states; preserve the live gym search, near-me, gym-detail, drawer navigation, and logout behavior; show correct loading, empty, and error/retry states; do not represent demo or placeholder content as live data.
- **Implementation references:** `APPLICATION_DEV_CHECKLIST.md` (Phase A–E workflow); current implementation branch `app/V3Features`.

## V3 mobile auth and drawer access refresh

- **Status:** UI implementation complete locally; product review and runtime verification pending.
- **Scope:** Restyle existing member sign-in and sign-up screens with Bole Elite branding, light/dark selection, language affordance, password visibility control, and inline auth error presentation. Make drawer access explicit with a hamburger on Home while keeping the avatar as a profile shortcut.
- **Visual system:** Use the shared light/dark theme palette across auth and Home. Keep a common type hierarchy (page titles, supporting text, field labels/input text, and controls) and match the supplied proportions, including larger gym imagery and readable bottom-tab labels.
- **Behavior and contracts:** Existing `/api/auth/login` and `/api/auth/register` service calls, payloads, session persistence, and post-auth navigation remain unchanged. Auth errors stay client presentation state; no API or backend contract changes are part of this UI update. The sign-in screen shows a generic recoverable error banner and red input outlines when authentication fails.
- **Acceptance criteria:** Auth screens follow the provided light/dark hierarchy; error feedback is visible above the form and invalid fields are highlighted; password visibility remains controllable; the Home hamburger opens the existing member drawer and profile avatar opens Profile.
- **Open limitation:** The existing “Forgot password?” link has no implemented route or backend contract, so this visual pass does not add a recovery flow.
- **Implementation references:** `application/app/(app)/(auth)/login.tsx`, `application/app/(app)/(auth)/Signup.tsx`, and `application/app/(app)/(drawer)/(tabs)/index.tsx`. No backend or web changes planned.

## Cross-client API conventions

- Base URL is environment-configured. Mobile uses `EXPO_PUBLIC_API_URL` and appends `/api` if needed. Web uses `VITE_API_URL` as the backend host root and includes `/api/...` in its API modules.
- The web client currently defaults to the deployed Render backend at `https://gym-app-and-website.onrender.com`. Mobile builds must set `EXPO_PUBLIC_API_URL` to that origin (or origin plus `/api`) in their build environment; `application/env.example` remains configured for local development.
- Authenticated requests send `Authorization: Bearer <token>`.
- Backend role and resource ownership checks decide access; frontend guards exist to improve navigation only.
- Preserve each endpoint's actual request/response envelope. The mobile Axios response interceptor returns `response.data`; the web API client also normalizes envelopes. Avoid silently changing response shapes used by either client.
- Keep monetary values in ETB unless a feature decision explicitly adds currencies. Booking times are presented in Addis Ababa time in the web app; clients should send explicit offsets/instants and backend remains responsible for canonical time handling.
- Some web API modules deliberately call `/api/v1/...` paths marked as not verified/available in their own comments. The inspected backend mounts many current routes at `/api/...` without `/v1`. Treat these endpoints as a known contract mismatch and verify before depending on them.

## Planned features (requested; not yet specified or implemented as a complete set)

No ordering or release commitment has been agreed. Work will be taken one item at a time.

1. **Content sharing for users** — audience, content types, privacy, moderation, reporting, and ownership are undecided.
2. **Self-registration for gyms** — **Passed in the owner's runtime check; implementation is present in the local backend and web worktrees.** A gym owner submits owner name/email/password plus gym name, address, coordinates, opening/closing times, capacity, and optional photos/amenities. Submission creates a gym admin and a `PENDING` gym; the owner can log in to view application status but cannot use gym-management APIs until approval. Platform approval is the initial verification gate. Reject duplicate owner emails across user/admin accounts and duplicate normalized gym name/address pairs with HTTP 409. Existing gyms/admin creation remain approved and unchanged. Only `APPROVED` gyms are publicly listed or retrievable. Rejections show the super-admin's required reason; owner may contact support and submit again only after contacting support (no self-edit/resubmission in this slice). This status reflects the owner's reported runtime check; no independent production smoke was run for this update.
3. **Customizable individual gym websites** — **Contract agreed on 2026-11-27 and refined on 2026-11-28.** Use one shared responsive template at `/gyms/:gymId` on the main website. Each gym admin owns one shared brand profile that applies to every gym they administer. The profile includes a logo URL, primary color, headline, introductory text, contact email, and contact phone. Gym-specific name, location, hours, photos, amenities, and active packages/prices come from the gym's approved data. A page is public only when that gym is approved, active, and explicitly published. Admins can preview a draft before publishing and view a per-gym list of public links after publication. Visitors can start booking for the selected gym; guests authenticate or create a member account first and return to that gym's booking flow. Public pages expose no member, staff, provider, or operational data.
4. **Trainer payment options** — direct payment from member to trainer and indirect payment through a gym are requested. Collection, settlement, fees, refunds, receipts, and payout responsibilities need decisions.
5. **Trainer video sharing with clients** — upload/hosting, access control, retention, size/format limits, and moderation need decisions.
6. **Admin profile update** — **Contract agreed; implementation in progress.** A gym admin may update only their own display name. Email remains immutable because it is the login identifier. Password changes are outside this feature and remain on a separate account-security path. The `GymAdmin` model has no phone field, so this feature does not add one. No database migration is needed. The web profile UI exposes name editing; backend authorization derives the admin ID from the authenticated token, rejects unknown fields, validates trimmed names to 2–100 characters, and returns the existing admin response envelope with the updated profile. Acceptance: authorized admin can save a valid name and see it after reload; invalid names and attempts to alter email/password/other fields are rejected; unauthenticated or non-admin callers cannot update it; another admin's profile cannot be targeted; existing profile reads remain compatible.
7. **Super admin supervision and approval** — initial agreed scope is platform-wide visibility into gym registrations and the ability to approve or reject them, with an audit record for every decision. No other platform-wide admin powers are included in this increment. Account provisioning and detailed rejection/audit fields remain to be decided before implementation.
8. **Trainer relationship types** — support and distinguish:
   - **Private Trainer:** trainer independently selected and hired by a member.
   - **Gym-Assigned Trainer:** trainer assigned to a member by the gym.
   - **Independent Trainer:** trainer registers on the platform independently rather than through a gym.

These are separate dimensions: “private” and “gym-assigned” describe how a trainer/member relationship starts; “independent” describes trainer onboarding/affiliation. One trainer may be independent and privately hired. The team must decide whether an independently registered trainer can also be assigned by a gym, and whether a private hire can involve a gym-affiliated trainer, before finalizing the data model.

## Feature contract and decision record

### Feature: Admin profile update

- **Status:** Contract agreed; implementation in progress
- **User problem and outcome:** Gym admins can correct their own display name from the existing profile page.
- **Scope:** Update the authenticated admin's name only. Keep email read-only; exclude password, phone, role, and gym ownership. No schema migration.
- **API/data contract:** Add an authenticated `PATCH /api/admin/profile` endpoint guarded by `GYM_ADMIN`. The server obtains the admin ID from the verified token, accepts only `{ "name": "..." }`, trims it, validates 2–100 characters, and returns `{ success: true, admin }` with `id`, `name`, `email`, and `createdAt`. Existing `GET /api/admin/profile` remains unchanged.
- **Authorization and validation:** No caller-supplied admin ID. Strict request validation rejects extra fields, including email and password. Missing admin returns 404; invalid input follows the backend's established validation error envelope.
- **Acceptance criteria:** A valid name is saved and persists on reload; invalid/blank/too-long names and attempts to change email/password are rejected; unauthenticated and non-admin requests are denied; a caller cannot target another admin; existing profile reads remain compatible.
- **Affected clients:** Web admin profile only. Mobile has no admin profile surface. Backend is authoritative; no mobile or database change.
- **Decision owner / due date:** Project owner agreed name-only scope on 2026-11-20.
- **Implementation references:** Pending implementation commits for `gym-backend` and `gym-website`.

### Feature: Super-admin supervision and gym registration approval

- **Status:** Existing approval workflow implemented; full submission details and review lifecycle follow-ups in progress
- **User problem and outcome:** Platform owners need to review gym registrations across the platform and make an auditable approval decision.
- **Agreed scope:** A platform-level super-admin can view gym registration submissions across all gyms and approve or reject a submission. Record each decision in an audit trail. This increment does not grant broad editing, payout, refund, member, or gym-operation powers.
- **Super-admin profile:** The platform admin also has a profile page showing their own name, email, role, and creation date, plus platform-wide counts for gyms and gym admins. No profile-edit action is included in this increment.
- **Current-system constraints:** The expanded backend has a `SUPER_ADMIN` role, gym-registration approval status, and approval audit model. Gym self-registration creates pending gyms. By this request, new gyms created by a signed-in `GYM_ADMIN` also start `PENDING`; existing gyms remain approved. Requested re-review of major gym edits needs a product decision before behavior changes.
- **Account provisioning:** No public super-admin registration. An operator provisions the initial account out of band using a one-time backend provisioning script/environment inputs; the password is hashed and never returned or logged. The account is stored separately from `GymAdmin` and can be deactivated by an operator through the database.
- **Data contract:** `Gym.approvalStatus` is `PENDING`, `APPROVED`, or `REJECTED`; existing gyms default to `APPROVED`, while self-registered and newly admin-created gyms start `PENDING`. Changes to name, address, latitude, longitude, opening/closing time, or capacity on an approved gym set it to `PENDING` and refresh `reviewRequestedAt`; the changed details are saved but the gym is omitted from public listings and booking until approval. Unchanged values do not trigger review. Photo, amenity, and active/inactive changes do not trigger review by themselves. Add `reviewRequestedAt` to order the review queue by latest submission/edit. Add `SuperAdmin` (name, unique email, password hash, active flag, created/updated timestamps) and `GymApprovalAudit` (gym, actor, decision, reason, timestamp). Rejection requires a trimmed reason; approval reason is optional. Decision and audit insert are one transaction. Repeated decision on a non-pending gym returns a conflict.
- **API contract:** `POST /api/auth/super-admin/login` accepts email/password and returns `{ success, user: { id, name, email, role: "SUPER_ADMIN" }, token }`. `GET /api/super-admin/registrations?status=PENDING` returns `{ success, registrations, pagination }` with complete gym submission details (location, hours, capacity, photos, amenities) and owner contact. `POST /api/super-admin/registrations/:gymId/approve` accepts optional `{ reason }`; `POST /api/super-admin/registrations/:gymId/reject` requires `{ reason }`; both return `{ success, registration, audit }`. Actor ID comes only from the verified super-admin token. Exact pagination defaults follow existing backend conventions. `GET /api/admin/dashboard?gymId=...` and `GET /api/bookings/stats?gymId=...` return metrics only when the gym belongs to the authenticated admin; calls without `gymId` preserve existing behavior. Gym dashboard metrics count distinct users with bookings at that gym and payment records attached to its bookings.
- **Authorization:** Super-admin identity is loaded from its own table and active status is checked on every protected request. `GYM_ADMIN` and other roles cannot list cross-platform registrations or decide one. Do not infer platform authority from a client-supplied ID or role.
- **Acceptance criteria:** Only the platform-level role can see all registrations or decide them; every decision records actor, target, decision, reason (required for rejection), and time; approval and audit write atomically; only pending registrations can be decided; pending/rejected gyms are omitted from public listings and booking; existing gyms stay approved and public until a major field is changed; major changes save the new values, require review, and make the gym unavailable until approved; unchanged major values and photo/amenity edits alone do not trigger review; newly created gyms await platform approval; no public super-admin signup exists.
- **Registration coordination:** Self-registration and signed-in gym-admin creation create gyms as `PENDING` and supply the gym and owner contact fields needed for review. Existing gyms remain approved. The owner can retrieve their gyms through the authenticated admin gyms endpoint, including pending gyms.
- **Affected clients:** Expanded backend and web admin console; no member mobile UI unless the agreed public visibility behavior requires it.
- **Open decisions / owner:** None. Major fields and temporary unavailability pending re-approval were confirmed by the project owner on 2026-11-27.
- **Implementation references:** `gym-backend/backend/services/gym.service.js`, `gym-backend/backend/services/superAdmin.service.js`, `gym-backend/backend/prisma/migrations/20261127130000_gym_review_requested_at/migration.sql`, and `gym-website/website/src/pages/admin/SuperAdminRegistrations.jsx`.

### Feature: Gym self-registration

- **Status:** Passed in owner's runtime check; gym admin metrics and registration review details follow-ups in progress
- **User problem and outcome:** A gym owner can apply to join the platform without an existing gym-admin account, then see whether the platform approved the application.
- **Registration request:** `POST /api/gyms/register` accepts `{ ownerName, ownerEmail, password, name, address, latitude, longitude, openingTime, closingTime, capacity, photos?, amenities? }`. Owner email is trimmed/lowercased; names/address are trimmed. Password follows the current admin password policy (8–72 chars, at least one letter and one digit). Required gym fields follow current gym validation; photos and amenities default to empty arrays.
- **Creation and response:** Create a `GymAdmin` and one `Gym` with `approvalStatus: PENDING` atomically. Return HTTP 201 `{ success: true, registration: { id, name, approvalStatus, createdAt }, admin: { id, name, email, role: "GYM_ADMIN_PENDING" }, token }`. The token is scoped to the pending-registration status route only. New gyms created by a signed-in `GYM_ADMIN` also require platform approval; existing gyms remain approved. The super-admin pending-registration response includes gym location, hours, capacity, submitted photos/amenities, and the owner name/email so the request can be reviewed before decision.
- **Login/status:** Existing `POST /api/auth/admin/login` remains the login entry. An admin with an approved gym receives the existing `GYM_ADMIN` role; an admin with only pending/rejected applications receives `GYM_ADMIN_PENDING`. `GET /api/gyms/my-registration` returns the caller's gym name, status, submission time, and latest rejection reason. Pending admins are denied all gym-admin operations. Re-login after approval yields `GYM_ADMIN` access. Rejected applications cannot be edited or resubmitted in this increment; status response includes the decision reason.
- **Duplicate behavior:** Return HTTP 409 for an owner email already used by a member or gym admin, or a gym whose trimmed/case-normalized name and address both match an existing gym. Check before create inside a transaction. Do not disclose the existing account or gym details.
- **Verification/public visibility:** Platform approval is the initial verification step; no email/phone OTP is added. Pending and rejected gyms remain absent from public gym list, search, details, and booking flows. Existing gyms default to `APPROVED` and retain current visibility.
- **Approval coordination:** Super-admin approval atomically changes the gym to `APPROVED` and writes the audit row. Rejection requires a reason and records it. Pending owner login sees status but has no gym-management API permissions.
- **Acceptance criteria:** Valid application creates exactly one pending gym and owner; invalid fields are rejected; duplicate email/name-address returns 409 without partial records; owner can log in and view status; pending/rejected owner cannot use admin operations; approval enables admin access on fresh login and public gym visibility; rejection reason is visible to owner while gym remains private; legacy gyms remain approved, while newly created gyms require review.
- **Affected clients:** Expanded backend and web. No mobile registration form in this increment.
- **Decision owner / due date:** Project owner confirmed this behavior on 2026-11-21.
- **Implementation references:** Local `gym-backend` and `gym-website/website` worktrees; owner reports the registration flow passed at runtime. Deployed SHAs/IDs are not recorded here.

### Feature: Customizable individual gym websites

- **Status:** Implemented and locally verified in backend and web; deployment verification pending
- **User problem and outcome:** Each gym can share a branded public page on the main website and send prospective members directly into booking for that gym.
- **Roles and permissions:** Public visitors may read a published page. A `GYM_ADMIN` may edit the shared brand profile and publication state only for gyms owned by the authenticated admin. Backend ownership checks are authoritative. Publishing requires the gym to be `APPROVED` and active; unpublishing is always allowed. `SUPER_ADMIN`, members, and other admins do not receive edit permission in this feature.
- **Web behavior:** Render the single responsive template at `/gyms/:gymId`, following the approved reference hierarchy: a single Gym Platform navigation bar, then a gym hero with headline, intro, facts, booking CTA, and large photo; amenities, packages, gallery, and shared contact details follow. Do not add a second gym-specific header above the hero. Admin branding (logo, primary color, headline, intro text, contact email, contact phone) is shared across all gyms owned by that admin. Display each gym's own approved profile, location, hours, photos, amenities, and active packages/prices. Layout and gym facts are fixed template/data; only the shared branding fields are editable. Admins can preview selected gym data and current shared branding in the admin website settings screen before publishing each gym. After publication, the admin screen shows a per-gym list with each gym's corresponding public link; admins can publish or unpublish gyms from that list. A public page includes a booking CTA for that gym. Logged-in members go to `/app/gyms/:gymId/book`; guests are sent through sign-in or member registration and then returned to that exact booking route.
- **Backend behavior and source of truth:** Public page reads are anonymous and return data only for gyms that are approved, active, and published. Pending, rejected, inactive, and unpublished gyms return the existing not-found response without leaking their details. The existing authenticated gym list/detail APIs keep their current contracts. Only active packages are included in public page data.
- **Data model changes:** Add optional shared website fields to `GymAdmin` (`websiteLogoUrl`, `websitePrimaryColor`, `websiteHeadline`, `websiteIntro`, `websiteContactEmail`, `websiteContactPhone`). Add `Gym.websitePublished Boolean @default(false)`. Do not add per-gym branding or a custom domain/slug; the stable numeric gym ID is the route key. Existing gyms remain unpublished until their owner explicitly publishes them. There is no automatic publication on approval or reactivation.
- **API contract:** `GET /api/gyms/public/:gymId/website` is anonymous and returns `{ success: true, gym: { id, name, address, latitude, longitude, openingTime, closingTime, photos, amenities, packages: [{ id, name, type, price, durationDays, benefits }] }, website: { logoUrl, headline, primaryColor, intro, contactEmail, contactPhone } }`. Only an eligible published gym can be returned; otherwise respond 404 using the backend V2 error envelope `{ data: null, error: { code: "NOT_FOUND", message: "Gym not found" } }`. `GET /api/admin/website` requires `GYM_ADMIN` and returns `{ success: true, website: { logoUrl, headline, primaryColor, intro, contactEmail, contactPhone }, gyms: [{ id, name, address, latitude, longitude, openingTime, closingTime, photos, amenities, approvalStatus, isActive, websitePublished }] }` for the caller's gyms. `PATCH /api/admin/website` requires `GYM_ADMIN`, accepts only supplied fields from `{ logoUrl: string|null, headline: string|null (1–120 chars if present), primaryColor: "#RRGGBB", intro: string|null, contactEmail: string|null, contactPhone: string|null }`, validates and persists the shared profile, and returns `{ success: true, website }`. `PATCH /api/admin/website/gyms/:gymId` requires `GYM_ADMIN`, accepts `{ websitePublished: boolean }`, verifies ownership, returns `{ success: true, gym }`, and responds 409 if publishing is requested before approval or while inactive. Publishing also requires a non-empty shared headline. The authenticated admin may unpublish regardless of approval/activity. Validation failures use the route's existing `{ success: false, message, errors? }` envelope; service, missing-record, and authorization errors use the backend V2 `{ data: null, error }` envelope.
- **Payments/media/privacy implications:** Logo is a URL, not an upload feature. Public content includes only the listed gym profile and active package fields; no capacity, booking counts, owner identity, members, staff, providers, or private admin data. Existing package prices remain ETB. No booking/payment contract changes.
- **Acceptance criteria:** Public visitors can open an eligible gym page and see only the specified gym/brand/package information; pending/rejected/inactive/unpublished gym pages reveal no data; admins can edit the shared headline and other brand fields and see them applied to all their gyms; a headline is required before publishing; admins can preview unpublished pages; after publishing the settings view lists every owned gym and its corresponding link; unauthorized admins cannot change another admin's profile or gym publication; active packages and ETB prices appear; booking CTA retains the chosen gym through guest login and registration; after approval/reactivation, a previously published page becomes public only if still published.
- **Migration and compatibility plan:** Add nullable website-profile columns to `GymAdmin` and `websitePublished` defaulting false to `Gym`; no backfill or destructive migration. Existing authenticated endpoints and member booking APIs remain unchanged. Web-only public route plus backend API; mobile has no website editor or public page integration in this increment.
- **Open decisions / decision owner / due date:** None. Owner confirmed shared admin branding, draft preview, approval/activity/publication gates, selected-gym booking return, and public active package/pricing fields on 2026-11-27.
- **Verification:** Web production build passed; backend website modules loaded; the admin website service read nullable profile fields and eight gyms from local `gym_local_fresh`; a published gym's public endpoint returned HTTP 200. The null-headline editor crash was fixed and the web build passed afterward. The user also reviewed the rendered public gym page. Full browser interaction coverage and production deployment/smoke remain pending. The headline repair migration is applied to local `gym_local_fresh`; production deployment remains pending.
- **Implementation references:** `../gym-backend/backend/services/website.service.js`, `../gym-backend/backend/controllers/website.controller.js`, `../gym-backend/backend/prisma/migrations/20261127150000_gym_website_publication/migration.sql`, `../gym-backend/backend/prisma/migrations/20261128080000_gym_website_headline_repair/migration.sql`, `../gym-website/website/src/pages/public/GymWebsite.jsx`, `../gym-website/website/src/pages/admin/Website.jsx`, and `../gym-website/website/src/pages/public/GymWebsiteTemplate.jsx`.

Copy this section for each feature before implementation. Keep the record in this document or link to a versioned design document from it.

### Feature: `<name>`

- **Status:** Proposed / Specifying / Contract agreed / In progress / Shipped
- **User problem and outcome:**
- **Roles and permissions:**
- **Mobile behavior:**
- **Web behavior:**
- **Backend behavior and source of truth:**
- **Data model changes:**
- **API contract:** method, path, request, response, errors, auth/role checks
- **Payments/media/privacy implications:**
- **Acceptance criteria:**
- **Migration and compatibility plan:**
- **Open decisions / decision owner / due date:**
- **Implementation references:** backend PR, web PR, mobile PR, release:

### Feature: Checkout consistency, duplicate reservations, and refund display

- **Status:** Implemented locally across mobile, web, and backend; Render deployment verification pending
- **User problem and outcome:** Prevent duplicate overlapping reservations by one member, require the checkout amount to match the quote the member reviewed, allow recovery when Chapa initialization or payment fails, release a booking only through the backend, and show refund review without losing the amount actually charged.
- **Roles and permissions:** Members may quote/create/cancel only their own bookings. Existing backend role checks and gym capacity rules remain authoritative.
- **Mobile behavior:** Quote before checkout; send the quoted total with create; if the backend returns `QUOTE_CHANGED`, refresh and require a new explicit confirm. Persist recoverable booking/payment identifiers. Retry failed payment against that booking from booking details. Scope persisted pending add-ons to their gym. Set the mobile return target explicitly for Chapa and preserve a web return target for web-initiated payments. Display manual refund review separately from payment status and show the recorded paid amount while surfacing amount discrepancies.
- **Web behavior:** Follow the same quote/expected-total contract. Use the combined checkout response's Chapa URL; do not initialize a second payment after checkout. Reuse saved booking IDs for payment retries.
- **Backend behavior and source of truth:** Reject a second pending, payment-failed, confirmed, or checked-in booking by the same member at the same gym when its time interval overlaps. Pending and payment-failed bookings hold gym capacity until backend expiry; payment retry must not revive a booking after its hold expires. Other time slots remain allowed subject to capacity and package membership/visit rules. Membership coverage is limited to single-person bookings and requires a valid source booking plus a successful payment or genuinely zero-value source order; a source order flagged for manual refund review is ineligible. A covered booking must never create or activate another member package. Expired payment holds remain verifiable with Chapa and are not marked failed based only on local expiry. A late successful payment may confirm only a future booking that still passes capacity/provider checks; otherwise retain the payment and flag the order for manual refund review. Quote remains advisory for capacity, but create revalidates all rules and rejects a stale quoted total before creating an order or booking. A committed booking whose Chapa initialization fails is returned with enough identifiers to retry payment. Cancelling an unpaid booking expires its pending gym, provider-package, and consultation entitlements; it does not consume provider sessions. A consultant selected for an in-flight paid checkout remains eligible for that purchase if later deactivated. Cancellation persists through the member cancellation endpoint. Refund review remains a separate order flag; it must not alter order items, order total, or the original payment amount.
- **Data model changes:** None planned.
- **API contract:** `POST /api/checkout/quote` remains the quote endpoint. `POST /api/checkout` requires `expectedTotal` (ETB decimal number) from the displayed quote. A stale amount returns HTTP 409 with code `QUOTE_CHANGED` and creates no order/booking. A same-member overlapping reservation returns HTTP 409 with code `DUPLICATE_BOOKING`. Mobile may send `returnToApp: true` on checkout and payment initialization; the backend then uses the registered `gym-mobile://booking/confirmation` return target and adds the transaction reference. Omitted/false `returnToApp` preserves the configured web return URL. If Chapa initialization fails after booking/order commit, return the created booking/order identifiers and amount with `requiresPayment: true`, `paymentInitializationPending: true`, and no checkout URL/tx reference; member retries through existing `POST /api/payments/initialize` for that booking. Payment verification returns the locally recorded amount and persisted refund-review flag, including when payment is already successful. `GET /api/bookings` and `GET /api/bookings/:id` include the associated order total, refund-review fields, and order items needed for amount reconciliation. Member cancellation remains `POST /api/bookings/:id/cancel` and includes future `payment_failed` bookings. Existing status/data envelopes remain otherwise compatible.
- **Payments/refunds implications:** A successful payment pending manual refund remains recorded at its original amount and status until an administrator records the manual refund, but its purchased membership cannot cover new bookings while the order is under review. Client amount reconciliation uses actual paid amount and order line items, flags disagreement, and never relabels refund review as a completed refund.
- **Acceptance criteria:** Same-member overlap is rejected atomically even when gym capacity remains; separate non-overlapping bookings are allowed; payment-failed retry holds capacity until expiry and cannot overbook; group bookings cannot use a single member package to cover multiple people; a covered visit or paid add-on cannot mint another member package; mobile handles `QUOTE_CHANGED` by refreshing the quote; refund review takes precedence over expired booking presentation when payment succeeded; pending add-ons from one gym are cleared before another gym's checkout; pending/payment-failed booking details provide Pay Now; mobile-initiated Chapa checkout returns to the app with its transaction reference; locally expired payments are checked with Chapa before being called failed; successful payments for elapsed slots enter manual refund review without reviving the booking; failed initialization and failed payment can be retried without duplicating the booking; unpaid cancellation expires pending entitlements without consuming provider sessions; consultant deactivation after checkout cannot abort payment confirmation; cancel removes the server-side hold; zero-value membership-covered orders remain zero and do not create payment records; refund review shows its own status and the actual paid amount; API and UI responses expose amount discrepancies.
- **Migration and compatibility plan:** Update mobile and web checkout callers together with backend. No database migration. Keep old order/payment history readable; flag inconsistent historical values rather than rewriting financial records.
- **Open decisions / decision owner / due date:** None for this implementation slice; behavior follows the current gym-slot booking model and keeps refund adjudication with gym admins.
- **Implementation references:** `../gym-backend/backend/services/checkout.service.js`, `../gym-backend/backend/services/payment.service.js`, `../gym-backend/backend/services/booking.service.js`, `../gym-backend/backend/controllers/payment.controller.js`, `../gym-website/website/src/api/checkout.api.js`, `../gym-website/website/src/pages/member/BookingFlow.jsx`, `../gym-website/website/src/pages/member/Bookings.jsx`, `../gym-website/website/src/utils/errors.js`, `application/src/types/booking.types.ts`, `application/src/services/booking.service.ts`, `application/src/store/booking.store.ts`, `application/src/utils/resolvePaymentStatus.ts`, `application/app/(app)/booking/new.tsx`, `application/app/(app)/booking/payment.tsx`, `application/app/(app)/booking/details/[id].tsx`, and `application/app/(app)/booking/confirmation.tsx`.

## Change coordination checklist

For any cross-project change:

1. Agree on behavior, roles, edge cases, and acceptance criteria.
2. Agree on database and API changes, including authorization, response envelopes, errors, and compatibility/migration needs.
3. Update this document and API client types/adapters for each affected client.
4. Implement backend rules first or in a coordinated sequence; clients must not simulate a backend decision.
5. Check mobile and web behavior against the same contract, including loading, empty, error, and unauthorized states.
6. Record shipped references and update status here.

## Source notes and confidence

This baseline was read from the local project source on 2026-10-26. It has not been validated against production or a running API in this review. The web README reports that its source was statically checked but no live API call was made when authored. Endpoint availability and response details should therefore be confirmed with the backend owner before a feature contract is finalized. The shared source of truth for any disputed behavior is the agreed API/data contract plus the current backend implementation, not an older guide or inferred UI behavior.

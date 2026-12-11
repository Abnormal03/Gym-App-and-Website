# Gym Platform — Shared Project Source of Truth

**Purpose:** Coordinate mobile app, backend, and web work from the same description of the current system and the agreed future scope.

**Last reviewed:** 2026-11-15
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
| Member mobile application | `Gym-App-and-Website/application` (this repo, branch `app/v2features`) | Expo / React Native member app |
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
- Independent trainer application status is available to pending or approved trainers through `GET /api/me/registration`, returning `{ success: true, registration: { id, name, status, submittedAt, decisionReason } }`.
- The current nutrition consultation plan is a single effective price/chat-period override, not a set of selectable offerings. `GET /api/me/consultation-plan` returns `consultationPrice` and `chatDays` (plus custom/default metadata); `PUT` accepts either field, and `null` resets it to the platform default. Multiple consultant offerings require a separate product and API/data-model decision.
- Members can select a provider as part of a gym checkout/session flow.
- Provider earnings and payout endpoints/UI exist. Gym admins have payout management in the web UI.
- The reviewed model/routes do **not** establish the requested distinction among private-hired, gym-assigned, and independently registered trainers as full business relationships. Nor do they settle who collects/owes each payment in all three cases.

## Cross-client API conventions

- Base URL is environment-configured. Mobile uses `EXPO_PUBLIC_API_URL` and appends `/api` if needed. Web uses `VITE_API_URL` as the backend host root and includes `/api/...` in its API modules.
- Authenticated requests send `Authorization: Bearer <token>`.
- Backend role and resource ownership checks decide access; frontend guards exist to improve navigation only.
- Preserve each endpoint's actual request/response envelope. The mobile Axios response interceptor returns `response.data`; the web API client also normalizes envelopes. Avoid silently changing response shapes used by either client.
- Keep monetary values in ETB unless a feature decision explicitly adds currencies. Booking times are presented in Addis Ababa time in the web app; clients should send explicit offsets/instants and backend remains responsible for canonical time handling.
- Some web API modules deliberately call `/api/v1/...` paths marked as not verified/available in their own comments. The inspected backend mounts many current routes at `/api/...` without `/v1`. Treat these endpoints as a known contract mismatch and verify before depending on them.

## Planned features (requested; not yet specified or implemented as a complete set)

No ordering or release commitment has been agreed. Work will be taken one item at a time.

1. **Content sharing for users** — audience, content types, privacy, moderation, reporting, and ownership are undecided.
2. **Self-registration for gyms** — registration fields, verification/approval, duplicate handling, and when a gym becomes publicly bookable are undecided.
3. **Customizable individual gym websites** — customization scope, URL/domain model, templates, publication controls, and gym data visibility are undecided.
4. **Trainer payment options** — direct payment from member to trainer and indirect payment through a gym are requested. Collection, settlement, fees, refunds, receipts, and payout responsibilities need decisions.
5. **Trainer video sharing with clients** — upload/hosting, access control, retention, size/format limits, and moderation need decisions.
6. **Admin profile update** — existing admin profile read and profile UI are present; confirm which fields may be edited and whether this feature means extending the current flow.
7. **Super admin supervision and approval** — new platform-level role and scope requested. Approval targets, separation from gym-admin authority, audit trail, and recovery/security requirements are undecided.
8. **Trainer relationship types** — support and distinguish:
   - **Private Trainer:** trainer independently selected and hired by a member.
   - **Gym-Assigned Trainer:** trainer assigned to a member by the gym.
   - **Independent Trainer:** trainer registers on the platform independently rather than through a gym.

These are separate dimensions: “private” and “gym-assigned” describe how a trainer/member relationship starts; “independent” describes trainer onboarding/affiliation. One trainer may be independent and privately hired. The team must decide whether an independently registered trainer can also be assigned by a gym, and whether a private hire can involve a gym-affiliated trainer, before finalizing the data model.

## Feature contract and decision record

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

## Change coordination checklist

### Checkout consistency, duplicate reservations, and refund display

- **Status:** Implemented locally across mobile, web, and backend; Render deployment verification pending
- **Web contract:** Send `expectedTotal` from the current quote to checkout and pass the quote's consultation assignment token. Use the combined checkout response URL without initializing twice; if initialization is pending, retry against the returned booking ID. Refresh and require another user confirmation when checkout returns `QUOTE_CHANGED`. Use the saved booking ID for payment retry, permit cancellation and retry for future `payment_failed` bookings, show manual refund review separately from payment status, display the recorded paid amount, and flag disagreement with order totals/items.
- **Backend contract:** Reject overlapping active bookings by one member at a gym. Require `expectedTotal` on `POST /api/checkout`; return HTTP 409 with `QUOTE_CHANGED` for a stale amount or `DUPLICATE_BOOKING` for an overlapping booking. Preserve the configured HTTPS payment return for web. If Chapa initialization fails after persistence, return the saved booking/order IDs for retry. Include associated order totals, refund-review fields, and order items on booking list/detail responses. No migration; financial history is never rewritten.
- **Acceptance:** Match mobile/backend quote, retry, cancellation, and refund display behavior; never create a second booking for payment retry; show a useful mismatch warning without changing the recorded payment.

For any cross-project change:

1. Agree on behavior, roles, edge cases, and acceptance criteria.
2. Agree on database and API changes, including authorization, response envelopes, errors, and compatibility/migration needs.
3. Update this document and API client types/adapters for each affected client.
4. Implement backend rules first or in a coordinated sequence; clients must not simulate a backend decision.
5. Check mobile and web behavior against the same contract, including loading, empty, error, and unauthorized states.
6. Record shipped references and update status here.

## Source notes and confidence

This baseline was read from the local project source on 2026-10-26. It has not been validated against production or a running API in this review. The web README reports that its source was statically checked but no live API call was made when authored. Endpoint availability and response details should therefore be confirmed with the backend owner before a feature contract is finalized. The shared source of truth for any disputed behavior is the agreed API/data contract plus the current backend implementation, not an older guide or inferred UI behavior.

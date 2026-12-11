# Member app web deployment

The member browser app is the existing Expo Router application using React Native Web. Create a separate Vercel project with this directory (`application/`) as its root. The existing admin/member portal and Render API remain separate deployments.

## Vercel project settings

- Build command: `npx expo export --platform web`
- Output directory: `dist`
- Install command: `npm ci`
- Add environment variables for Preview and Production:
  - `EXPO_PUBLIC_WEB_SESSION=cookie`
  - `EXPO_PUBLIC_API_URL=/api`
  - `GYM_API_ORIGIN=https://gym-app-and-website.onrender.com` (server-side only; do not use an `EXPO_PUBLIC_` prefix)
- Set `MEMBER_WEB_URL` in the Render backend environment to the member app's HTTPS origin. Web checkout sends a boolean return preference; the backend selects only this configured URL and redirects to `/booking/confirmation` after Chapa status verification.

`vercel.json` configures the Expo static SPA export, route fallback, and same-origin API function. Keep direct browser API traffic on `/api`; the function forwards it to Render. It sets an HttpOnly, Secure, SameSite=Lax session cookie after member login or registration, forwards that cookie as the existing Bearer credential to the backend, removes the token from the browser response, and clears the cookie on logout or an unauthorized response. Mutating requests must have a matching HTTPS Origin. Native builds continue using SecureStore and Bearer auth directly.

## Local development

For regular Expo browser development, leave `EXPO_PUBLIC_WEB_SESSION` unset (or empty) and point `EXPO_PUBLIC_API_URL` directly at the running backend. The browser then uses a short-lived in-memory Bearer token, with credentialed cookies turned off; this is needed because the local backend's default CORS response uses `Access-Control-Allow-Origin: *`, which browsers reject for credentialed requests.

1. Start the backend from `gym-backend/backend` with `npm run dev` and make sure its local database is available.
2. In `application/.env`, set `EXPO_PUBLIC_API_URL=http://localhost:5000` and leave `EXPO_PUBLIC_WEB_SESSION=` empty.
3. Start the app from `application/` with `npm run web` and open the local Expo URL, usually `http://localhost:8081`.
4. Sign in with a member account that exists in the database used by that backend. Admin and provider accounts use their separate portals.

This local mode is for UI and API development. Its browser session is memory-only and ends on refresh. On a physical phone, use your computer's LAN IP for both Expo and the backend URL, for example `EXPO_PUBLIC_API_URL=http://192.168.1.10:5000`, run Expo with LAN access (`npm run web -- --host lan`), and keep the phone and computer on the same network. Do not use `localhost` as the backend host on the phone because it points to the phone itself.

The production cookie bridge is enabled only in the deployed Vercel configuration (`EXPO_PUBLIC_WEB_SESSION=cookie`, `EXPO_PUBLIC_API_URL=/api`, and server-side `GYM_API_ORIGIN`). Verify that HttpOnly cookie behavior and payment return on a Vercel preview before production release.

The browser API bridge uses the existing `/api/auth/login`, `/api/auth/register`, and member API routes. No backend schema change is required. The existing checkout/payment initialization APIs accept a `returnToMemberWeb` flag and redirect only to the configured `MEMBER_WEB_URL`; no client-provided redirect URL is accepted. The browser session cookie expires with the existing seven-day member JWT. Logging out clears the browser cookie; as with the current JWT design, the backend does not have token revocation.

## Portal member links

In the existing portal Vercel project, set `VITE_MEMBER_APP_URL` to the deployed member app origin, for example `https://members.example.com`. This switches the portal's member sign-in and registration links to the app's `/login` and `/signup` routes. The portal maps its existing gym detail return path to the member app's `/gym/:id`; unrecognized portal-only paths return to the app home. If the variable is unset, the portal retains its existing registration route until the member app is deployed and configured.

## Browser behavior

- Expo web output is `single` so dynamic member routes are resolved by Expo Router at runtime; Vercel serves `index.html` for route refreshes.
- Browser auth is restored through `/api/users/me`; no auth token or persisted member profile is written to `localStorage`.
- Chat uses the authenticated chat REST endpoints with five-second polling in the browser. Native apps keep their existing Socket.IO realtime connection.
- Provider and chat YouTube playback uses an HTML iframe on web and the existing WebView on native.
- Push notifications remain native-only. Browser location permission denial continues to use the existing nearby-search fallback; image selection uses the browser picker and the existing Cloudinary upload flow.
- Chapa continues to return over HTTPS to the backend verification flow. Browser checkout does not use the `gym-mobile://` deep link.

## Release order

1. Deploy the member app to Vercel with the three app environment variables above.
2. Confirm browser signup/login, cookie persistence, logout, route refresh, member API calls, and payment return on its Vercel preview.
3. Set `VITE_MEMBER_APP_URL` in the portal Vercel project to the chosen member app origin and redeploy the portal.
4. Set `MEMBER_WEB_URL` on Render to the selected member app origin, then run the browser acceptance list in the Notion feature task and configure the production custom domain.

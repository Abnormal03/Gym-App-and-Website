#  Gym Management System
# Gym Platform Demonstration

## Environments

- **Live frontend:** [https://gym-app-and-website-website.vercel.app/](https://gym-app-and-website-website.vercel.app/)
- **Live backend health check:** [https://gym-app-and-website.onrender.com/](https://gym-app-and-website.onrender.com/)
- **Live API base:** `https://gym-app-and-website.onrender.com/api`
- **Member mobile app:** locally installed/run from the Expo application; there is no public mobile app URL in this demo guide.

The backend root URL is a health check and should return JSON indicating that the server is running. The Vercel site is the browser-based experience for members, gym admins, providers, staff, and super admins, according to the account role.

## Suggested demonstration flow

1. Open the live frontend and browse the available gyms.
2. Sign in using the prepared demo account for the role being demonstrated. No passwords or private account details are stored in this guide.
3. For a member walkthrough, open a gym, review its packages, start a booking, and show the checkout and payment-status flow. Use the approved demo payment setup only.
4. For an admin walkthrough, sign in with the prepared gym-admin account and show gym operations and the ledger/payout views. Use a super-admin account separately for platform review and moderation screens.
5. To demonstrate the member mobile app against the live backend, set `EXPO_PUBLIC_API_URL=https://gym-app-and-website.onrender.com` in the local Expo environment, then restart/rebuild the local app as required by that environment. The app appends `/api` automatically. Leave the app's local API configuration in place when demonstrating against a local backend instead.

## Deployment status to communicate

The website and backend links above are the supplied live demo URLs. The member application is currently demonstrated from a local Expo installation. Making that application browser-compatible and publishing it as a web deployment is a separate proposed task tracked in Notion; it has not been implemented or deployed as part of this demonstration guide.

Use demo accounts prepared for the demonstration. Do not include credentials, payment secrets, or personal data in a shared presentation.

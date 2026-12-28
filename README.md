# Veloura — Restaurant Reservation & Floor Builder

**Release candidate 3.1 — production verification still required.** A premium Next.js 15 / React 19 / TypeScript / Tailwind restaurant storefront and admin. Source is provided for buyers to customize and deploy. **Do not use live payment keys until completing the sandbox tests.**

## Included

- Customer home, menu, gallery, story, reservations and Manage Booking.
- Responsive customer floor plan, Admin Spaces with editable dimensions, table placement, capacity, fees and collision detection.
- Admin first-run setup key, password hashing, login and protected Admin APIs.
- Restaurant settings for opening hours, special closures, cancellation cutoff, payment and preorder policies.
- Reservations with server validation, overlap prevention, 10-minute online-payment holds and expiration, secure cancellation links, status history.
- Email OTP recovery using Resend (six-digit, 10-minute expiry, five attempts, server-side hash).
- Optional food preorders (dish/quantity/pricing validated server-side, Admin preorder status management).
- Optional Razorpay online checkout (server-created order, server-verified capture, signed webhook, refund-pending tracking).
- Admin device-image upload using Cloudinary; no uploads saved to the ephemeral application filesystem.
- MongoDB persistence with atomic optimistic concurrency. JSON is **development-only**.

## Installation (Node.js 20+)

1. Unzip into a new folder.
2. Run `npm install` to install dependencies (internet required). This release candidate does not include a generated lockfile because the packaging environment could not access npm to resolve the new MongoDB driver dependency.
3. Copy `.env.example` to `.env.local`. Fill in `DATABASE_URL`, `DATABASE_NAME`, `ADMIN_SESSION_SECRET`, `ADMIN_SETUP_KEY` with your own values. Generate different random secrets with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
4. Run `npm run typecheck`, `npm run test:smoke`, `npm run test:payment-smoke`, `npm run build`, then `npm run dev` (or `npm run start` after build).
5. Visit `/admin/setup`, enter the setup key and create the Admin. Then sign in at `/admin/login`.
6. In `/admin/settings`, set restaurant identity, timezone, opening hours and booking rules.
7. Add your Resend, Cloudinary and Razorpay credentials only when using those integrations. Never put credentials in client code.

**Hosted deployments require MongoDB.** If `DATABASE_URL` is missing in production, the server fails closed rather than writing to ephemeral JSON. For a live restaurant, set the site URL, verify domain and HTTPS, test customer/admin paths and payment webhooks before accepting real reservations.

## Payment setup

Use a **Razorpay test merchant account** first. Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in the host's environment. Configure webhook URL `https://YOUR-DOMAIN/api/payments/webhook` and subscribe to `payment.captured` and `refund.processed`. Enable online reservation fee and/or food payment in Admin Settings. Fees are per table; food is calculated separately. Checkout is only attempted when the server computes a nonzero online charge. Payment is never considered paid based solely on a browser callback.

**Important:** Razorpay settlement/refund states must be reconciled against your merchant dashboard. A `RefundPending` status means a refund has been requested or needs reconciliation, **not** that the customer has received the money. The admin should manually reconcile unresolved refunds and captured payments arriving after a hold expires. This code has not been verified against a real Razorpay sandbox in this packaging environment.

## Email setup

Verify your sending domain in Resend. Add `RESEND_API_KEY` and `RESERVATION_FROM_EMAIL`. The reservation confirmation screen displays a secure Manage Booking link. Resend sends booking/status notifications; when a customer loses the secure link, reference + email + six-digit OTP can restore access. The email provider must be configured for OTP to work. Do not use an unverified `from` domain.

## Image upload setup

Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Admin Menu > Add/Edit Dish > choose image. JPG/PNG/WebP/AVIF under 5MB. Images are stored in your Cloudinary account. For production, configure image quotas, permitted domains, and storage cleanup for replaced/deleted images.

## Public marketplace demo

Use **a separate demo MongoDB database**, not the buyer's real database. Set `DEMO_MODE=true`, `DATABASE_NAME=veloura_demo`, and Razorpay `rzp_test_` keys. Demo emails are suppressed unless `DEMO_EMAIL_ALLOWED=true`. Use a dedicated demo Admin account, never real credentials. Run `npm run demo:reset` from your trusted server/scheduler to restore demo menu/Spaces/tables/reservations; the script refuses to run without `DEMO_MODE=true` and a demo-named database. The reset preserves the demo Admin account. Protect scheduler credentials and do not publish them.

## Notes and limitations

- The MongoDB repository stores restaurant state in one atomic document to avoid double-booking across instances. This has MongoDB's **16MB document limit** and is suitable for small demo/single-restaurant datasets, not indefinite high-volume reservation history. Production buyers expecting large historical volume should move to per-collection storage and archival.
- External gateway, email, Cloudinary and hosted MongoDB integrations need actual account credentials and **must be tested end-to-end by the buyer**. They were not verified against live providers here.
- Do not use the demo seed data as real restaurant information; replace demo menu, photos, restaurant details, opening hours, tables, cancellation/refund terms, legal/privacy policies.
- Image URLs reference third-party demo photography. Review `THIRD_PARTY_ASSETS.md` before selling/deploying.
- For deployment, keep environment variables server-side, enable HTTPS, set proper merchant webhook endpoint and verify your provider domain. For support, keep `RELEASE_STATUS.md` and the QA checklist.

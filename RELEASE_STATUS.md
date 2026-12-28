# Veloura 3.1 — verification status (10 October 2026)

This is an **implementation/release candidate**, not a certified defect-free marketplace product. The user requested a full sellable ZIP; do not falsely represent untested integrations as verified.

## Implemented
- MongoDB adapter (atomic versioned single-document updates); local JSON only in development.
- Admin MongoDB first-run account storage, password hashing and signed sessions.
- Resend OTP request/verify for Manage Booking recovery, secure token rotation.
- Menu device-image upload to Cloudinary and image preview/remove UI.
- Food preorder selection, server-side dish validation/pricing, Admin preorder status.
- Razorpay REST order creation, Checkout UI, signature + provider capture verification, webhook handling, 10-minute table holds, expiry and refund-pending logic.
- Settings controls for payment/preorder, demo reset script, demo email/payment safeguards.
- Restaurant timezone conversion, input checks, Admin mutation origin checks and MongoDB rate limiting.

## Verified here
- TypeScript typecheck: PASS (offline dependencies from older archive; MongoDB driver unavailable for install).
- Offline service smoke test: PASS (booking, preorder pricing, duplicate/conflict prevention, secure lookup, OTP, cancellation, hold expiry, overnight hours).
- Mocked Razorpay contract test: PASS (order amount, signature, capture, idempotency, refund webhook, late-capture refund). **Not a live provider test.**
- Production build: NOT VERIFIED. Next.js attempted to fetch Linux SWC from npm and failed `EAI_AGAIN` due network DNS restrictions.

## Blocking before selling as production-ready
- Run `npm install` with internet to install the new MongoDB dependency and create a correct lockfile; then `npm run build` on supported OS.
- Verify fresh deployment with MongoDB Atlas, Resend sender, Cloudinary upload, Razorpay test checkout/webhook/refund (including race/retry and expired-payment cases).
- Run browser end-to-end QA for customer/admin/mobile/touch, floor builder, booking, preorder, email OTP, payments, refunds and demo reset.
- Perform professional security review, load testing and privacy/terms/licensing review. The single-document MongoDB repository needs archival/migration for large volumes.
- Reconcile refunds manually when gateway calls fail; a `RefundPending` label is not proof of refund.

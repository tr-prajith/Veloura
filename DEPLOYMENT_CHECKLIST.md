# Deployment checklist

1. Install Node.js 20+ and run `npm install` with registry access.
2. Add real MongoDB Atlas `DATABASE_URL` and `DATABASE_NAME` to your host environment.
3. Generate two unique secrets (`ADMIN_SETUP_KEY`, `ADMIN_SESSION_SECRET`). Never reuse example values.
4. Configure a verified Resend sending domain for OTP and status emails.
5. Configure Cloudinary for device-image uploads.
6. Configure Razorpay **test** keys and webhook secret; test orders, captured payment, abandoned holds, late capture and refunds. Use live keys only after verification.
7. Run `npm run typecheck`, `npm run test:smoke`, `npm run test:payment-smoke`, `npm run build`.
8. Deploy customer pages, Admin and API routes together to a compatible Next.js Node runtime with HTTPS.
9. Set up first Admin with `/admin/setup` and the private setup key; verify second setup is rejected.
10. Configure actual restaurant name/address, hours, cancellation policy, menu and floor plan.
11. Test guest booking, preorder, payment, Admin confirmation, Manage Booking, OTP recovery and cancellation/refund status.
12. Use a separate demo database and Razorpay test credentials for marketplace demos; schedule `npm run demo:reset` only in demo environment.
13. Replace privacy/terms placeholder text and third-party demo photos; review legal/asset licensing.
14. Confirm no credentials, personal data, `.env.local`, `.next` or `node_modules` are in the distributed ZIP.

**Known limitation:** single-document MongoDB repository is bounded by MongoDB's 16MB document limit and needs archival or per-collection migration for high-volume operations.

# Security notes

- Admin password uses salted scrypt; signed HttpOnly SameSite cookies expire after 8 hours. Use HTTPS and private session/setup secrets.
- Admin mutation APIs require Admin session and reject cross-origin browser mutations.
- Rate limits are MongoDB-backed on hosted deployments, and local-memory in development.
- Manage Booking tokens are random, stored as hashes. Email OTP recovery rotates the token, expires after 10 minutes and limits attempts.
- Booking payment totals are calculated server-side from current table/menu/settings; Razorpay signatures and provider-captured status are checked server-side. Do not trust client success callbacks.
- Late payment capture is marked RefundPending; failed refund provider calls need manual reconciliation. RefundPending is not Refunded.
- Menu image upload is restricted to Admin, size/type checked and sent to Cloudinary. For a large deployment, add malware scanning, image retention/cleanup, upload quotas and a content-security policy suited to your assets.
- Demo mode must use isolated database and Razorpay test keys. Never publish Admin setup/session secrets.
- This is not a substitute for a professional penetration test, PCI/legal compliance review or live integration testing.

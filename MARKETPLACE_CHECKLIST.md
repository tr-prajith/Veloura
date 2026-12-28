# Marketplace pre-submission gates

**Do not submit as a production-ready paid template until every required gate is checked.**

- [ ] Fresh unzip, `npm install`, TypeScript check, smoke tests and production build pass.
- [ ] MongoDB Atlas persistence, Admin first-run setup/login/logout and Admin API protection tested on host.
- [ ] Admin settings, menu CRUD, Cloudinary image upload/replace, Space create/edit, floor drag/overlap and mobile touch tested.
- [ ] Booking interval, timezone, closed days, notice, capacity, overlap and cancellation policy tested.
- [ ] Preorder totals and Admin status flow tested for at-restaurant and online food payment.
- [ ] Razorpay test payment captured, signature verified, webhook replay, abandoned/expired checkout, late capture and refund-pending reconciliation tested.
- [ ] Resend booking email, OTP recovery, failed OTP/rate limits, cancellation and status emails tested.
- [ ] Demo uses isolated database, test gateway, no real Admin secrets, and scheduled reset.
- [ ] Responsive UI tested on desktop and small phones, keyboard/focus, loading/error states and network failures.
- [ ] Privacy/terms/cancellation policy, asset license rights, SEO metadata, performance and accessibility reviewed.
- [ ] ZIP excludes `.env.local`, `node_modules`, `.next`, Admin credentials, personal data, build logs and private secrets.
- [ ] Listing accurately describes untested or unavailable integrations. No 'zero bugs' claim.

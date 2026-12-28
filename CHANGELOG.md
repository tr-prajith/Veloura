# Changelog

## 2.9.0 — Marketplace final candidate

- Redesigned protected Admin Setup and Login screens with a consistent premium Veloura theme and cleaner viewport behavior.
- Added secure customer Manage Booking page.
- Added status lookup using booking reference + email without exposing guest PII.
- Added high-entropy manage tokens for secure customer cancellation.
- Added Admin-controlled customer cancellation toggle and cutoff.
- Added optional reservation status emails through Resend REST API.
- Expanded Edit Space to name, dimensions, unit and active state with explicit Cancel / Save changes actions.
- Added explicit Cancel / Create Space actions for new Spaces.
- Added dimension-aware table collision/service-clearance logic shared by client and server.
- Rejects unsafe Space downsizing that would push or overlap existing tables.
- Added direct Edit/Delete actions for unplaced tables.
- Added drag movement threshold, pointer-cancel handling and visual rollback on failed moves.
- Preserved active customer navigation states and added Manage Booking navigation.
- Kept Gallery visual design unchanged.
- Removed stale demo reservations and special-date data from the distribution seed.

# ElderGuard

An in-home elder-care risk monitoring and coordination prototype. The source includes a web admin console, family and elder Android applications, backend APIs, and a fall-analysis service.

## Layout

- `apps/admin-web/`: web administration frontend.
- `apps/family-app-android/`: family Android app.
- `apps/elder-app-android/`: elder Android app.
- `services/backend/`: backend service.
- `fall/`: fall-analysis service and configuration examples.
- `packages/shared/`: shared types and constants.

Configure model providers, device platforms, and local database credentials before running. Real accounts, device identifiers, credential hashes, model weights, and collected data are excluded. Seeded demo logins are disabled unless `ADMIN_SEED_PASSWORD` and `FAMILY_SEED_PASSWORD` are set locally. Only source code and sanitized configuration examples are included.

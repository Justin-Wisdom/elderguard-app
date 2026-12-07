# Architecture Overview

## Monorepo layout
- `apps/admin-web`: React + TypeScript UI for operations
- `apps/family-app-android`: Native Android app integrating Ezviz Android SDK
- `services/backend`: Node.js TypeScript API server
- `packages/shared`: shared DTOs, enums, and event contracts

## Core backend modules
- `auth`: admin/family auth and token issuance
- `elders`: elder profile, baseline, and care relationships
- `devices`: A3 gateway, radar, sleep device, and camera registry
- `alerts`: alert aggregation, acknowledgement, and timeline
- `risk`: fall, psychology, scam scoring orchestration
- `integrations/ezviz`: AccessToken, device cloud component API, live streaming API, message subscription handling

## Key data flow
1. Ezviz devices push events to backend callback endpoints.
2. Backend normalizes events into internal contracts.
3. Risk engine computes scores and alert level.
4. Family app fetches summary and alert details.
5. Admin web manages devices, rules, and audit trails.

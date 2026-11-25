# RoadRescue mobile, web and hosting plan

Deliver a mobile app for travelers and providers, and a responsive web app for travelers and administrators. Both use the same accounts, vehicles, provider profiles and service requests. The first shared milestone is a traveler adding a vehicle on mobile and seeing it after signing in on the web. The full demonstration starts with provider approval in the browser and ends with a web traveler rating a job completed by a mobile provider.

## Who uses each app

| User | Mobile | Web |
|---|---|---|
| Traveler | Register, sign in, manage vehicles, request roadside help or towing, select a provider, track or cancel a job and rate completed work. | The same traveler journey, including resuming a job started on mobile. Provide a keyboard-accessible pickup form and a text alternative to the map. |
| Provider | Maintain capabilities and availability, receive and decide offers, navigate to the pickup, update progress, complete or escalate to towing. | Direct a signed-in provider to the mobile app. |
| Administrator | — | Sign in with a provisioned admin account, review pending providers and vehicle capabilities, approve or suspend them with a reason, and inspect authorized audit records. |

## Technology and data ownership

| Layer | Recommended implementation | Current state |
|---|---|---|
| Mobile frontend | React Native, Expo and TypeScript in `mobile/`. Use platform secure storage for the session and foreground location permission during an active job. Start device testing on Android. | Placeholders. The proposal specifies React Native. |
| Web frontend | React, TypeScript, Vite and React Router in a proposed `web/` directory. Use responsive forms for travelers and a review queue, provider detail and audit history for admins. Share API types generated from OpenAPI and stable vehicle/category codes across frontends. | New work. [Vite build guide](https://vite.dev/guide/) |
| Backend | Keep the Express gateway, Mongoose models and Socket.IO server. Both apps send mutations over HTTP, receive events and fetch current state after reconnect. One gateway owns assignment, expiry, ranking and permissions. | Implemented in part. Align the routes below and add admin endpoints. |
| ML service | Python, FastAPI and scikit-learn. The gateway calls the versioned model over a private network. Cars and motorcycles receive predictions. Tuk-tuks use manual service selection or towing. | Service and model exist. |
| Database | MongoDB for users, vehicles, provider profiles, requests, offers and ratings. Add minimal audit events for provider decisions and state changes. Index requests by participant and status, offers by provider/status/expiry, and ratings uniquely by request. | Six models exist. Add the audit collection and verify indexes in a clean database. |

The browser and phone connect only to the gateway. It writes MongoDB, calls FastAPI for predictions and sends authorized status events. Keep per-job live coordinates ephemeral. Persist the consent state and the minimum pickup data needed to serve the request. Scope discovery, tracking and audit access separately.

## Web backend and session requirements

- **Traveler continuity.** The same account must see the same owned vehicles and active request on both platforms. Recover the latest request and pending action by ID after refresh. Handle repeated submissions from two devices without creating a second assignment, tow child or rating.
- **Admin workflow.** Implement the contracted `GET /admin/providers`, `PUT /admin/providers/{providerId}/approval` and `GET /admin/audit-logs` under `/api/v1`. Persist the decision and audit event together. Verify that approval makes an otherwise eligible provider discoverable and suspension removes them from new searches and offers. [Admin contract](../openapi.yaml)
- **Sessions.** Keep mobile bearer tokens in secure storage. For the browser, plan a same-origin Secure, HttpOnly, SameSite session cookie, server-side expiry/revocation, CSRF protection for writes, and origin validation for Socket.IO. Extend the auth contract and gateway to support both clients. Limit public registration to traveler/provider and provision admins separately. Enforce authorization on every protected HTTP resource and socket subscription.
- **Maps and notifications.** For the first demo, propose Google Maps for pickup and location display with restricted platform keys and quotas. Keep the existing distance-based ETA visibly labeled as an estimate. Support manual pickup entry and text status if GPS, maps or routing are unavailable. Browser location requires permission and HTTPS in deployment. Deliver provider offers through Socket.IO while online, with refresh after reconnect. Add FCM for background alerts when device credentials are configured. [Maps cost controls](https://developers.google.com/maps/billing-and-pricing/manage-costs) · [Browser location](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition) · [FCM](https://firebase.google.com/docs/cloud-messaging)

## Hosting recommendation and budget

**Develop locally first.** Run the existing gateway, FastAPI service and MongoDB with Docker Compose, run Vite with a local API/socket proxy, and point an Android test build at the gateway's LAN address. Verify a clean build from tracked files and a database-backed request. This option adds no cloud hosting charge. [Local Compose configuration](../docker-compose.yml)

**For the hosted demonstration, use two Render services in Singapore and MongoDB Atlas.** Build the Vite bundle and serve it from the public Express service, sharing one HTTPS origin for the website, API and sockets. Keep FastAPI on a Render private service in the same region. Put Atlas in a nearby available region permitted for the study, allow the gateway's outbound addresses, and use a dedicated database user. Try Singapore first and measure latency from the actual Sri Lankan test devices. Distribute an Android preview APK with Expo EAS internal distribution. [Render regions](https://render.com/docs/regions) · [Private services](https://render.com/docs/private-services) · [WebSockets](https://render.com/docs/websocket) · [Expo internal builds](https://docs.expo.dev/build/internal-distribution/)

| Budget item | Prototype assumption in USD, checked 23 November 2026 |
|---|---|
| Public web/API and private ML compute | Two always-on 512 MB instances at $7 each give an estimated **$14/month** on a $0 Hobby workspace. Measure peak memory with the model loaded and latency under concurrent requests before choosing the ML instance size. Free web services sleep after 15 idle minutes, and private services require paid compute. [Render pricing](https://render.com/pricing) · [Free service limits](https://render.com/docs/free) |
| Hosted database | Atlas Free provides 512 MB at $0 for small test fixtures. Measure storage and choose a backup method with a tested restore before retaining important records. [Atlas pricing](https://www.mongodb.com/pricing) · [Backup options](https://www.mongodb.com/docs/atlas/backup-restore-cluster/) |
| Variable costs | Domain registration, map/routing usage, data transfer, extra build minutes, backup storage, taxes and any workspace upgrade are outside the $14 estimate. Use the assigned host URL for the first demo and check actual quotas and team seats before purchase. |

**Deployment checklist.** Use separate local and staging data, committed lockfiles, pinned model dependencies and a multi-stage web/API build. Bind Express to the assigned port, serve SPA deep links after API/socket routes, and set `MONGO_URI`, `JWT_SECRET` and the private `ML_SERVICE_URL` per environment. Keep signing keys, session secrets and database credentials on the server. Add readiness checks for MongoDB and model loading, minimal error/latency logs, and a documented restore and rollback drill. A process returning HTTP 200 while MongoDB is disconnected is insufficient for readiness.

**Release evidence.** Run existing Jest and pytest suites plus gateway integration tests against a disposable MongoDB database. Add browser journeys with Playwright and device checks for mobile. In CI, validate OpenAPI, type-check both clients, run their tests and build the candidate images and web bundle. In staging, test deep links, browser reload, socket reconnect, role denial, geolocation withdrawal and a complete browser-to-phone request. Record the build, model version, device, browser and actual monthly cost.

## Starting point and decisions

The mobile workspace contains placeholders for source and tests. The [research proposal](../docs/research/RoadRescue_ML_Research_Proposal.pdf) specifies React Native. Expo and TypeScript are proposed for the initial build. Use one app with role-specific navigation, an environment-configured gateway address reachable from the test device, and OS-backed secure storage for the session token. On launch or session expiry, resolve the signed-in user before opening a protected screen. Keep prediction, matching, assignment and permission decisions on the server.

Use the [HTTP contract](../openapi.yaml) and [request and event design](../design.md) for integration. Reconcile the Express routes one workflow at a time and preserve existing clients when introducing contract-compatible routes or response fields. Begin device testing with a local test database, a traveler and a provider with an approved profile and discovery consent. Add a towing provider for the escalation scenario. Keep provider registration and capability approval separate.

Display **Tuk-tuk** in the vehicle picker and send `tuk_tuk` to the API. For this vehicle type, open manual service selection with a direct towing option. The current classifier covers cars and motorcycles. Both roadside and towing searches must match a provider profile that explicitly lists `tuk_tuk`.

## Delivery order and web milestones

The seven P6 rows in the workbook cover mobile. The web and hosting work below adds scope and should be estimated separately when updating the tracker. Start web authentication alongside P6-01. Deliver the admin approval queue before the first two-role dispatch demo. Build traveler web screens as the corresponding mobile APIs stabilize, then deploy the shared staging build after the local browser-to-phone journey passes. See the web and hosting checklist at the end of [the implementation checklist](todo.md).

The week ranges below come from the [project tracker](../outputs/roadrescue-project-tracker/RoadRescue_Project_Tracker.xlsx). They overlap. Start the provider workflow as soon as dispatch is available so traveler tracking can be tested against real state changes.

| Order | Tracker task | Planned weeks | Observable milestone |
|---|---|---|---|
| 1 | P6-01 Authentication and vehicles | 11–16 | Traveler registers, signs in, manages an owned car, motorcycle or tuk-tuk, relaunches and signs out. Provider sign-in opens the provider flow. |
| 2 | P6-02 Symptoms and prediction | 12–17 | Traveler selects plain-language symptoms, sees a broad category and confidence, and can override it, select manually or choose towing. |
| 3 | P6-03 Discovery and requests | 13–18 | Traveler confirms a pickup point, sees ranked providers, chooses one and sends one offer. An empty result offers retry or towing. |
| 4 | P6-05 Provider workflow | 14–20 | Approved provider goes online, receives an offer, accepts or rejects, navigates to the pickup, updates job progress and can escalate to towing. |
| 5 | P6-04 Traveler tracking and rating | 15–20 | Traveler recovers an active job after relaunch, sees its status, can cancel where permitted and rates a completed service once. |
| 6 | P6-06 Maps and real-time updates | 15–20 | Both sessions receive authorized updates and recover missed changes after reconnect. Each sender controls location sharing per job. |
| 7 | P6-07 Core mobile tests | 17–20 | Device evidence covers both roles, normal completion, towing and failure recovery. Record the OS, app build and network conditions used. |

## Gateway dependencies

| Needed by | Current repository evidence | Work to include with that slice |
|---|---|---|
| Sign-in and vehicles | Login returns `token` and `user` while OpenAPI specifies `accessToken`, `tokenType` and `expiresIn`. Vehicle routes implement list and create only. | Agree the login payload, enforce public traveler/provider registration on the server and implement owner-scoped vehicle read, edit and removal that preserves request history. [Auth](../backend/src/routes/authRoutes.js) · [Vehicles](../backend/src/routes/vehicleRoutes.js) |
| Prediction | The gateway substitutes a fixed, uncertain battery result if the ML call fails. | Return the documented unavailable outcome and preserve the user's symptom choices. Distinguish an actual low-confidence result from an unavailable service. [ML client](../backend/src/services/mlClient.js) |
| Discovery and dispatch | Express mounts recommendations under `/providers/recommendations`. The public contract uses `/recommendations` and defines different consent, pickup and ETA fields. Request creation also expects a different pickup field. | Align both payloads, validate vehicle ownership and search consent, and return the ETA source. Use a manual pickup pin when device location is denied. Label the existing distance-based ETA as estimated. [Provider routes](../backend/src/routes/providerRoutes.js) · [Matching](../backend/src/services/matchingEngine.js) |
| Provider decisions and active jobs | The gateway uses different paths and verbs for offer decisions and transitions. It lacks the participant request list and provider profile/discovery-consent writes. Current handlers do not consistently enforce actor, version or lifecycle rules. | Implement the mobile-facing contract, recovery of pending offers with their IDs and expiry, and participant-scoped reads. Enforce one valid assignment, provider capacity, lawful transitions and linked tow creation on the server. [Request routes](../backend/src/routes/requestRoutes.js) |
| Two-device updates | The socket handler relays location. Offer, status and stop-sharing notifications in the design still need publishers. Assigned provider references point to profiles, while socket identity is a user ID. | Resolve user-to-provider membership consistently for HTTP and sockets. Deliver offers to the intended provider before assignment. Verify sender, recipient, active assignment and sender consent for location delivery. Refresh the authoritative HTTP state on reconnect. [Socket handler](../backend/src/socket/socketHandler.js) · [Request model](../backend/src/models/ServiceRequest.js) |

## Checkpoints and completion evidence

1. **Traveler milestone.** On a device, sign in, add a motorcycle, submit a mapped symptom and see the gateway result. Repeat with the ML service unavailable and complete manual category selection. Register a tuk-tuk, choose a service manually and verify that only compatible providers appear.
2. **Two-role dispatch milestone.** With separate accounts, send a single offer, reject or let it expire, then select again and accept. Both sessions must agree on the request ID, assigned provider and state. Confirm that competing or repeated actions leave one assignment.
3. **Phase exit.** Complete and rate a roadside job. Run a separate escalation with linked parent and tow jobs. Verify cancellation, lost connectivity, restored sessions, denied OS permission, consent withdrawal and sharing shutdown on terminal states. Record actual results against P6-01 through P6-07, including any unresolved defects and device limitations.

Confirm map credentials, device support and usage limits during P6-06. Phase 8 covers the broader usability study and SUS scoring.

The [implementation checklist](todo.md) breaks these tracker items into individually verifiable steps.

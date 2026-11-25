# Mobile, web and hosting implementation checklist

Each checkbox is a planned implementation step. The P6 IDs refer to the [Phase 6 plan](plan.md) and the project's existing workbook rows.

See the [Phase 6 verification record](phase-6-verification.md) for the device, build and results behind the checked items.

## P6-01 · Authentication and vehicles

- [x] **1. Boot the mobile app.** Set up React Native, proposed Expo/TypeScript, under `mobile/` and configure the gateway URL per environment. Verify an emulator or device opens the app and reads the gateway health endpoint.
- [x] **2. Sign in by role.** After 1, align gateway session fields, implement registration, sign-in, secure token storage and sign-out. Verify both roles after restart, wrong credentials, expired session recovery and clearing private state on sign-out.
- [x] **3. Manage owned vehicles.** After 2, complete the vehicle routes and traveler screens. Create, edit, select and remove an owned car, motorcycle and tuk-tuk. Verify ownership enforcement and that historical requests remain readable.

## P6-02 · Symptoms and prediction

- [x] **4. Report symptoms.** After 3, use the [vehicle symptom mapping](../data/symptom-mapping-car-motorcycle.md) for labels and the [schema](../ml-service/app/schemas.py) for codes. For cars and motorcycles, verify the selected vehicle ID and at least one valid symptom reach the prediction gateway. For a tuk-tuk, open manual category or towing selection directly.
- [x] **5. Choose the service.** After 4, show model confidence, uncertainty, model version, probabilities and the decision-support message. Verify override, direct towing, manual selection with zero symptoms, and ML unavailability without a preselected fallback fault. Run the traveler milestone.

## P6-03 · Discovery and request creation

- [x] **6. Discover providers.** After 3 and 5, align the recommendation contract and search-consent handling. Verify ranked results, estimated/unavailable ETA, a manually chosen pickup point and retry/towing when the list is empty. Verify tuk-tuk requests exclude car-only and motorcycle-only providers, and that tuk-tuk towing requires towing capability.
- [x] **7. Dispatch one offer.** After 6, align request creation and send an offer to the selected eligible provider. Test repeated taps and an interrupted response. Recover the existing request before retrying and verify a single pending offer.

## P6-05 · Provider workflow

- [x] **8. Set provider availability.** After 2, complete provider profile/capability and discovery-consent writes, then expose availability controls. Verify an approved, online provider can appear in discovery and that pending approval, busy/offline status or withdrawn discovery consent prevents new offers.
- [x] **9. Receive and decide an offer.** After 7 and 8, deliver the offer to the intended provider and support refresh/relaunch while it is pending. Verify acceptance, rejection and server expiry even if nobody responds. Check capacity and one assignment on repeated or competing decisions. Run the two-role dispatch milestone.
- [x] **10. Carry out the job.** After 9, show the confirmed pickup point, navigation action and the next permitted state. Walk through en route, arrived, in service and completed. Test stale versions and verify capacity is released once.
- [x] **11. Escalate to towing.** After 9, implement the traveler/provider action in the allowed states. Verify one linked tow child across retries, separate parent/child statuses, towing-capable candidates and explicit parent closure after the tow.

## P6-04 · Traveler tracking and rating

- [x] **12. Restore and track a job.** After 7, add participant-scoped list/detail reads and the traveler's status screen. With 9–11 available, verify cancellation, resuming after relaunch and displaying both jobs after escalation.
- [x] **13. Rate completed work.** After 10 and 12, submit a rating from the completed job. Verify only its traveler can rate, and retrying or reopening the screen preserves the single recorded rating.

## P6-06 · Maps and real-time updates

- [x] **14. Recover missed status events.** After 9 and 12, subscribe the two sessions to authorized offer/request events. Refresh via HTTP on reconnect, foregrounding or manual refresh. Verify a missed update is restored and delayed or duplicate events cannot roll the UI back.
- [x] **15. Share location per active job.** After 10, 12 and 14, integrate the map and foreground GPS permission with separate, default-off per-sender consent. Verify denial leaves status usable, an unrelated account cannot participate, a tow child starts with its own consent and both devices stop showing live coordinates after withdrawal, cancellation or completion. Record the routing provider and ETA limitations.

## P6-07 · Verification on available devices

- [x] **16. Run focused automated checks.** Add mobile tests for role routing, category override, expiry, reconnect and consent shutdown. Exercise the affected gateway routes against a disposable database and rerun the backend and ML suites. Record commands and results with the mobile build.
- [x] **17. Run the device journeys.** After 11, 13, 15 and 16, use two signed-in sessions and test accounts to run the phase-exit scenarios in the plan. Include a tuk-tuk traveler who selects a service manually and requests a compatible provider. Record build, OS/device, network, observed outcomes and defects. Link passing evidence to each corresponding P6 workbook row.

## Additional web and hosting work

- [ ] **W1. Browser sign-in and shared vehicles.** Alongside steps 1–3, scaffold the responsive React web app, generate shared API types and implement the browser session. Verify a traveler sees a vehicle registered on mobile, an expired session requires sign-in, and admin routes enforce the provisioned role.
- [ ] **W2. Admin review.** After W1 and provider profile submission, implement the admin endpoints, approval queue, provider detail and audit history. Verify a decision survives reload, changes eligibility for new offers and appears once in the audit log. Confirm traveler accounts cannot access these resources.
- [ ] **W3. Traveler booking.** After W1 and steps 4–7, implement browser vehicle management, symptoms, category override, manual service/towing, pickup and ranked providers. Verify keyboard-only booking, browser location denial and a tuk-tuk search with an empty result.
- [ ] **W4. Tracking and completion.** After W3 and steps 9–15, create a request in the browser and accept on the provider's phone. Reload or switch to the traveler's phone mid-job. Verify the same request resumes, sharing can be withdrawn, a tow child remains linked and the completed job accepts one rating.
- [ ] **H1. Reproducible staging build.** Once W1 builds, package the website with Express and package FastAPI separately. Configure CI, secrets, database access, readiness and a staging backup/restore. Verify direct links, authenticated API requests and private inference from a clean build.
- [ ] **H2. Hosted demo.** After W2–W4, H1 and step 17, deploy the candidate to staging, distribute the preview build and run a full admin-browser → traveler-browser → provider-phone journey. Record latency from the test devices, foreground reconnect behavior, working rollback, actual resource usage and estimated ongoing spend.

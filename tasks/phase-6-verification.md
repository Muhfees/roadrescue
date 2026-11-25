# Phase 6 mobile verification

Run date **25 November 2026**. App version **0.1.0**, Expo SDK **58**, React Native **0.88.1**. The gateway, FastAPI classifier and MongoDB **7.0.24** ran locally. The database used a disposable single-node replica set and synthetic accounts. Test providers received approval directly in the fixture database.

## Native Android results

A Pixel 10a emulator running Android 17 (API 37) opened RoadRescue in Expo Go 58.0.6. The app reached the gateway through ADB port forwarding. A traveler registered and added a motorcycle. After the app process restarted, the traveler returned to the same garage without signing in again. Submitting “Clicking when starting” returned Battery & starting at 45% confidence. The screen showed the low-confidence warning and model version 0.1.0-logistic-regression.

The native traveler also registered a tuk-tuk, selected Engine manually, denied the Android location prompt and entered the pickup coordinates. The separate Chrome provider session accepted the offer and started the trip. After another Android process restart, the traveler reopened the same active request. The provider completed the job, and the traveler submitted a five-star rating on Android. The gateway stored one rating for the request. The traveler signed out. A separate native provider account registered, reopened Dispatch after a process restart and signed out to the public sign-in screen.

## Two-session results

Two isolated Chrome **158.0.8127.38** sessions ran the Expo web build at a 412 × 900 viewport. Each session signed into a different role and used the real gateway over loopback. Socket.IO delivered offers and job updates. Browser location sharing used a simulated position.

| Tracker row | Observed result |
| --- | --- |
| P6-01 · Accounts and vehicles | Both roles registered and reached their respective screens. The garage created, edited and removed a car, motorcycle and tuk-tuk. Wrong credentials showed an error. A simulated gateway 401 cleared the protected screen. Database-backed tests verified login, token restoration, expired tokens, ownership and reading a request after its vehicle was archived. |
| P6-02 · Symptoms and prediction | A motorcycle traveler submitted “Clicking when starting,” saw the model suggestion, opened category probabilities and chose Engine. A simulated 503 in the UI required an explicit service choice. A separate gateway test disconnected inference and completed manual towing request creation. A tuk-tuk opened manual service selection directly. |
| P6-03 · Discovery and dispatch | Pickup search required consent. With browser location denied, manual coordinates worked. An empty result allowed refresh and a towing search. A compatible provider received the selected offer, declined it and accepted a second offer on the same request. The gateway tests also exercised simultaneous retries, expiry and tuk-tuk compatibility. |
| P6-04 · Tracking and rating | The traveler went offline before the provider started the trip. Reconnecting restored the new state. After a browser reload and fresh sign-in the traveler reopened the same job, observed completion and submitted a five-star rating. The database tests checked single-rating enforcement and cancellation. |
| P6-05 · Provider workflow | A provider registered a profile, obtained fixture approval, went online, received offers and progressed through arrival, service and completion. The navigation action handed the confirmed latitude and longitude to Google Maps directions. The test intercepted that link before loading external directions. A separate tuk-tuk job escalated to a linked tow. The tow and original job closed separately. |
| P6-06 · Location and reconnect | The provider saw the traveler's live coordinates after consent and the confirmed pickup after withdrawal. Disconnecting and reconnecting recovered missed status changes. The provider also shared a simulated position. Both sessions removed the live-location panel after completion and cancellation. Unit tests checked that a late location fix is ignored after withdrawal. |
| P6-07 · Automated checks | Mobile tests passed (12/12), database-backed gateway tests passed (22/22), classifier tests passed (6/6), and mobile TypeScript passed. Expo produced an Android Hermes bundle and a web bundle. |

The run used an Android emulator and isolated browser sessions. Physical GPS accuracy, iOS, and map tiles in a signed standalone build with a production Maps key were outside this run.

## Maps and arrival estimates

Native Android uses Google Maps and iOS uses MapKit. An Android build without a configured Maps SDK key shows coordinates. The Expo web preview also shows coordinates. The provider's navigation button opens Google Maps directions with the confirmed pickup. The gateway calculates ETA from straight-line distance at 35 km/h plus five minutes for dispatch. It does not query a routing or traffic service.

## Repeat the automated checks

From the repository root, run the following PowerShell commands with the dependencies installed. The Compose service initializes a local replica set. The integration suite allocates a unique database for each run and removes that database at teardown.

```powershell
docker compose up -d --wait mongodb
$env:MOBILE_TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'
npm --prefix backend test
npm --prefix mobile test
npm --prefix mobile run typecheck
.\.venv\Scripts\python.exe -m pytest -q ml-service/tests
cd mobile
npx expo export --platform android --platform web
```

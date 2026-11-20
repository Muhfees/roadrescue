# Phase 1 — System design

These diagrams are draft designs; they do not assert an implemented system. API details are in `openapi.yaml`. The diagram notation illustrates logical relationships, not physical database collections or deployment guarantees.

## Use cases

```mermaid
flowchart LR
  T[Traveler] --> A[Register and sign in]
  T --> B[Manage vehicle]
  T --> C[Report symptoms and review prediction]
  T --> D[Choose provider and request help]
  T --> E[Track request and rate completed service]
  T --> F[Request towing]
  P[Mechanic / towing provider] --> A
  P --> G[Maintain capability and availability]
  P --> H[Accept or reject offer]
  P --> I[Update status and request towing]
  AD[Administrator] --> J[Review, approve or suspend provider]
  AD --> K[Review authorized operational records]
  C --> L[Predict broad category]
  D --> M[Filter and rank providers]
  F --> M
  I --> F
```

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    TM[Traveler mobile app]
    PM[Provider mobile app]
    AC[Admin interface or API client]
  end
  TM & PM & AC -->|HTTPS and authenticated Socket.IO| API[Express API and real-time gateway]
  API --> AUTH[Authentication and authorization]
  API --> REQ[Request and offer lifecycle]
  API --> MATCH[Eligibility and weighted ranking]
  API --> TOW[Rule-based towing escalation]
  API -->|validated prediction request| ML[FastAPI and versioned classifier]
  API --> DB[(MongoDB)]
  MATCH --> ROUTE[Routing service or documented estimate]
  API --> PUSH[FCM push gateway]
  DB --> EXP[De-identified exports and experiment scripts]
```

Use TLS in deployed environments. Location data is shared only with authorized request participants who have consented, and only while the request is active. The ML service should not be exposed publicly without authentication/network controls. The routing service may receive coordinates, so its selection and privacy terms require review. FCM carries minimal notification content and is not the authoritative source of request state. ETA is an estimate, with its source and unavailability visible.

Discovery requires a traveler-supplied search point and a provider's consented service-area/base point; neither is a continuous tracking feed. Before assignment, candidates receive no live traveler location stream. The traveler can view an approximate provider service area and an ETA, subject to the approved privacy policy. If provider live GPS is later used for discovery, its separate consent, access and retention must be specified and approved; the default design uses the service-area/base point.

## Logical ER diagram

```mermaid
erDiagram
  USER ||--o{ VEHICLE : owns
  USER ||--o| PROVIDER_PROFILE : has
  USER ||--o{ REQUEST : creates
  VEHICLE ||--o{ REQUEST : involved_in
  PROVIDER_PROFILE ||--o{ OFFER : receives
  REQUEST ||--o{ OFFER : has
  REQUEST ||--o{ STATUS_EVENT : records
  REQUEST ||--o| RATING : receives
  REQUEST ||--o{ LOCATION_SAMPLE : permits
  USER ||--o{ DEVICE_TOKEN : registers
  REQUEST o|--o{ REQUEST : escalates_to
  USER ||--o{ AUDIT_LOG : performs
  USER {
    string id PK
    string role "traveler, provider, admin"
    string email UK
    string passwordHash
    string accountStatus
  }
  VEHICLE {
    string id PK
    string ownerId FK
    string type "car or motorcycle"
    string make
    string model
    string ageGroup
  }
  PROVIDER_PROFILE {
    string id PK
    string userId FK
    string approvalStatus
    string status "online, busy, offline"
    string_array vehicleTypes
    string_array specialties
    string_array equipment
    int activeJobs
    int workloadLimit
    boolean towing
  }
  REQUEST {
    string id PK
    string travelerId FK
    string vehicleId FK
    string parentRequestId FK
    string selectedCategory
    string predictedCategory
    number predictionConfidence
    string modelVersion
    string state
    string assignedProviderId FK
    datetime createdAt
  }
  OFFER {
    string id PK
    string requestId FK
    string providerId FK
    string status
    datetime expiresAt
  }
  STATUS_EVENT {
    string id PK
    string requestId FK
    string actorId FK
    string state
    datetime at
  }
  RATING {
    string id PK
    string requestId FK
    string travelerId FK
    int score
  }
  LOCATION_SAMPLE {
    string id PK
    string requestId FK
    string userId FK
    number latitude
    number longitude
    datetime capturedAt
    datetime expiresAt
  }
  DEVICE_TOKEN {
    string id PK
    string userId FK
    string tokenHashOrEncryptedValue
  }
  AUDIT_LOG {
    string id PK
    string actorId FK
    string action
    datetime at
  }
```

Indexes and validation must enforce one rating per request, one active accepted assignment per request, provider capacity, and offer expiry. Device tokens must be protected appropriately if retained. A location record is optional: prefer ephemeral transmission where feasible, and never promise deletion without implementing and verifying the approved retention policy. The exact representation of current provider location needs the same permission and minimization controls as tracking.

## Request and matching sequence

```mermaid
sequenceDiagram
  actor T as Traveler
  participant App as Mobile app
  participant API as Express API
  participant ML as ML service
  participant DB as Database
  participant P as Selected provider
  T->>App: Enter vehicle, symptoms and location (with permission)
  App->>API: POST /predictions
  API->>ML: Validated model inputs
  ML-->>API: Probabilities, model version and uncertainty
  API-->>App: Prediction and decision-support disclaimer
  T->>App: Confirm or change category; request candidates
  App->>API: POST /recommendations
  API->>DB: Find approved, online candidates
  API->>API: Check radius, capability and capacity; rank
  API-->>App: Eligible candidates and ETA availability
  T->>App: Select provider
  App->>API: POST /requests and POST /requests/{id}/offers
  API->>DB: Persist request and expiring offer
  API-->>P: Authenticated socket event / minimal push
  P->>API: Accept or reject offer
  API->>DB: Atomic state/capacity check and assignment
  API-->>App: Status update
  Note over App,P: Authorized location sharing only while active and consented
  P->>API: Arrive, start service, complete or request towing
  API-->>App: Updated request status
  T->>API: Rate completed service
```

If prediction fails or is uncertain, the traveler can select a service category or request towing. If no provider is eligible, no offer is created; the traveler may retry or seek towing. Rejection/expiry returns the request to a state where another eligible provider can be chosen. If the assigned provider cannot repair the vehicle, escalation creates a linked towing request; whether the original request is paused or closed must be explicit and recorded.

## Request state and transitions

```mermaid
stateDiagram-v2
  [*] --> searching: create
  searching --> offered: offer to eligible provider
  offered --> searching: reject or expire
  offered --> assigned: accept atomically
  assigned --> en_route: provider starts travel
  en_route --> arrived: provider arrives
  arrived --> in_service: work begins
  in_service --> completed: provider completes
  searching --> cancelled: traveler cancels
  offered --> cancelled: traveler cancels
  assigned --> cancelled: authorized cancellation
  en_route --> cancelled: authorized cancellation
  arrived --> cancelled: authorized cancellation
  in_service --> cancelled: authorized cancellation
  in_service --> awaiting_tow: escalate
  arrived --> awaiting_tow: escalate
  searching --> awaiting_tow: no compatible mechanic / tow requested
  awaiting_tow --> completed: original service closed
  awaiting_tow --> cancelled: authorized cancellation
  completed --> [*]
  cancelled --> [*]
```

`awaiting_tow` describes the original request. A linked tow request has its own lifecycle and assignment. A tow escalation does not mean a tow is assigned or completed. Authorization and allowed transitions are server-enforced. Cancellation and completed jobs release provider capacity exactly once. A transition may be rejected if the state or provider availability has changed since display.

## Socket.IO draft event contract

Authenticate each connection and authorize every room subscription against current request membership; never trust client-supplied roles or provider IDs. Server events contain `eventId`, `requestId`, `occurredAt` and a minimal payload. Clients fetch authoritative state after reconnect; delivery may be duplicated or delayed.

| Event | Direction | Payload / rule |
|---|---|---|
| `request.offer` | Server → intended provider | Offer ID and expiry; avoid sensitive push content. |
| `request.updated` | Server → traveler and assigned/authorized provider | State, version and timestamp; omit unrelated data. |
| `location.update` | Client → server | Request ID, latitude, longitude and capture time; check active state, participant, permission and bounds. |
| `location.updated` | Server → authorized counterparty | Minimal coordinates and time; never broadcast publicly. |
| `location.stopped` | Server → authorized participants | Sharing ended due to withdrawal or lifecycle termination. |

HTTP is authoritative for mutations and status; events inform clients of updates. Recheck authorization and consent on each location update, and do not accept locations for expired, completed or cancelled requests.

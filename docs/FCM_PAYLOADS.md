# FCM Push Notifications — Complete Reference

## Overview

The server uses `firebase-admin` SDK to send push notifications to Android/iOS devices via FCM. Device tokens are registered/unregistered by mobile clients via REST endpoints and stored in a `push_subscription` table. FCM serves as a **persistent delivery channel** that works even when the app is in the background or killed — supplementing the instant but fragile WebSocket channel.

**Call-related events** (`incoming_call`, `call_accepted`, `call_declined`, `call_ended`) use high-priority delivery on both platforms. Non-call events use default/normal priority.

---

## Infrastructure

### Schema

**`server/src/db/schema/push.ts`**

```typescript
push_subscription {
  id:         uuid (PK, defaultRandom)
  userId:     text → references user.id (onDelete: cascade)
  platform:   "android" | "ios"
  token:      text (unique)         // FCM device registration token
  deviceInfo: jsonb | null          // optional device metadata
  createdAt:  timestamp (default now)
  updatedAt:  timestamp (default now)
}
```

### REST Endpoints

**`server/src/routes/pushRoutes.ts`**

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/push/subscribe` | User | Register a device token (upserts on conflict) |
| `POST` | `/api/push/unsubscribe` | User | Remove a specific device token |
| `GET` | `/api/push/subscriptions` | User | List user's registered devices |
| `POST` | `/api/push/send` | Admin | Manually send push to a user, role, or broadcast |
| `GET` | `/api/push/status` | Admin | Stats: totalDevices, uniqueUsers, byPlatform |

### NotificationService

**`server/src/services/NotificationService.ts`** (309 lines)

#### Initialization

`init()` is called at server startup (`server.ts:160`). Two credential sources:

1. **Environment variables** (Render/production): `FIREBASE_PROJECT_ID` + `FIREBASE_PRIVATE_KEY` + `FIREBASE_CLIENT_EMAIL`
2. **Service account file** (local dev): `FIREBASE_SERVICE_ACCOUNT_PATH`

If neither is configured, `isConfigured()` returns `false` and all sends are skipped with a warning.

#### Delivery Methods

| Method | Target | DB Query |
|---|---|---|
| `sendToUser(userId, payload)` | Specific user | `WHERE userId = ?` |
| `sendToRole(role, payload)` | All users with a given role | Joins `user` table by role, then queries subscriptions |
| `sendToAll(payload)` | Every registered device | Full table scan |

#### Priority Rules

**Call events** (`incoming_call`, `call_accepted`, `call_declined`, `call_ended`) are delivered with high priority. All other events use normal/default priority.

| Setting | Call Events | Other Events |
|---------|-------------|-------------|
| `android.priority` | `"high"` | `"normal"` |
| `android.notification.priority` | `"high"` | `"default"` |
| `android.notification.visibility` | `"public"` | `"private"` |
| `apns.headers["apns-priority"]` | `"10"` (immediate) | `"5"` (throttled) |
| `apns.aps.contentAvailable` | `true` | `false` |

#### Delivery Pipeline

```
sendToUser / sendToRole / sendToAll
  → query push_subscription for target users
  → filter to only mobile platforms ("android" | "ios")
  → if no mobile subs: return { devices: 0, sent: 0, failed: 0 }
  → if !firebaseInitialized: return all failed
  → Promise.allSettled(subscriptions.map(sub => deliver(sub, payload)))
     → isCallEvent = CALL_EVENT_TYPES.has(payload.type)
     → build FCM message (notification + data + android/apns config)
     → admin.messaging().send(message)
  → on failure:
     → log warning
     → if "NotRegistered"/"unregistered"/410 → DELETE subscription row
  → return { devices: mobileSubs.length, sent, failed }
```

#### FCM Message Structure

```typescript
const CALL_EVENT_TYPES = new Set([
  "incoming_call",
  "call_accepted",
  "call_declined",
  "call_ended",
]);

const isCallEvent = CALL_EVENT_TYPES.has(payload.type);
const isIncomingCall = payload.type === "incoming_call";

admin.messaging().send({
  token: sub.token,
  notification: {
    title: payload.title,
    body: payload.body,
  },
  data: {
    type: payload.type,
    title: payload.title,
    body: payload.body,
    sentAt: new Date().toISOString(),
    ...payload.data,     // event-specific key-value pairs
  },
  android: {
    priority: isCallEvent ? "high" : "normal",
    notification: {
      channelId: isIncomingCall ? "incoming_calls" : "general",
      priority: isCallEvent ? "high" : "default",
      sound: isIncomingCall ? "ringtone" : "default",
      visibility: isCallEvent ? "public" : "private",
    },
  },
  apns: {
    headers: {
      "apns-priority": isCallEvent ? "10" : "5",
    },
    payload: {
      aps: {
        sound: isIncomingCall ? "ringtone.wav" : "default",
        contentAvailable: isCallEvent,
        mutableContent: isCallEvent,
      },
    },
  },
});
```

Key differences for incoming calls:
- **Android:** Uses dedicated `incoming_calls` notification channel with custom `ringtone` sound (can't be silenced by Do Not Disturb)
- **iOS:** `contentAvailable: true` wakes the app, custom `ringtone.wav` sound
- Both platforms: high-priority delivery for call events

---

## All FCM Events

### Call Lifecycle

#### `incoming_call`

Sent to the **callee** when a call session is created (`sessionRoutes.ts:135-147`).

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"incoming_call"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Incoming Call" |
| `body` | `string` | ✓ | "You have an incoming {callType} call" |
| `sessionId` | `string` | ✓ | Session UUID |
| `callerId` | `string` | ✓ | Caller's user ID |
| `callerName` | `string` | ✓ | Caller's display name |
| `callerAvatar` | `string` | ✓ | Avatar URL (empty string if none) |
| `callType` | `"voice"` \| `"video"` | ✓ | Call type |
| `channelName` | `string` | ✓ | Agora channel name (= sessionId) |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

#### `call_accepted`

Sent to the **caller** when the callee accepts (`sessionRoutes.ts`). Includes the caller's own Agora credentials so an **Android/iOS caller** can join the channel directly (cross-platform calls cannot rely on Agora RTM relay, which is web-only).

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"call_accepted"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Call Accepted" |
| `body` | `string` | ✓ | "Your call has been accepted" |
| `sessionId` | `string` | ✓ | Session UUID |
| `channelName` | `string` | ✓ | Agora channel name |
| `callType` | `"voice"` \| `"video"` | ✓ | Call type |
| `calleeId` | `string` | ✓ | Callee's user ID (who accepted) |
| `calleeName` | `string` | ✓ | Callee's display name |
| `calleeAvatar` | `string` | ✓ | Avatar URL (empty string if none) |
| `token` | `string` | ✓ | **Caller's** Agora RTC token (use to join the channel) |
| `uid` | `string` | ✓ | **Caller's** numeric Agora UID (as string) |
| `appId` | `string` | ✓ | Agora App ID |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

> Web callers receive the same credentials via the `callAccepted` WebSocket event instead (see the delivery matrix below).

#### `call_declined`

Sent to the **caller** when the callee declines (`sessionRoutes.ts:339-348`). Failures are `.catch()`-logged but don't block the response.

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"call_declined"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Call Declined" |
| `body` | `string` | ✓ | "Your call was declined" |
| `sessionId` | `string` | ✓ | Session UUID |
| `calleeId` | `string` | ✓ | Callee's user ID (who declined) |
| `calleeName` | `string` | ✓ | Callee's display name |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

#### `call_ended` (normal)

Sent to **both parties** when the call ends normally (`sessionRoutes.ts:418-439`). Separate calls with party-specific data.

**Payload sent to caller:**

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"call_ended"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Call Ended" |
| `body` | `string` | ✓ | "Call lasted {duration}s" |
| `sessionId` | `string` | ✓ | Session UUID |
| `duration` | `string` | ✓ | Call duration in seconds |
| `calleeId` | `string` | ✓ | Callee's user ID |
| `calleeName` | `string` | ✓ | Callee's display name |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

**Payload sent to callee:**

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"call_ended"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Call Ended" |
| `body` | `string` | ✓ | "Call lasted {duration}s" |
| `sessionId` | `string` | ✓ | Session UUID |
| `duration` | `string` | ✓ | Call duration in seconds |
| `callerId` | `string` | ✓ | Caller's user ID |
| `callerName` | `string` | ✓ | Caller's display name |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

#### `call_ended` (network drop)

Sent to **both parties** when the call is force-ended due to network disconnection (`server.ts:224-245`).

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| Same as normal `call_ended` | — | ✓ | All normal fields |
| `reason` | `"network_drop"` | ✓ | Reason for termination |
| Body | string | ✓ | "Call ended due to network disconnection." |

---

### Wallet Events

#### `wallet_credited`

Sent when a payment is confirmed or manual credits are applied (`WalletService.ts:374-383`).

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"wallet_credited"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Wallet Top-Up Successful" |
| `body` | `string` | ✓ | "{credits} credits added. Balance: {newBalance} credits" |
| `credits` | `string` | ✓ | Number of credits added |
| `newBalance` | `string` | ✓ | New wallet balance |
| `transactionId` | `string` | ✓ | Wallet transaction ID |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

---

### Admin / Verification Events

#### `verification_approved`

Sent when admin approves all submitted verification documents (`AdminService.ts:442-446`).

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"verification_approved"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Profile Verified!" |
| `body` | `string` | ✓ | "Your documents have been approved. You are now a verified companion." |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

#### `verification_rejected`

Sent when admin rejects a verification document (`AdminService.ts:456-460`).

| Field | Type | Always | Description |
|-------|------|:-----:|-------------|
| `type` | `"verification_rejected"` | ✓ | Event discriminator |
| `title` | `string` | ✓ | "Verification Update" |
| `body` | `string` | ✓ | "Your verification documents were not approved. Please review and resubmit." |
| `sentAt` | `string` (ISO) | ✓ | Server timestamp |

---

## Common Fields

Every FCM data payload automatically includes:
- `type` — event discriminator
- `title` — notification title
- `body` — notification body text
- `sentAt` — ISO 8601 timestamp of when the server sent the message
- All keys from the `data` map passed to `sendToUser()`

---

## WebSocket vs FCM in the Call Lifecycle

The system uses **three parallel delivery channels** for call events:

| | **WebSocket** | **FCM Push** | **Agora RTM** |
|---|---|---|---|
| Transport | Persistent TCP (`ws://`) | Google Play Services / APNs | Agora SD-RTN (peer-to-peer) |
| Latency | Sub-second | 1-10s | Sub-second |
| Works when app is... | In a browser tab / Electron | Killed or backgrounded (mobile) | Connected via RTM |
| Lost when... | Tab is closed or network drops | — | App is backgrounded on iOS |
| Data limit | Unlimited JSON | 4KB (`data` field) | Unlimited JSON |
| Server involvement | Server pushes to all connected WS | Server sends via Firebase SDK | Peer-to-peer — server not involved |

### Per-Event Delivery Matrix

| Step | WS | FCM | RTM |
|---|---|---|---|
| Call initiated | `incomingCall` → callee | `incoming_call` → callee | `call` → callee |
| Call accepted | `callAccepted` → caller (incl. caller token) | `call_accepted` → caller (incl. caller token) | `callAccepted` → caller |
| Billing (10s) | `walletBalanceUpdate` → caller | — | — |
| Low balance | `callBillingWarning` → caller | — | — |
| Balance exhausted | `callBillingEnd` → both | — | — |
| Call ended (normal) | `callEnded` → both | `call_ended` → both | `callEnded` → other party |
| Call ended (network drop) | `callEnded`(network_drop) → both | `call_ended`(network_drop) → both | `callEnded` from other party |
| Call declined | `callDeclined` → caller | `call_declined` → caller | `callDeclined` → caller |
| Call timeout | `callTimeout` → caller | — | — |

> **Cross-platform note:** Agora RTM relay is web-only. To connect a web caller with an
> Android/iOS callee (and vice versa), the server now delivers the caller's Agora
> credentials over **WebSocket** (`callAccepted`, web caller) and **FCM** (`call_accepted`
> with `token`/`uid`/`appId`, mobile caller). Declines are delivered over WS (`callDeclined`)
> and FCM (`call_declined`) too. The RTM relay remains as a fast-path for web→web calls;
> clients deduplicate `callAccepted` by session ID.

### Why Three Channels?

1. **WebSocket** — Instant UI updates (billing counts, presence dots, call state). Lost if the tab is closed.
2. **FCM** — Persists through app kill/background. Critical for receiving calls when the app is closed. Higher latency.
3. **Agora RTM** — Peer-to-peer signaling bypasses the server for lowest latency. Redundant with WS for in-app users.

---

## Source Files

| File | Role |
|---|---|---|
| `server/src/services/NotificationService.ts` | FCM delivery, initialization, token cleanup, priority levels |
| `server/src/routes/pushRoutes.ts` | REST endpoints for subscription management |
| `server/src/db/schema/push.ts` | Database schema for device tokens |
| `server/src/routes/sessionRoutes.ts` | Call lifecycle FCM payload construction |
| `server/src/server.ts` | Network-drop FCM payloads (`forceEndDueToNetworkDrop`) |
| `server/src/services/WalletService.ts` | Wallet credit FCM payload |
| `server/src/services/AdminService.ts` | Verification approval/rejection FCM payloads |

# FCM (Firebase Cloud Messaging) — Server Side

## Overview

The server uses `firebase-admin` SDK to send push notifications to Android/iOS devices via FCM. Device tokens are registered/unregistered by mobile clients via REST endpoints and stored in a `push_subscription` table. FCM serves as a **persistent delivery channel** that works even when the app is in the background or killed — supplementing the instant but fragile WebSocket channel.

---

## Schema

**`server/src/db/schema/push.ts`**

```typescript
push_subscription {
  id:         uuid (PK, defaultRandom)
  userId:     text → references user.id (onDelete: cascade)
  platform:   "android" | "ios"
  token:      text (unique)         // FCM device registration token
  deviceInfo: jsonb | null          // optional device metadata (model, OS version, etc.)
  createdAt:  timestamp (default now)
  updatedAt:  timestamp (default now)
}
```

---

## REST Endpoints

**`server/src/routes/pushRoutes.ts`**

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/push/subscribe` | User | Register a device token (upserts: `ON CONFLICT(token) DO UPDATE`) |
| `POST` | `/api/push/unsubscribe` | User | Remove a specific device token for the authenticated user |
| `GET` | `/api/push/subscriptions` | User | List user's registered devices (id, platform, deviceInfo, createdAt) |
| `POST` | `/api/push/send` | Admin | Manually send push to a specific `userId`, `role`, or `broadcast: true` |
| `GET` | `/api/push/status` | Admin | Stats: `fcmInitialized`, `totalDevices`, `uniqueUsers`, `byPlatform` counts |

---

## NotificationService

**`server/src/services/NotificationService.ts`** (309 lines)

### Initialization

`NotificationService.init()` is called at server startup (`server.ts:160`). Two credential sources (checked in order):

1. **Environment variables** (Render/production):
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_PRIVATE_KEY` — normalized by `normalizePrivateKey()`: strips wrapping quotes, replaces `\\n` with actual newlines
   - `FIREBASE_CLIENT_EMAIL`
2. **Service account file** (local dev):
   - `FIREBASE_SERVICE_ACCOUNT_PATH` → path to `.json` file on disk

If neither is configured, `isConfigured()` returns `false`, and all `sendToUser` calls log a warning and return `{ devices: N, sent: 0, failed: N }`. The `POST /api/push/send` endpoint returns `503 PUSH_NOT_CONFIGURED`.

### Delivery Methods

| Method | Target | DB Query |
|---|---|---|
| `sendToUser(userId, payload)` | Specific user by ID | `SELECT * FROM push_subscription WHERE user_id = ?` |
| `sendToRole(role, payload)` | All users with a given role | Joins `SELECT id FROM "user" WHERE role = ?`, then queries subscriptions with `IN_ARRAY` |
| `sendToAll(payload)` | Every registered device across all users | `SELECT * FROM push_subscription` |

### Delivery Pipeline

```
sendToUser / sendToRole / sendToAll
  → query push_subscription for target users
  → filter to only mobile platforms ("android" | "ios") — web subs are ignored
  → if no mobile subs: log and return { devices: 0, sent: 0, failed: 0 }
  → if !firebaseInitialized: log error, return { devices: N, sent: 0, failed: N }
  → Promise.allSettled(subscriptions.map(sub => deliver(sub, payload)))
     → build FCM message (notification + data + android/apns config)
     → admin.messaging().send(message)
  → on rejection:
     → log warning with platform and error
     → if isUnregisteredError(reason):
       → DELETE that subscription row from DB (clean up stale tokens)
  → log sent/failed summary
  → return { devices: mobileSubs.length, sent, failed }
```

### FCM Message Structure

**`server/src/services/NotificationService.ts:264-296`**

```typescript
admin.messaging().send({
  token: sub.token,                          // device registration token
  notification: {
    title: payload.title,                    // e.g. "Incoming Call"
    body: payload.body,                      // e.g. "You have an incoming audio call"
  },
  data: {
    type: payload.type,                      // e.g. "incoming_call"
    title: payload.title,
    body: payload.body,
    sentAt: new Date().toISOString(),        // server timestamp
    ...payload.data,                         // event-specific key-value pairs (all strings)
  },
  android: {
    priority: "high",
    notification: {
      channelId: isIncomingCall ? "incoming_calls" : "general",
      priority: "high",
      sound: isIncomingCall ? "ringtone" : "default",
      visibility: "public",
    },
  },
  apns: {
    payload: {
      aps: {
        sound: isIncomingCall ? "ringtone.wav" : "default",
        contentAvailable: true,              // wakes app on iOS
        mutableContent: true,
      },
    },
  },
});
```

Key difference for incoming calls: uses a dedicated `incoming_calls` Android notification channel with a custom `ringtone` sound (can't be silenced by Do Not Disturb if properly configured); iOS gets `contentAvailable: true` and `ringtone.wav` to wake the app.

### Unregistered Token Cleanup

`isUnregisteredError()` checks for these error patterns from FCM:
- `NotRegistered`
- `unregistered`
- `410` (Gone)
- `invalid-registration-token`
- `registration-token-not-registered`

When detected, the subscription row is **automatically deleted** from the database to prevent repeated failed deliveries.

---

## All FCM Events — Complete Catalog

### Call Lifecycle

#### `incoming_call`

| | |
|---|---|
| **Trigger** | `POST /api/sessions/create` |
| **Location** | `sessionRoutes.ts:135-147` |
| **Sent to** | Callee |
| **Title** | `"Incoming Call"` |
| **Body** | `` `You have an incoming ${callType} call` `` |
| **Data** | `{ sessionId, callerId, callerName, callerAvatar, callType, channelName }` |

#### `call_accepted`

| | |
|---|---|
| **Trigger** | `POST /api/sessions/accept` |
| **Location** | `sessionRoutes.ts:252-264` |
| **Sent to** | Caller |
| **Title** | `"Call Accepted"` |
| **Body** | `"Your call has been accepted"` |
| **Data** | `{ sessionId, channelName, callType, calleeId, calleeName, calleeAvatar }` |

#### `call_declined`

| | |
|---|---|
| **Trigger** | `POST /api/sessions/decline` |
| **Location** | `sessionRoutes.ts:339-348` |
| **Sent to** | Caller |
| **Title** | `"Call Declined"` |
| **Body** | `"Your call was declined"` |
| **Data** | `{ sessionId, calleeId, calleeName }` |
| **Error handling** | `.catch()` — failures are logged but don't block the response |

#### `call_ended` (normal)

| | |
|---|---|
| **Trigger** | `POST /api/sessions/end` |
| **Location** | `sessionRoutes.ts:418-439` |
| **Sent to** | Both parties (separate calls with party-specific data) |
| **Title** | `"Call Ended"` |
| **Body** | `` `Call lasted ${duration || 0}s` `` |
| **Data (caller)** | `{ sessionId, duration, calleeId, calleeName }` |
| **Data (callee)** | `{ sessionId, duration, callerId, callerName }` |

#### `call_ended` (network drop)

| | |
|---|---|
| **Trigger** | WS disconnect + 10s grace timeout |
| **Location** | `server.ts:224-245` |
| **Sent to** | Both parties |
| **Title** | `"Call Ended"` |
| **Body** | `"Call ended due to network disconnection."` |
| **Data (caller)** | `{ sessionId, reason:"network_drop", calleeId, calleeName }` |
| **Data (callee)** | `{ sessionId, reason:"network_drop", callerId, callerName }` |
| **Error handling** | `.catch()` for both sends |

### Wallet

#### `wallet_credited`

| | |
|---|---|
| **Trigger** | Payment confirmed / manual credits applied |
| **Location** | `WalletService.ts:374-383` |
| **Sent to** | User who received credits |
| **Title** | `"Wallet Top-Up Successful"` |
| **Body** | `` `${credits} credits added. Balance: ${newBalance} credits` `` |
| **Data** | `{ credits, newBalance, transactionId }` |

### Companion Verification (Admin)

#### `verification_approved`

| | |
|---|---|
| **Trigger** | Admin approves all submitted verification documents |
| **Location** | `AdminService.ts:442-446` |
| **Sent to** | Companion being verified |
| **Title** | `"Profile Verified!"` |
| **Body** | `"Your documents have been approved. You are now a verified companion."` |
| **Data** | (none) |

#### `verification_rejected`

| | |
|---|---|
| **Trigger** | Admin rejects a verification document |
| **Location** | `AdminService.ts:456-460` |
| **Sent to** | Companion |
| **Title** | `"Verification Update"` |
| **Body** | `"Your verification documents were not approved. Please review and resubmit."` |
| **Data** | (none) |

---

## Comparing WebSocket vs FCM in the Call Lifecycle

The system uses **three parallel delivery channels** for call events:

| | **WebSocket** | **FCM Push** | **Agora RTM** |
|---|---|---|---|
| **Transport** | Persistent TCP (`ws://`) | Google Play Services / APNs | Agora SD-RTN (peer-to-peer) |
| **Latency** | Sub-second | 1-10s (variable) | Sub-second |
| **Target** | Browser tabs / Electron (in-app) | Native mobile apps (background/closed) | Any client with RTM connected |
| **Requires** | Open browser tab/Electron window | Device registration token | RTM connection (same as app open) |
| **Reliability** | Lost if tab is closed or network drops | Delivered even if app is killed (Android) | Lost if app is backgrounded on iOS |
| **Data limit** | Unlimited JSON | 4KB (`data` field) | Unlimited JSON |
| **Server involvement** | Server pushes to all connected WS | Server sends via Firebase SDK | Peer-to-peer — server is not involved |

### Per-Event Delivery Matrix

| Lifecycle Step | WS Event | FCM Event | RTM Event | Why Multiple Channels? |
|---|---|---|---|---|
| **Call initiated** | `incomingCall` → callee | `incoming_call` → callee | `call` → callee | WS: instant UI; FCM: wakes phone if app is closed; RTM: lowest latency peer-to-peer |
| **Call accepted** | `presenceUpdate`(busy) → both | `call_accepted` → caller | `callAccepted` → caller | WS: updates companion list (busy status); FCM: notifies caller who left the page; RTM: relays RTC tokens peer-to-peer |
| **Billing (10s)** | `walletBalanceUpdate` → caller | (none) | (none) | Only relevant during active call — no push needed |
| **Low balance** | `callBillingWarning` → caller | (none) | (none) | Only relevant during active call |
| **Balance exhausted** | `callBillingEnd` → both | (none) | (none) | Both parties are in active call — WS is sufficient |
| **Call ended (normal)** | `callEnded` → both | `call_ended` → both | `callEnded` → other party | WS: instant UI update; FCM: notifies if app was backgrounded; RTM: fastest peer notification |
| **Call ended (network drop)** | `callEnded`(network_drop) → both | `call_ended`(network_drop) → both | `callEnded` from other party | WS: covers the connected party; FCM: reaches dropped user on reconnect; RTM: reaches other party instantly |
| **Call declined** | (none via WS) | `call_declined` → caller | `callDeclined` → caller | RTM handles in-app case; FCM covers caller who left |
| **Call timeout** | `callTimeout` → caller | (none) | (none) | Not wired on client — WS only |

### Call Lifecycle — Full Channel Flow

```
1. INITIATE
   ┌─ HTTP POST /api/sessions/create
   ├─ WS "incomingCall" ─────────────────────────► Callee's WS (instant, in-app)
   ├─ FCM "incoming_call"(data: {sessionId,       ► Callee's mobile (background wake)
   │     callerId, callerName, callerAvatar,
   │     callType, channelName})
   └─ RTM "call"(sessionId, callerId,             ► Callee's RTM (peer-to-peer)
         callerName, callType)

2. ACCEPT
   ┌─ HTTP POST /api/sessions/accept
   ├─ WS "presenceUpdate"(busy) ─────────────────► Everyone (companion list update)
   ├─ FCM "call_accepted"(data: {sessionId,       ► Caller's mobile
   │     channelName, callType, calleeId,
   │     calleeName, calleeAvatar})
   └─ RTM "callAccepted"(sessionId, channelName,  ► Caller's RTM (relays tokens)
         token, uid, appId, callType)

3. ACTIVE (every 10s)
   ┌─ WS "walletBalanceUpdate" ──────────────────► Caller's WS (in-app balance display)
   ├─ WS "callBillingWarning" (<2 min) ──────────► Caller's WS (in-app warning)
   └─ If exhausted: WS "callBillingEnd" ─────────► Both parties' WS (forces end)

4. END (normal)
   ┌─ HTTP POST /api/sessions/end
   ├─ WS "callEnded" ───────────────────────────► Both parties' WS
   ├─ FCM "call_ended"(duration) ───────────────► Both parties' mobile
   ├─ WS "presenceUpdate"(online) ──────────────► Everyone
   └─ RTM "callEnded" ──────────────────────────► Other party's RTM

5. NETWORK DROP
   │ User A's WS disconnects
   ├─ WS "presenceUpdate"(offline) ─────────────► Everyone (immediately)
   │ (10s grace timer starts)
   ├─ If timer fires:
   │  ├─ WS "callEnded"(network_drop) ──────────► Both parties' WS
   │  ├─ FCM "call_ended"(network_drop) ────────► Both parties' mobile
   │  └─ WS "presenceUpdate"(online) ──────────► Everyone
   └─ Other party sends RTM "callEnded" ────────► Dropped user's RTM (if still connected)
```

### Why Three Channels?

1. **WebSocket is instant but fragile** — Best for in-app UI updates (billing counts, presence dots, call state). Lost entirely if the tab is closed or network drops.

2. **FCM is persistent but slower** — Delivers to mobile devices even when the app is killed or backgrounded. Higher latency (1-10s), 4KB data field limit, and requires device token registration. Critical for the *callee* receiving an incoming call when their app is closed.

3. **Agora RTM fills the P2P gap** — Call signaling (`call`, `callAccepted`, `callDeclined`, `callEnded`) happens directly between clients without server round-trips. The server only needs to set up the session and generate tokens via HTTP; the real-time signaling is fully peer-to-peer.

4. **Redundancy** — If one channel fails (e.g., WS drops during a call), the others still deliver critical messages. The system is designed for eventual consistency across channels.

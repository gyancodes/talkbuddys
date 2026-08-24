# TalkBuddys Event System Architecture

## Two Parallel Real-Time Channels

1. **Custom WebSocket** (`ws[s]://<host>/ws`) — Server-initiated push for billing, presence, call notifications, admin monitoring
2. **Agora RTM** (peer-to-peer via user channels and shared presence channel `tb_presence`) — Call signaling and presence between clients

---

## WebSocket Type Definitions

**`server/src/types/index.ts:92-162`**

```typescript
type WebSocketMessageType =
  | "call" | "callAccepted" | "callDeclined" | "callEnded" | "callTimeout"
  | "callBillingWarning" | "callBillingEnd" | "walletBalanceUpdate"
  | "callTypeChanged"
  | "presence" | "presenceUpdate" | "error" | "ping" | "pong";
```

### Payload Interfaces

| Interface | Properties |
|---|---|
| `WebSocketCallPayload` | `sessionId`, `callerId`, `callerName?`, `callerAvatar?`, `callType?`, `timestamp` |
| `WebSocketCallAcceptedPayload` | `sessionId`, `channelName`, `token`, `uid`, `appId`, `callType?`, `roomId?`(legacy), `timestamp` |
| `WebSocketCallEndedPayload` | `sessionId`, `timestamp` |
| `WebSocketPresencePayload` | `userId`, `state` (online/busy/offline), `timestamp` |
| `WebSocketErrorPayload` | `message`, `code?` |
| `WebSocketWalletBalanceUpdatePayload` | `newBalance`, `deducted`, `sessionId`, `timestamp` |
| `WebSocketCallTypeChangedPayload` | `sessionId`, `callType`, `ratePerMinute`, `companionRatePerMinute`, `timestamp` |

---

## WebSocket Events — Complete Catalog

### Wire Format

All messages on the wire are JSON: `{ type: string, payload: object }`.

The client-side parser (`client/src/lib/socket.ts:39-48`) parses the `type` field from the root, then passes either `message.payload` (if present) or the full `message` object as the payload to registered callbacks.

### Server → Client Events

#### `incomingCall`

| | |
|---|---|
| **Purpose** | Notify callee of incoming call (supplements FCM push) |
| **Payload** | `{ sessionId, callerId, callerName, callType, channelName }` |
| **Emitted by** | `server/src/routes/sessionRoutes.ts:150-159` on `POST /api/sessions/create` |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:552-571` — calls `onCallInvitation` callback with `{ callerId, callerName, callerAvatar, channelName, callType, ratePerMinute:0, timestamp }` |

#### `presenceUpdate`

| | |
|---|---|
| **Purpose** | Broadcast online/offline/busy status to ALL connected clients (except the subject user) |
| **Payload** | `{ userId, state: "online"|"busy"|"offline", timestamp }` |
| **Emitted by** | `server/src/services/PresenceService.ts:176-203` — called from:
| | - WS connect (`server.ts` after auth)
| | - WS close (`server.ts:424`)
| | - Call accept → busy (`sessionRoutes.ts:271-272`)
| | - Call end → online (`sessionRoutes.ts:453-454`)
| | - Billing end → online (`CallBillingService.ts:303-304`)
| | - Network drop → online (`server.ts:249-250`)
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:573-585` — `online` → `onUserOnline`, `offline`/`busy` → `onUserOffline`; also `Dashboard.tsx:490-513` directly for companion list |

#### `walletBalanceUpdate`

| | |
|---|---|
| **Purpose** | Real-time wallet deduction update to the caller during an active call |
| **Payload** | `{ newBalance, deducted, sessionId, timestamp }` |
| **Emitted by** | `server/src/services/CallBillingService.ts:225-233` — every 10s billing interval (direct `notifyUser` call, not via PresenceService helper) |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:531-542` — calls `onBalanceUpdate` with `{ sessionId, newBalance, deducted }` |

#### `callBillingWarning`

| | |
|---|---|
| **Purpose** | Notify caller that balance is low (< 2 minutes remaining) |
| **Payload** | `{ sessionId, remainingBalance, estimatedMinutesLeft, timestamp }` |
| **Emitted by** | `server/src/services/CallBillingService.ts:260-265` via `PresenceService.notifyBillingWarning()` (`PresenceService.ts:85-99`) |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:518-529` — calls `onBillingWarning` with `{ sessionId, remainingBalance, estimatedMinutesLeft }` |

#### `callBillingEnd`

| | |
|---|---|
| **Purpose** | Notify both parties that the call ended due to insufficient balance |
| **Payload** | `{ sessionId, reason: "insufficient_balance", timestamp }` |
| **Emitted by** | `server/src/services/CallBillingService.ts:298` via `PresenceService.notifyBillingEnd()` (`PresenceService.ts:105-123`) — also sets presence to online and broadcasts presence update |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:513-516` — calls `onBillingEnd` with `sessionId` |

#### `callEnded`

| | |
|---|---|
| **Purpose** | Notify both parties that a call ended for any reason |
| **Payload** | `{ sessionId, reason?, timestamp }` |
| **Emitted by** | `server/src/services/PresenceService.ts:128-147` — `notifyCallEnded()` — called from:
| | - `sessionRoutes.ts:442` (normal end, via `PresenceService.notifyCallEnded`)
| | - `server.ts:218` (network drop forced end, via `PresenceService.notifyCallEnded`)
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:544-549` — calls `onCallCanceled` with `sessionId` |

#### `callTypeChanged`

| | |
|---|---|
| **Purpose** | Notify both parties that the call was switched mid-call between voice and video, with the new per-minute billing rate so their rate display and camera stay in sync |
| **Payload** | `{ sessionId, callType: "voice"\|"video", ratePerMinute, companionRatePerMinute, timestamp }` |
| **Emitted by** | `server/src/services/CallBillingService.ts:switchCallType()` — after settling elapsed time at the old rate, persisting the new type/rate, and swapping the in-memory billing rate. Triggered by `POST /api/sessions/switch-call-type` → `SessionService.switchCallType` |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts` `handleCallTypeChanged` — calls `onCallTypeChanged` with `{ sessionId, callType, ratePerMinute, companionRatePerMinute }` |
| **Client action** | `Dashboard.tsx` / `CompanionDashboard.tsx` update `activeCall.callType` + `ratePerMinute` and call `agora.startVideo()` (voice→video, creates+publishes camera) or `agora.stopVideo()` (video→voice, unpublishes+disables camera) |

#### `callTimeout`

| | |
|---|---|
| **Purpose** | Notify caller that their initiated session timed out (no answer) |
| **Payload** | `{ sessionId, timestamp }` |
| **Emitted by** | `server/src/server.ts:451-457` — stale session cleanup interval (every 30s, sessions created > 60s ago via `SessionService.timeoutStaleSessions`) |
| **Handled by** | Not currently wired on the client side |

#### `adminMonitoringUpdate`

| | |
|---|---|
| **Purpose** | Real-time admin dashboard with system metrics |
| **Payload** | Combined data from `MonitoringService.getCombined()` |
| **Emitted by** | `server/src/server.ts:190-208` — interval push every 5s to all subscribed admin clients |
| **Handled by** | `client/src/lib/socket.ts:136-149` — `subscribeAdminMonitoring()` registers a callback |

#### `pong`

| | |
|---|---|
| **Purpose** | Server response to client keepalive ping |
| **Payload** | `{ timestamp }` |
| **Emitted by** | `server/src/server.ts:357-362` |
| **Handled by** | Client WebSocket `onmessage` handler (dispatched to registered callbacks) |

#### `error`

| | |
|---|---|
| **Purpose** | Error notification to client (defined in type system but not explicitly emitted in current code) |
| **Payload** | `{ message, code? }` |

### Client → Server Events

#### `subscribeMonitoring`

| | |
|---|---|
| **Purpose** | Admin opts into real-time monitoring updates |
| **Payload** | `{ type: "subscribeMonitoring" }` |
| **Sent by** | `client/src/lib/socket.ts:142-143` — sent on `connect` event and immediately on init |
| **Handled by** | `server/src/server.ts:365-379` — adds user to `adminMonitoringClients` map; also sends immediate initial data |

#### `unsubscribeMonitoring`

| | |
|---|---|
| **Purpose** | Admin opts out of monitoring updates |
| **Payload** | `{ type: "unsubscribeMonitoring" }` |
| **Sent by** | `client/src/lib/socket.ts:146` — cleanup in `subscribeAdminMonitoring`'s return function |
| **Handled by** | `server/src/server.ts:382-387` — removes user from `adminMonitoringClients` map |

#### `ping`

| | |
|---|---|
| **Purpose** | Keepalive mechanism (handler exists but client does not currently send it) |
| **Payload** | `{ type: "ping" }` |
| **Handled by** | `server/src/server.ts:356-363` — responds with `pong` and current timestamp |

---

## Agora RTM Events (Client ↔ Client, Peer-to-Peer)

Sent via Agora RTM peer-to-peer **user channels** (using `sharedRtm.publish(targetUserId, message, { channelType: "USER" })`). These bypass the server entirely.

### RTM Message Interfaces

**`client/src/hooks/useAgoraSignaling.ts:35-68`**

```typescript
interface RTMCallMessage {
  type: "call"; sessionId: string; callerId: string;
  callerName: string; callerAvatar?: string; callType: "video" | "voice";
}
interface RTMCallAcceptedMessage {
  type: "callAccepted"; sessionId: string; channelName: string;
  token: string; uid: number; appId: string; callType: "video" | "voice";
}
interface RTMCallDeclinedMessage {
  type: "callDeclined"; sessionId: string;
}
interface RTMCallEndedMessage {
  type: "callEnded"; sessionId: string;
}
```

### `call`

| | |
|---|---|
| **Direction** | Caller → Callee |
| **Purpose** | Ring the callee with an incoming call notification |
| **Sent by** | `client/src/hooks/useAgoraSignaling.ts:419-434` — `sendCallInvitation(calleeId, invitation)` |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:216-232` — constructs `CallInvitation` from msg + `ratePerMinute:0` + `Date.now()`, calls `onCallInvitation` callback and shows toast |

### `callAccepted`

| | |
|---|---|
| **Direction** | Callee → Caller |
| **Purpose** | Callee relays Agora RTC tokens to the caller so they can join the voice/video channel |
| **Payload** | `{ type:"callAccepted", sessionId, channelName, token, uid, appId, callType }` |
| **Sent by** | `client/src/hooks/useAgoraSignaling.ts:436-444` — `sendCallAccepted(callerId, data)`; called from `Dashboard.tsx:614` and `CompanionDashboard.tsx:514` after HTTP accept succeeds |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:233-243` — calls `onCallAccepted` callback with `CallAcceptedEvent`, which triggers joining the Agora RTC channel |

### `callDeclined`

| | |
|---|---|
| **Direction** | Callee → Caller |
| **Purpose** | Notify caller that the call was declined |
| **Payload** | `{ type:"callDeclined", sessionId }` |
| **Sent by** | `client/src/hooks/useAgoraSignaling.ts:446-451` — `sendCallDeclined(callerId, sessionId)`; called from `Dashboard.tsx:643` and `CompanionDashboard.tsx:543` |
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:245-252` — calls `onCallDeclined` callback and shows a destructive toast "The call was declined." |

### `callEnded`

| | |
|---|---|
| **Direction** | Bidirectional (either party) |
| **Purpose** | Notify the other party that one side ended the call |
| **Payload** | `{ type:"callEnded", sessionId }` |
| **Sent by** | `client/src/hooks/useAgoraSignaling.ts:453-458` — `sendCallEnded(otherUserId, sessionId)`; called when:
| | - Caller cancels calling (`Dashboard.tsx:573`)
| | - Either party ends an active call (`Dashboard.tsx:658`, `CompanionDashboard.tsx:559`)
| | - Network drop timer fires (`Dashboard.tsx:302`)
| **Handled by** | `client/src/hooks/useAgoraSignaling.ts:254-257` — calls `onCallCanceled` callback with `sessionId`, which triggers leaving the Agora RTC channel and resetting call state |

### RTM Presence Events (Shared Channel `tb_presence`)

| Event | Direction | Description |
|---|---|---|
| `REMOTE_JOIN` | RTM presence broadcast | User came online in the presence channel |
| `REMOTE_STATE_CHANGED` | RTM presence broadcast | User changed their status (online/offline) |
| `REMOTE_LEAVE` | RTM presence broadcast | User left the presence channel |
| `REMOTE_TIMEOUT` | RTM presence broadcast | User timed out from the presence channel |
| `SNAPSHOT` | RTM presence broadcast | Initial snapshot of all online users when connecting |

**Handler:** `client/src/hooks/useAgoraSignaling.ts:266-316` — `handlePresenceEvent()`
- Extracts `presenceUserId` and `status` (navigating various Agora RTM v2 state structures)
- `REMOTE_JOIN` / `REMOTE_STATE_CHANGED` with status `"online"` → `onUserOnline`
- `REMOTE_JOIN` / `REMOTE_STATE_CHANGED` with status `"offline"` → `onUserOffline`
- `REMOTE_LEAVE` / `REMOTE_TIMEOUT` → `onUserOffline`
- `SNAPSHOT` → iterate snapshot users, check for `states.status === "online"` → `onUserOnline`

**Presence state publishing:** `setUserOnline` / `setUserOffline` methods at lines 462-478 use `sharedRtm.presence.setState(PRESENCE_CHANNEL, "MESSAGE", { status })`.

---

## WebSocket Server Infrastructure

**`server/src/server.ts`**

### Setup
- `new WebSocketServer({ server, path: "/ws" })` on the existing HTTP server
- Auth: token from `?token=` query param, or cookie-based Better Auth session (`server.ts:262-298`)

### Heartbeat
- Server pings every 30s (`server.ts:335-344`)
- If no `pong` received within the interval, `ws.terminate()` kills the connection
- `ws.on("pong")` sets `isAlive = true` (`server.ts:346-348`)

### Network-Drop Detection
- On WS close during an active call: start 10s grace timer (`server.ts:398-417`)
- If user reconnects within 10s: timer is cleared (checked via duplicate close logic in `addClient`)
- If timer fires: `forceEndDueToNetworkDrop()` ends the session, notifies both parties via WS `callEnded` + FCM, sets presence to online, broadcasts presence update (`server.ts:210-256`)

### Stale Session Cleanup
- Every 30s: `SessionService.timeoutStaleSessions(60000)` marks sessions > 60s old as timed out (`server.ts:446-464`)
- Sends WS `callTimeout` to the caller for each timed-out session

### Admin Monitoring Push
- Every 5s: fetches `MonitoringService.getCombined()` and pushes `adminMonitoringUpdate` to all subscribers (`server.ts:190-208`)

## PresenceService

**`server/src/services/PresenceService.ts`** (220 lines)

### State Management
- `clients`: `Map<string, WebSocket>` — userId → WebSocket connection
- `addClient(userId, ws)`: registers WS; closes existing connection for same user (single-session enforcement, `server.ts` uses this to cancel network-drop timers)
- `removeClient(userId)`: deletes from map
- `getUserPresence(userId)`: checks if WS is OPEN → `"online"`, else `"offline"`
- `getOnlineUsers()`: returns keys of clients map
- `getConnectedClientCount()`: returns count of entries

### Notification Methods
- `notifyUser(userId, message)`: sends JSON to specific user's WS if OPEN (used by `CallBillingService` for direct billing updates)
- `notifyBillingWarning(userId, sessionId, remainingBalance, estimatedMinutesLeft)`:
  - Sends `{ type: "callBillingWarning", payload: { sessionId, remainingBalance, estimatedMinutesLeft, timestamp } }`
- `notifyBillingEnd(sessionId, callerId, calleeId)`:
  - Sends `{ type: "callBillingEnd", payload: { sessionId, reason: "insufficient_balance", timestamp } }` to both parties concurrently
- `notifyCallEnded(sessionId, callerId, calleeId, reason = "ended_by_user")`:
  - Sends `{ type: "callEnded", payload: { sessionId, reason, timestamp } }` to both parties concurrently
- `notifyBalanceUpdate(userId, sessionId, newBalance, deducted)`:
  - Sends `{ type: "walletBalanceUpdate", payload: { sessionId, newBalance, deducted, timestamp } }`

### Presence Broadcast
- `broadcastPresenceUpdate(userId, state)`:
  - Broadcasts `{ type: "presenceUpdate", payload: { userId, state, timestamp } }` to ALL connected clients **except** the subject user
  - Logs the number of recipients

---

## CallBillingService

**`server/src/services/CallBillingService.ts`** (421 lines)

### Active Billing Session State
```typescript
interface ActiveBillingSession {
  sessionId: string; callerId: string; calleeId: string;
  callType: "video" | "voice"; ratePerMinute: number;
  companionRatePerMinute: number; startTime: Date; lastBilledAt: Date;
  unbilledFractionalCredits: number;
  unbilledFractionalCompanionCredits: number;
  intervalId: NodeJS.Timeout; totalBilled: number;
}
```

- `activeBillingSessions`: `Map<sessionId, ActiveBillingSession>`
- `completedBillingTotals` / `completedBillingMeta`: stored for 5 min after stop for `getBilledAmount()` queries

### Billing Cycle (10s Interval)

1. `startBilling()` is called on session accept (`sessionRoutes.ts` after accept)
   - Checks for duplicate active billing sessions for same user (stops existing)
   - Verifies caller has sufficient balance for at least 1 minute
   - Sets up `setInterval` every 10 seconds → `billInterval()`
   - Bills the first 10-second chunk immediately
2. `billInterval()`:
   - Calculates elapsed seconds since last bill
   - Accumulates fractional credits (per-second granularity, debits whole credits only)
   - Companion earnings calculated at companion rate
   - Checks current balance before debiting
   - Calls `WalletService.debitCreditsQuiet(callerId, chargeableCredits, calleeId, companionCredits)` — atomic DB transaction
   - Sends WS `walletBalanceUpdate` to caller with new balance and deducted amount
   - If balance < 1 credit → `stopBillingAndEndCall("balance_exhausted")`
   - If remaining minutes ≤ 2 → WS `callBillingWarning` (but > 0)
3. `stopBilling()`:
   - Clears interval
   - Stores total billed and metadata in completed maps (for `getBilledAmount`)
   - Records consolidated wallet transaction with up to 3 retries
   - Cleans up completed maps after 5 minutes

### Events Emitted During Billing

| Event | Trigger | Target |
|---|---|---|
| `walletBalanceUpdate` | Every 10s interval deduction | Caller |
| `callBillingWarning` | When remaining balance < 2 min | Caller |
| `callBillingEnd` | When balance fully exhausted | Both parties |
| `callTypeChanged` | Mid-call voice ↔ video switch (rate change) | Both parties |
| `presenceUpdate` (online) | After billing end cleanup | Broadcast |

---

## Client-Side WebSocket Handler

**`client/src/lib/socket.ts`** (150 lines)

### BillingWebSocket Class
- Wraps native `WebSocket`
- Message dispatch: parses JSON, uses `message.type` as event name, passes `message.payload || message` to listeners
- Auto-reconnect: exponential backoff (2^attempt seconds, max 10s), max 5 attempts
- Simple pub/sub: `on(type, cb)`, `off(type, cb)`, `emit(type, payload)` (internal)

### Singleton
- `billingWs = new BillingWebSocket(getWsUrl())`
- URL resolution: `VITE_WS_URL` env → `wss://api.talkbuddys.com/ws` (prod) → `ws://localhost:3001/ws` (dev)

### Events Listened To (in `useAgoraSignaling.ts:587-592`)
| WS Event | Handler | Maps To |
|---|---|---|
| `incomingCall` | `handleIncomingCall` | `onCallInvitation` |
| `presenceUpdate` | `handlePresenceUpdate` | `onUserOnline` / `onUserOffline` |
| `walletBalanceUpdate` | `handleBalanceUpdate` | `onBalanceUpdate` |
| `callBillingWarning` | `handleBillingWarning` | `onBillingWarning` |
| `callBillingEnd` | `handleBillingEnd` | `onBillingEnd` |
| `callEnded` | `handleCallEnded` | `onCallCanceled` |
| `callTypeChanged` | `handleCallTypeChanged` | `onCallTypeChanged` |

---

## Full Call Lifecycle Flow

```
1. INITIATE
   Caller clicks "call" → POST /api/sessions/create
     └─ Server creates session record in DB
     └─ Server sends WS "incomingCall" to callee (instant)
     └─ Server sends FCM "incoming_call" to callee (background delivery)
   Caller sends RTM "call"(sessionId, callerId, callerName, callType) to callee

2. ACCEPT
   Callee accepts → POST /api/sessions/accept
     └─ Server: setRoomId, acceptSession in DB
     └─ Server starts CallBillingService (10s billing cycles)
     └─ Server sends FCM "call_accepted" to caller
     └─ Server sets presence to "busy" for both parties in DB
     └─ Server broadcasts WS "presenceUpdate"(busy) for both users
   Callee sends RTM "callAccepted"(sessionId, channelName, token, uid, appId, callType) to caller
   Caller joins Agora RTC channel using received tokens
   Both parties: media streaming via Agora RTC

3. ACTIVE CALL (every 10 seconds)
   CallBillingService.billInterval():
     └─ WalletService.debitCreditsQuiet (caller charged, companion credited)
     └─ Server sends WS "walletBalanceUpdate"(newBalance, deducted, sessionId) to caller
     └─ If remaining < 2 min:
         └─ Server sends WS "callBillingWarning"(remainingBalance, estimatedMinutesLeft) to caller
     └─ If balance < 1 credit:
         └─ stopBillingAndEndCall("balance_exhausted")
         └─ Server sends WS "callBillingEnd"(reason: insufficient_balance) to both parties
         └─ Server sets both parties to "online" in DB
         └─ Server broadcasts WS "presenceUpdate"(online) for both users

4. NORMAL END
   POST /api/sessions/end
     └─ Server: endSession, stopBilling, record consolidated transaction
     └─ Server sends FCM "call_ended"(duration) to both parties
     └─ Server sends WS "callEnded" to both parties (via PresenceService.notifyCallEnded)
     └─ Server sets both parties to "online" in DB
     └─ Server broadcasts WS "presenceUpdate"(online) for both users
   One party sends RTM "callEnded"(sessionId) to other party
   Both parties: leave Agora RTC channel, reset call state

5. NETWORK DROP
   WebSocket closes (onclose event)
     └─ Server starts 10-second grace timer
     └─ Server broadcasts "offline" immediately (so other users see disconnection)
   If user reconnects within 10s:
     └─ addClient closes old WS (timer cancelled)
     └─ Call continues
   If 10s timer fires:
     └─ forceEndDueToNetworkDrop()
     └─ Server: endSession
     └─ Server sends WS "callEnded"(reason: network_drop) to both parties
     └─ Server sends FCM "call_ended"(reason: network_drop) to both parties
     └─ Server sets both parties to "online"
     └─ Server broadcasts WS "presenceUpdate"(online) for both users
     └─ Other party sends RTM "callEnded" to dropped user (if RTM still connected)

6. TIMEOUT (no answer)
   Every 30s cleanup interval:
     └─ timeoutStaleSessions(60000) → marks sessions > 60s old as timed_out
     └─ Server sends WS "callTimeout"(sessionId, timestamp) to caller
```

---

## File Reference

| File | Role |
|---|---|
| `server/src/types/index.ts:92-162` | WS type definitions and payload interfaces |
| `server/src/server.ts` | WS server: setup, auth, heartbeat, message routing, admin monitoring push, network-drop handling, stale session cleanup, graceful shutdown |
| `server/src/services/PresenceService.ts` | WS client map, user notification & presence broadcasting, billing notification helpers |
| `server/src/services/CallBillingService.ts` | Real-time billing: 10s interval, fractional credit accumulation, emits `walletBalanceUpdate`, `callBillingWarning`, `callBillingEnd`; consolidated transaction on end |
| `server/src/services/SessionService.ts` | Session lifecycle: create, accept, decline, end, timeoutStaleSessions |
| `server/src/services/MonitoringService.ts` | Admin monitoring data collection and combined stats |
| `server/src/services/NotificationService.ts` | FCM push delivery (firebase-admin) |
| `server/src/routes/sessionRoutes.ts` | HTTP session routes: create (emits WS `incomingCall` + FCM), accept, decline, end |
| `server/src/routes/userRoutes.ts` | User status update (broadcasts WS `presenceUpdate`) |
| `client/src/lib/socket.ts` | `BillingWebSocket` client class: native WS wrapper, auto-reconnect, pub/sub; singleton; `subscribeAdminMonitoring()` |
| `client/src/hooks/useAgoraSignaling.ts` | Agora RTM client + WS event binding: handles all RTM signaling (`call`, `callAccepted`, `callDeclined`, `callEnded`), WS presence/billing events, presence channel subscription |
| `client/src/hooks/useAgora.ts` | Agora RTC client for media streaming (no WS/RTM events) |
| `client/src/pages/Dashboard.tsx` | User dashboard: listens for WS `presenceUpdate`, handles call lifecycle with RTM (`sendCallInvitation`, `sendCallAccepted`, `sendCallDeclined`, `sendCallEnded`) |
| `client/src/pages/CompanionDashboard.tsx` | Companion dashboard: same call lifecycle with RTM |
| `client/src/pages/admin/AppMonitoring.tsx` | Admin monitoring page |
| `client/src/components/call/IncomingCallModal.tsx` | Incoming call UI modal |
| `client/src/components/call/ActiveCallInterface.tsx` | Active call UI with billing display |
| `client/src/components/call/BillingDisplay.tsx` | Call timer, cost display, balance tracking |

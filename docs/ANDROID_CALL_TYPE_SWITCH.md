# Android Changes — Mid-Call Voice ↔ Video Switch

> Backend (server) work is **already done and deployed with this feature**. The Android
> app only needs the client-side changes below. No server/API changes are required.

## 1. New REST endpoint — `POST /api/sessions/switch-call-type`

Authenticated (same as existing `/api/sessions/*` endpoints).

**Request**
```json
{ "sessionId": "<call_session_id>", "callType": "video" }
```
`callType` is `"voice"` or `"video"`. **Only the caller (the paying user) can
call this endpoint** — the companion gets `403 FORBIDDEN`.

**Success (200)**
```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "callType": "video",
    "ratePerMinute": 10,
    "companionRatePerMinute": 5
  }
}
```

**Errors**
- `402` `PAYMENT_REQUIRED` — caller's balance is too low for the new rate
  (message: `Insufficient balance to switch to video. Need 10 coins, have X`).
  Do **not** switch; show the message as a toast.
- `403` `FORBIDDEN` — a companion (non-caller) tried to switch.
- `404` session not found, `409` session not active.

## 2. New WebSocket event — `callTypeChanged`

Sent on the **same billing WebSocket** the app already listens on
(for `walletBalanceUpdate`, `callBillingEnd`, etc.).

**Payload**
```json
{
  "sessionId": "...",
  "callType": "video",
  "ratePerMinute": 10,
  "companionRatePerMinute": 5,
  "timestamp": 1720000000000
}
```

**On receive** (only if `sessionId` matches the current active call):
1. Update the in-call UI to `callType`.
2. If `callType == "video"`: create a camera track (if not already present) and
   **publish** it to the Agora channel. Show local + remote video tiles.
3. If `callType == "voice"`: **unpublish/disable** the camera track. Show the voice UI.
4. Caller side: update the rate shown in the billing display to `ratePerMinute`
   (voice = 4, video = 10).

Both parties receive this event, so the local app updates even when the *other*
side initiated the switch.

## 3. In-call UI — add a switch toggle button (caller side only)

Add a toggle button in the **caller's** call controls. The companion does NOT
get this button (they receive the switch via `callTypeChanged`):
- Current type `voice` → button label "Switch to video"
- Current type `video` → button label "Switch to voice"

On tap:
1. Call `POST /api/sessions/switch-call-type` with the target type.
2. While the request is in flight, disable the button.
3. On success: update the UI + media exactly like the `callTypeChanged` handler
   (step 2), using the response's `ratePerMinute`.
4. On `402`: show the error message as a toast; do not change anything.

## 4. Billing display (caller side only)

The server debits the wallet in real time (every 10s via `walletBalanceUpdate`),
so wallet/balance handling needs **no change**.

For the local "cost so far" estimate, if the app currently computes
`cost = minutes × rate`, make it split at the switch time so the voice portion is
charged at the old rate and the video portion at the new rate. This keeps the
live estimate consistent with what the server actually bills.

Rates (actual charged): voice ₹4/min, video ₹10/min.

## 5. What NOT to change

- No FCM push needed — both users are in an active call, so the WebSocket is live.
- No server-side changes. The server already: settles elapsed time at the old rate
  before switching, rejects the switch if the caller can't afford 1 minute at the
  new rate, persists the new type/rate, and stores rate segments in the final
  transaction for audit.

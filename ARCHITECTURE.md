# TalkBuddys Application Architecture

## 1. System Overview

TalkBuddys is a two-sided platform connecting users with companions for real-time video/voice calls. The system is built on a modern full-stack architecture using Node.js/Express for the backend and React/Vite for the frontend, leveraging Agora for media streaming and Redis/WebSockets for real-time signaling.

## 2. Technology Stack

- **Frontend**: React (Vite), TailwindCSS, ShadcnUI, Lucide Icons.
- **Backend**: Node.js, Express, Better-Auth.
- **Real-time**: native `ws` (WebSocket), Redis (Pub/Sub & Presence).
- **Database**: PostgreSQL (via Drizzle ORM).
- **Media**: Agora Video SDK (Web).
- **Payment**: Razorpay (Integration ready).

## 3. Core Features Implementation Status

Based on code audit of `server/src` and `client/src`:

| Feature | Status | Implementation Details |
| :--- | :--- | :--- |
| **Authentication** | ✅ Implemented | Uses `better-auth` for session management. |
| **Companion Dashboard** | ✅ Implemented | Online/Offline toggle, profile management, earning stats. |
| **User Dashboard** | ✅ Implemented | Companion browsing, filtering, wallet summary. |
| **Video/Voice Calling** | ✅ Implemented | `AgoraTokenService` (Server) + `useAgora` (Client). |
| **Signaling** | ✅ Implemented | WebSocket handling in `server.ts` + `PresenceService`. |
| **Online Status** | ✅ Implemented | Real-time presence stored in Redis, broadcast via WS. |
| **Wallet Schema** | ✅ Implemented | `wallet` and `wallet_transaction` tables defined. |
| **Billing Engine** | ⚠️ Partial | **Gap:** Deducts at *end of call*. No real-time monitoring loop to cut calls on zero balance found in `server.ts`. **Gap:** Call duration currently includes ringing time (`startTime` set at creation). |

## 4. Architecture Details

### 4.1 Backend Architecture (`server/src`)

The backend follows a Service-Oriented Architecture (SOA):

- **`server.ts`**: Entry point. initializes Express app, Redis connection, and the WebSocket server. Handles global middleware (CORS, Rate Limit, Helmet).
- **Services** (`/services`): Contain domain business logic.
    - `AgoraTokenService`: Generates secure specific tokens for channels.
    - `SessionService`: Manages call lifecycle (Create -> Accept -> End).
    - `PresenceService`: Manages Redis-based online status and signaling.
    - `WalletService`: Handles credit transactions.
- **Routes** (`/routes`): REST API controllers that invoke services.

### 4.2 Database Schema (`drizzle-orm`)

Key entities in `schema.ts`:

- **`user` / `profile`**: Stores identity and companion details (rates, tags).
- **`callSession`**: Tracks calls. Key fields: `callerId`, `calleeId`, `startTime`, `endTime`, `cost`, `state` (initiated/active/ended).
- **`wallet`**: Tracks user credit balance (`balance`, `totalCredited`).
- **`walletTransaction`**: Immutable ledger of all financial moves.

### 4.3 Call Flow & Signaling

1.  **Initiation**:
    -   User calls `POST /api/sessions/create`.
    -   Server creates `callSession` (State: `initiated`).
    -   Server sends `call` event via WebSocket to Companion.
2.  **Acceptance**:
    -   Companion clicks "Accept".
    -   Client calls `POST /api/sessions/accept`.
    -   Server generates Agora Channel & Token.
    -   Server updates session to `active`.
    -   Server sends `callAccepted` event to Caller (with Token).
    -   Server returns Token to Companion.
3.  **Media Connection**:
    -   Both clients use `useAgora` hook to join the channel using the received token.
    -   Video/Audio streams flow directly between peers (P2P via Agora SD-RTN).
4.  **Teardown**:
    -   Either party clicks "End Call".
    -   `POST /api/sessions/end` is called.
    -   Server calculates duration and cost.
    -   Server updates `wallet` balances atomically.
    -   Server sends `callEnded` signal to peer to close their UI.

### 4.4 Wallet & Billing Engine

**Current Logic:**
-   **Balance Check**: Performed at call initiation (`Dashboard.tsx` line 331 check and `SessionService` check).
-   **Deduction**: Performed *atomically* inside `SessionService.endSession`.
    -   Calculates `duration = endTime - startTime`.
    -   Calculates `cost = duration * rate`.
    -   Updates User Wallet (`balance - cost`) and Companion Profile (`earnings + cost`).

**Identified Issues:**
1.  **Ringing Charge**: `startTime` is set during `createSession`. `duration` calculation includes the time the phone was ringing.
    -   *Correction needed*: Update `startTime` to `new Date()` inside `acceptSession`.
2.  **No Auto-Cut**: There is no active "monitor" loop running in `server.ts` that checks active calls against user balances every minute.
    -   *Result*: A user with 10 credits can talk for 1 hour; the deduction will fail or result in negative balance at the end.

## 5. API Flow ("How it works")

The API follows a strict RESTful pattern:

-   **Client (`api.ts`)**: Strongly typed methods (e.g., `api.sessions.create`).
-   **Endpoint (`routes/`)**: Validates input using Zod schemas (e.g., `createSessionSchema`).
-   **Service**: Performs DB operations and logic.

### Key Endpoints:
-   `POST /api/sessions/create`: Checks balance, availability, and blocks.
-   `POST /api/sessions/accept`: The pivotal moment where Agora tokens are minted.
-   `GET /api/companions`: Supports filtering by tags, price, language.
-   `GET /api/wallet/summary`: Returns current balance for the UI badge.

## 6. Real-time Infrastructure

-   **WebSocket**:
    -   Used for *Signaling* (Call Ringing, Accept/Decline).
    -   Used for *Presence* (Online/Offline updates).
-   **Redis**:
    -   Used to store ephemeral presence data (SocketID <-> UserID mappings).
    -   Ensures scalability if multiple server instances were used.

---
*Generated by Antigravity*

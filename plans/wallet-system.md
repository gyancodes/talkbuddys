# Wallet System — Architecture Plan

## Overview

Implement a wallet system that converts rupees to wallet credits when users add money through a payment gateway. The system uses a **mock payment gateway** now, designed with a clean interface so Razorpay (or any other provider) can be swapped in later.

**Conversion rate:** 1 INR = 1 credit (configurable via `CREDIT_CONVERSION_RATE` env var)

---

## Current State Analysis

### What exists today
- [`profile.balance`](server/src/db/schema.ts:130) — integer field on the profile table storing user balance
- [`transaction`](server/src/db/schema.ts:175) table — tracks transactions with type, status, referenceId
- [`transaction.routes.ts`](server/src/routes/transaction.routes.ts) — mock recharge endpoint that directly credits balance
- [`Wallet.tsx`](client/src/components/Wallet.tsx) — client component with balance display and preset recharge buttons
- [`api.wallet`](client/src/lib/api.ts:7) — client API layer for wallet operations

### What needs to change
1. **Dedicated `wallet` table** — separate from profile, with proper balance tracking
2. **`wallet_transaction` table** — detailed transaction log with gateway references, rupee amounts, credit amounts, and metadata
3. **Payment gateway abstraction** — interface + mock implementation, ready for Razorpay
4. **Proper order flow** — create order → process payment → verify → credit wallet
5. **Transaction safety** — DB transactions with rollback on failure
6. **Credit conversion logic** — configurable rate applied during verification

---

## Architecture

### Database Schema Changes

```mermaid
erDiagram
    user ||--o| wallet : has
    wallet ||--o{ wallet_transaction : contains
    user ||--o{ transaction : has

    wallet {
        uuid id PK
        text user_id FK
        integer balance
        integer total_credited
        integer total_debited
        timestamp created_at
        timestamp updated_at
    }

    wallet_transaction {
        uuid id PK
        uuid wallet_id FK
        text user_id FK
        text gateway_order_id
        text gateway_payment_id
        real amount_inr
        integer credits
        varchar type
        varchar status
        text description
        jsonb metadata
        timestamp created_at
        timestamp updated_at
    }
```

### Payment Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server API
    participant PG as PaymentGateway
    participant DB as Database

    C->>S: POST /api/wallet/create-order amount=500
    S->>PG: createOrder with amount 500 INR
    PG-->>S: orderId + gateway details
    S->>DB: Insert wallet_transaction status=pending
    S-->>C: orderId + gateway config

    Note over C: User completes payment in UI

    C->>S: POST /api/wallet/verify-payment orderId + paymentId + signature
    S->>PG: verifyPayment with signature
    PG-->>S: verified = true
    S->>DB: BEGIN TRANSACTION
    S->>DB: Update wallet_transaction status=success
    S->>DB: Update wallet.balance += credits
    S->>DB: COMMIT
    S-->>C: success + new balance

    Note over S,DB: If verification fails - rollback and mark transaction as failed
```

---

## File Changes

### Server-side

| File | Action | Description |
|------|--------|-------------|
| [`server/src/db/schema.ts`](server/src/db/schema.ts) | **Modify** | Add `wallet` table, `wallet_transaction` table, `walletTransactionTypeEnum`, `walletTransactionStatusEnum` |
| [`server/src/types/index.ts`](server/src/types/index.ts) | **Modify** | Add `Wallet`, `WalletTransaction`, `CreateOrderRequest`, `VerifyPaymentRequest` types |
| `server/src/services/PaymentGateway.ts` | **Create** | `PaymentGateway` interface + `MockPaymentGateway` class |
| `server/src/services/WalletService.ts` | **Create** | Wallet CRUD, credit conversion, balance operations with DB transactions |
| `server/src/validators/wallet.validators.ts` | **Create** | Zod schemas for create-order and verify-payment requests |
| [`server/src/routes/transaction.routes.ts`](server/src/routes/transaction.routes.ts) | **Rewrite** | New endpoints: `GET /balance`, `POST /create-order`, `POST /verify-payment`, `GET /transactions` |
| [`server/src/config/index.ts`](server/src/config/index.ts) | **Modify** | Add `razorpay` config block and `CREDIT_CONVERSION_RATE` |
| [`server/.env.example`](server/.env.example) | **Modify** | Add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `CREDIT_CONVERSION_RATE` |

### Client-side

| File | Action | Description |
|------|--------|-------------|
| [`client/src/lib/api.ts`](client/src/lib/api.ts) | **Modify** | Update wallet methods: `createOrder`, `verifyPayment`, keep `getBalance` and `getTransactions` |
| [`client/src/components/Wallet.tsx`](client/src/components/Wallet.tsx) | **Modify** | Add payment flow: select amount → create order → simulate payment → verify → show updated balance |

---

## Key Design Decisions

### 1. Separate `wallet` table vs using `profile.balance`
The existing [`profile.balance`](server/src/db/schema.ts:130) field will be **kept for backward compatibility** but the authoritative balance moves to the `wallet` table. The `WalletService` will sync both during transitions.

### 2. PaymentGateway interface
```typescript
interface PaymentGateway {
  createOrder(amount: number, currency: string, receipt: string): Promise<GatewayOrder>
  verifyPayment(orderId: string, paymentId: string, signature: string): Promise<boolean>
}
```
- `MockPaymentGateway` — auto-approves, generates fake order/payment IDs
- `RazorpayGateway` — future implementation using Razorpay SDK

### 3. Credit conversion
- Rate stored in config: `CREDIT_CONVERSION_RATE=1` (1 INR = 1 credit)
- Applied in `WalletService.convertToCredits(amountInr)` — single point of conversion logic
- Stored on each `wallet_transaction` record: both `amount_inr` and `credits` fields

### 4. Transaction safety
- All balance mutations wrapped in Drizzle/pg transactions
- Pattern: `db.transaction(async (tx) => { ... })` with automatic rollback on throw
- Idempotency via `gateway_order_id` uniqueness constraint

### 5. Wallet auto-creation
- Wallet created lazily on first `GET /balance` or `POST /create-order`
- `WalletService.getOrCreateWallet(userId)` handles this

---

## API Endpoints

### `GET /api/wallet/balance`
Returns current wallet balance and credit info.

**Response:**
```json
{
  "balance": 500,
  "totalCredited": 1000,
  "totalDebited": 500
}
```

### `POST /api/wallet/create-order`
Creates a payment order for adding credits.

**Request:**
```json
{ "amount": 500 }
```

**Response:**
```json
{
  "orderId": "order_mock_123",
  "amount": 500,
  "currency": "INR",
  "credits": 500,
  "gatewayConfig": {
    "key": "mock_key",
    "name": "TalkBuddys"
  }
}
```

### `POST /api/wallet/verify-payment`
Verifies payment and credits wallet.

**Request:**
```json
{
  "orderId": "order_mock_123",
  "paymentId": "pay_mock_456",
  "signature": "mock_sig"
}
```

**Response:**
```json
{
  "success": true,
  "credits": 500,
  "newBalance": 1500,
  "transactionId": "uuid"
}
```

### `GET /api/wallet/transactions`
Returns paginated transaction history.

**Response:**
```json
[
  {
    "id": "uuid",
    "type": "credit_purchase",
    "amountInr": 500,
    "credits": 500,
    "status": "success",
    "description": "Added 500 credits",
    "createdAt": "2026-02-18T..."
  }
]
```

---

## Webhook Support for Async Payment Verification

In addition to the synchronous verify-payment endpoint, the system supports a **webhook endpoint** for async payment notifications from the gateway.

### `POST /api/wallet/webhook`
Receives payment event notifications from the payment gateway. This endpoint:
- Does **not** require user authentication (called by gateway servers)
- Validates the webhook signature using `RAZORPAY_WEBHOOK_SECRET`
- Processes `payment.captured` and `payment.failed` events
- Is **idempotent** — re-processing the same event is safe (checks transaction status before updating)

```mermaid
sequenceDiagram
    participant PG as Payment Gateway
    participant S as Server /api/wallet/webhook
    participant DB as Database

    PG->>S: POST webhook event - payment.captured
    S->>S: Verify webhook signature
    S->>DB: Find wallet_transaction by gateway_order_id
    alt Transaction found and still pending
        S->>DB: BEGIN TRANSACTION
        S->>DB: Update wallet_transaction status=success
        S->>DB: Update wallet.balance += credits
        S->>DB: COMMIT
        S-->>PG: 200 OK
    else Already processed or not found
        S-->>PG: 200 OK - already handled
    end
```

**Webhook payload structure - mock format:**
```json
{
  "event": "payment.captured",
  "payload": {
    "payment": {
      "entity": {
        "id": "pay_mock_456",
        "order_id": "order_mock_123",
        "amount": 50000,
        "currency": "INR",
        "status": "captured"
      }
    }
  }
}
```

### Config additions
- `RAZORPAY_WEBHOOK_SECRET` — used to verify webhook signatures
- Mock gateway generates a predictable HMAC for testing

---

## Migration Strategy

1. Add new tables via Drizzle schema changes
2. Run `db:generate` to create migration SQL
3. Run `db:push` or `db:migrate` to apply
4. Existing `profile.balance` remains — `WalletService` creates wallet records for existing users on first access
5. Existing `transaction` table remains for backward compatibility; new flow uses `wallet_transaction`

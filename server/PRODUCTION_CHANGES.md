# TalkBuddys Server — Production Readiness Review & Required Changes

> **Date**: February 17, 2026  
> **Scope**: Full server codebase review (`server/src/**`)  
> **Status**: Development/Prototype → Production  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Review Findings](#2-architecture-review-findings)
3. [Critical Issues (P0 — Must Fix Before Launch)](#3-critical-issues-p0--must-fix-before-launch)
4. [High Priority Issues (P1 — Fix in First Sprint)](#4-high-priority-issues-p1--fix-in-first-sprint)
5. [Medium Priority Issues (P2 — Fix Before Scale)](#5-medium-priority-issues-p2--fix-before-scale)
6. [Low Priority / Enhancements (P3)](#6-low-priority--enhancements-p3)
7. [Detailed Change Specifications](#7-detailed-change-specifications)
8. [Database Schema Recommendations](#8-database-schema-recommendations)
9. [DevOps & Deployment Checklist](#9-devops--deployment-checklist)
10. [Implementation Roadmap](#10-implementation-roadmap)

---

## 1. Executive Summary

The current server codebase is a **solid prototype** with a well-thought-out architecture document. The service separation (Auth, Presence, Session, Token, User) aligns with the architecture spec. However, several critical gaps exist between the current implementation and a production-ready system:

| Category | Current State | Target State |
|---|---|---|
| **Security** | ⚠️ Weak JWT defaults, no input validation | ✅ Strong secrets, Zod validation, CSRF protection |
| **Error Handling** | ⚠️ Generic catch-all, no structured errors | ✅ Error classes, correlation IDs, proper logging |
| **Type Safety** | ⚠️ Heavy use of `any`, no request typing | ✅ Full type coverage, typed middleware |
| **Presence** | ⚠️ In-memory Map, single instance only | ✅ Redis-backed, multi-instance support |
| **Session Management** | ⚠️ No state guards, race conditions | ✅ State machine, atomic transitions |
| **Testing** | ⚠️ Tests hit real Supabase, no mocks | ✅ Full mocking, integration + unit tests |
| **Observability** | ⚠️ Console.log only | ✅ Structured logging (Pino/Winston) |
| **Graceful Shutdown** | ❌ Missing | ✅ Signal handling, connection draining |

---

## 2. Architecture Review Findings

### ✅ What's Good
- **Clean service separation** — Auth, Presence, Session, Token, User services match the architecture doc.
- **WebSocket auth** — Token-based WS authentication is correctly implemented.
- **Rate limiting** — Global rate limiting is in place.
- **Helmet** — Security headers are set via Helmet.
- **Redis reconnect strategy** — Graceful degradation when Redis is down.
- **Session lifecycle** — Create → Accept → End flow is present.
- **Block list check** — Session creation correctly checks block status.

### ⚠️ What Needs Improvement
- Architecture doc mentions "stateless and horizontally scalable" but current `PresenceService` uses an **in-memory Map** — this breaks with >1 server instance.
- Architecture doc mentions "short-lived, server-generated tokens" but token expiry is configurable to 1 hour (`3600s`) — this is too long for media tokens.
- No request body validation anywhere.
- No structured error handling or error codes.
- The `WebSocketMessage` type uses `payload: any` — losing type safety.
- No call rejection/decline flow (only accept/end).
- No call timeout mechanism for unanswered calls.
- The callee never receives their media token after call acceptance (only the accepting user gets it back in the HTTP response — the caller needs it via WebSocket).

---

## 3. Critical Issues (P0 — Must Fix Before Launch)

### 3.1 🔴 JWT Secret Default Fallback
**File**: `src/config/index.ts:9`  
**Issue**: `config.jwt.secret` falls back to `'default-secret-key'` if `JWT_SECRET` env var is missing. In production, if the env var is accidentally omitted, anyone can forge tokens.

**Fix**:
```typescript
// config/index.ts
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && process.env.NODE_ENV === 'production') {
  throw new Error('FATAL: JWT_SECRET environment variable is required in production');
}

export const config = {
  // ...
  jwt: {
    secret: jwtSecret || 'dev-only-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },
};
```

### 3.2 🔴 Config Validation on Startup
**File**: `src/config/index.ts`  
**Issue**: No validation of required environment variables. Server starts silently with empty Supabase keys, empty Video SDK secrets, etc.

**Fix**: Add a `validateConfig()` function that runs at startup and throws if required variables are missing in production.

```typescript
export function validateConfig(): void {
  const required: Record<string, string | undefined> = {
    JWT_SECRET: process.env.JWT_SECRET,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    VIDEO_SDK_SECRET: process.env.VIDEO_SDK_SECRET,
    REDIS_URL: process.env.REDIS_URL,
  };

  if (config.nodeEnv === 'production') {
    const missing = Object.entries(required)
      .filter(([, value]) => !value)
      .map(([key]) => key);

    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
  }
}
```

### 3.3 🔴 Input Validation (Request Body)
**Files**: `src/routes/sessionRoutes.ts`, `src/routes/userRoutes.ts`  
**Issue**: No validation library. `calleeId`, `sessionId` are accepted without type, format, or length checks. Allows injection, malformed data, and unexpected behavior.

**Fix**: Install and use **Zod** for request validation.

```bash
npm install zod
```

```typescript
// src/validators/session.validators.ts
import { z } from 'zod';

export const createSessionSchema = z.object({
  calleeId: z.string().uuid('Invalid callee ID format'),
});

export const acceptSessionSchema = z.object({
  sessionId: z.string().min(1, 'sessionId is required'),
});

export const endSessionSchema = z.object({
  sessionId: z.string().min(1, 'sessionId is required'),
});
```

```typescript
// Usage in route handler
const parsed = createSessionSchema.safeParse(req.body);
if (!parsed.success) {
  return res.status(400).json({
    error: 'Validation Error',
    message: parsed.error.errors[0].message,
    details: parsed.error.errors,
  });
}
const { calleeId } = parsed.data;
```

### 3.4 🔴 Type Safety — Remove `any` Usage
**Files**: Multiple files  
**Issue**: Extensive use of `any` throughout the codebase:
- `authMiddleware.ts:30` → `(req as any).user`
- `sessionRoutes.ts:12,74,150,205,223` → `(req as any).user.id`
- `AuthService.ts:6` → `Promise<any>`
- `TokenService.ts:19` → `: any`
- `types/index.ts:37` → `payload: any`

**Fix**: Create a typed request interface:

```typescript
// src/types/express.d.ts
import { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
```

```typescript
// Update authMiddleware.ts
import { AuthenticatedRequest } from '../types/express.js';

export const authMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  // ...
  req.user = { id: decoded.id, email: decoded.email };
  next();
};
```

### 3.5 🔴 Media Token Delivery to Caller
**File**: `src/routes/sessionRoutes.ts:108-138`  
**Issue**: When the callee accepts a call, media tokens are generated for both parties, but only the **acceptor's token** is returned in the HTTP response. The **caller does not receive their token**. The `notifyCallAccepted` WebSocket message (line 121) does not include the caller's `roomId` or `token`.

**Fix**: Include `roomId` and `callerToken` in the WebSocket notification to the caller:

```typescript
// In PresenceService.notifyCallAccepted():
static async notifyCallAccepted(
  sessionId: string,
  callerId: string,
  calleeId: string,
  roomId: string,
  callerToken: string,
  calleeToken: string,
): Promise<void> {
  // Notify caller with their token
  await this.notifyCaller(callerId, {
    type: 'callAccepted',
    payload: { sessionId, roomId, token: callerToken, timestamp: Date.now() },
  });

  // Notify callee with their token  
  await this.notifyCaller(calleeId, {
    type: 'callAccepted',
    payload: { sessionId, roomId, token: calleeToken, timestamp: Date.now() },
  });

  await this.setUserPresence(callerId, 'busy');
  await this.setUserPresence(calleeId, 'busy');
}
```

### 3.6 🔴 Race Condition — Session State Transitions
**File**: `src/services/SessionService.ts`  
**Issue**: No guard to prevent double-accept or accept-after-end. The `acceptSession` method does not check current state before updating. Two concurrent `POST /sessions/accept` requests could both succeed.

**Fix**: Use atomic state transition with conditional update:

```typescript
static async acceptSession(sessionId: string): Promise<Session> {
  const { data, error } = await supabase
    .from('sessions')
    .update({ state: 'active' })
    .eq('id', sessionId)
    .eq('state', 'initiated')  // ← atomic guard: only transition from 'initiated'
    .select()
    .single();

  if (error || !data) {
    throw new Error('Session cannot be accepted (already active or ended)');
  }

  return data as Session;
}

static async endSession(sessionId: string): Promise<Session> {
  // Similarly, only allow ending from 'initiated' or 'active'
  const { data, error } = await supabase
    .from('sessions')
    .update({ state: 'ended', endTime: new Date() })
    .eq('id', sessionId)
    .in('state', ['initiated', 'active'])  // ← only from valid states
    .select()
    .single();

  if (error || !data) {
    throw new Error('Session cannot be ended (already ended or not found)');
  }

  return data as Session;
}
```

---

## 4. High Priority Issues (P1 — Fix in First Sprint)

### 4.1 🟠 Structured Logging
**Issue**: All logging uses `console.log` and `console.error`. No log levels, no structured format, no correlation IDs.

**Fix**: Use **Pino** for structured logging:

```bash
npm install pino pino-pretty
npm install -D @types/pino
```

```typescript
// src/lib/logger.ts
import pino from 'pino';
import { config } from '../config/index.js';

export const logger = pino({
  level: config.nodeEnv === 'production' ? 'info' : 'debug',
  transport: config.nodeEnv !== 'production' 
    ? { target: 'pino-pretty', options: { colorize: true } } 
    : undefined,
  formatters: {
    level: (label) => ({ level: label }),
  },
  base: { service: 'talkbuddys-server' },
});
```

Replace all `console.log` / `console.error` with `logger.info()` / `logger.error()`.

### 4.2 🟠 Request ID / Correlation ID Middleware
**Issue**: No way to correlate logs across a single request lifecycle.

**Fix**:
```typescript
// src/middleware/requestId.ts
import { randomUUID } from 'crypto';

export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId = req.headers['x-request-id'] as string || randomUUID();
  req.headers['x-request-id'] = requestId;
  res.setHeader('x-request-id', requestId);
  next();
};
```

### 4.3 🟠 Graceful Shutdown
**File**: `src/server.ts`  
**Issue**: No signal handlers for `SIGTERM`/`SIGINT`. On deployment rollout, in-flight requests and WebSocket connections are dropped immediately.

**Fix**:
```typescript
const startServer = async () => {
  // ... existing code ...
  const server = app.listen(config.port, () => { /* ... */ });

  // Graceful shutdown
  const gracefulShutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutdown signal received');

    // Stop accepting new connections
    server.close(async () => {
      logger.info('HTTP server closed');

      // Close all WebSocket connections
      wss.clients.forEach((client) => {
        client.close(1001, 'Server shutting down');
      });

      // Disconnect Redis
      await redisClient.quit();
      logger.info('Redis disconnected');

      process.exit(0);
    });

    // Force shutdown after 30 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
};
```

### 4.4 🟠 Error Classes & Structured Error Responses
**Issue**: All errors return generic `{ error: 'Internal Server Error', message: '...' }`. No error codes, no distinction between client errors and server errors.

**Fix**: Create custom error classes:

```typescript
// src/errors/AppError.ts
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number, code: string, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONFLICT');
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string) {
    super(message, 403, 'FORBIDDEN');
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}
```

```typescript
// Centralized error handler middleware
export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  // Unexpected errors
  logger.error({ err, requestId: req.headers['x-request-id'] }, 'Unhandled error');
  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
};
```

### 4.5 🟠 PresenceService — In-Memory to Redis-Backed
**File**: `src/services/PresenceService.ts`  
**Issue**: `private static clients = new Map<string, WebSocket>()` is server-instance-local. With multiple server instances behind a load balancer, user A connected to instance 1 cannot send a WebSocket message to user B on instance 2.

**Fix** (Short-term for single instance):
Keep the local map for WebSocket references but use Redis as the source of truth for presence state and use Redis Pub/Sub for cross-instance messaging.

```typescript
// For multi-instance support via Redis Pub/Sub:
import { createClient } from 'redis';

export class PresenceService {
  private static clients = new Map<string, WebSocket>(); // local WS refs
  private static subscriber = createClient({ url: config.redis.url });
  private static publisher = createClient({ url: config.redis.url });

  static async init(): Promise<void> {
    await this.subscriber.connect();
    await this.publisher.connect();

    // Subscribe to cross-instance messages
    await this.subscriber.subscribe('ws:messages', (message) => {
      const { targetUserId, data } = JSON.parse(message);
      const client = this.clients.get(targetUserId);
      if (client && client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  static async notifyCaller(userId: string, message: WebSocketMessage): Promise<void> {
    // Try local first
    const client = this.clients.get(userId);
    if (client && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
      return;
    }

    // Publish to Redis for other instances
    await this.publisher.publish('ws:messages', JSON.stringify({
      targetUserId: userId,
      data: JSON.stringify(message),
    }));
  }
}
```

### 4.6 🟠 Redis Presence TTL
**File**: `src/services/PresenceService.ts:21`  
**Issue**: `redisClient.set('presence:userId', state)` has no expiry. If the server crashes or the WebSocket `close` event doesn't fire, the user stays "online" forever in Redis.

**Fix**:
```typescript
static async setUserPresence(userId: string, state: PresenceState): Promise<void> {
  await UserService.updateUserPresence(userId, state);
  if (state === 'offline') {
    await redisClient.del(`presence:${userId}`);
  } else {
    // Auto-expire after 5 minutes; refreshed by heartbeat
    await redisClient.set(`presence:${userId}`, state, { EX: 300 });
  }
}
```

### 4.7 🟠 WebSocket Heartbeat / Ping-Pong
**File**: `src/server.ts:132-134`  
**Issue**: Client sends `ping`, server responds `pong`, but there's no **server-initiated** heartbeat. If a client silently disconnects (e.g., laptop lid closed), the WebSocket stays open until TCP timeout (potentially minutes).

**Fix**:
```typescript
// In WebSocket connection handler
const heartbeatInterval = setInterval(() => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.ping();
  }
}, 30000); // every 30s

const pongTimeout = setTimeout(() => {
  ws.terminate(); // force close stale connection
}, 35000);

ws.on('pong', () => {
  clearTimeout(pongTimeout);
});

ws.on('close', () => {
  clearInterval(heartbeatInterval);
  clearTimeout(pongTimeout);
  PresenceService.removeClient(userId);
});
```

### 4.8 🟠 Call Decline & Timeout Flow
**Issue**: The architecture only supports accept and end. There's no way for a callee to **decline** a call, and there's no **timeout** for unanswered calls. A session can stay in `initiated` state forever.

**Fix**: Add decline route and auto-timeout:

```typescript
// New route: POST /sessions/decline
router.post('/decline', authMiddleware, async (req: AuthenticatedRequest, res: Response) => {
  const { sessionId } = req.body;
  // Transition from 'initiated' → 'declined'
  // Notify caller via WebSocket
});

// Auto-timeout job (runs every 30s)
setInterval(async () => {
  const cutoff = new Date(Date.now() - 60000); // 60s timeout
  const { data: stale } = await supabase
    .from('sessions')
    .update({ state: 'timeout' })
    .eq('state', 'initiated')
    .lt('startTime', cutoff.toISOString())
    .select();

  for (const session of stale || []) {
    await PresenceService.notifyCaller(session.callerId, {
      type: 'callTimeout',
      payload: { sessionId: session.id, timestamp: Date.now() },
    });
  }
}, 30000);
```

---

## 5. Medium Priority Issues (P2 — Fix Before Scale)

### 5.1 🟡 CORS Configuration
**File**: `src/server.ts:17-20`  
**Issue**: `corsOrigin` is a single string. Production may need multiple origins (e.g., `app.talkbuddys.com`, `www.talkbuddys.com`).

**Fix**:
```typescript
app.use(cors({
  origin: config.corsOrigin.split(',').map(o => o.trim()),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));
```

### 5.2 🟡 Rate Limiting — Per-Route
**File**: `src/server.ts:23-27`  
**Issue**: Global rate limit of 100 requests per 15 minutes is too restrictive for browsing users but too lenient for auth/session creation.

**Fix**: Apply different limits per route group:
```typescript
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }); // 10 attempts per 15m
const apiLimiter = rateLimit({ windowMs: 1 * 60 * 1000, max: 60 });   // 60 req/min for general API
const sessionLimiter = rateLimit({ windowMs: 1 * 60 * 1000, max: 10 }); // 10 session ops/min

app.use('/api/auth', authLimiter);
app.use('/api/sessions', sessionLimiter);
app.use('/api', apiLimiter);
```

### 5.3 🟡 Session ID Generation — Predictability
**File**: `src/services/SessionService.ts:7`  
**Issue**: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}` — `Date.now()` reveals server timing, `Math.random()` is not cryptographically secure.

**Fix**: Use `crypto.randomUUID()`:
```typescript
import { randomUUID } from 'crypto';

static async createSession(callerId: string, calleeId: string): Promise<Session> {
  const sessionId = randomUUID();
  // ...
}
```

### 5.4 🟡 Room ID Generation — Same Issue
**File**: `src/services/TokenService.ts:6`  
**Issue**: Same predictability problem as session IDs.

**Fix**: `const roomId = randomUUID();`

### 5.5 🟡 Media Token Expiry — Too Long
**File**: `src/services/TokenService.ts:13`  
**Issue**: Default media token expiry is 3600 seconds (1 hour). Architecture doc says "short-lived". Media tokens should be 5-10 minutes max and refreshable.

**Fix**: Default to 600 seconds (10 minutes), add a token refresh endpoint.

### 5.6 🟡 Missing Callee Active Session Check
**File**: `src/routes/sessionRoutes.ts:31-38`  
**Issue**: Only the **caller's** active session is checked before creating a new call. The **callee** might also be in an active call already.

**Fix**:
```typescript
// Check BOTH users for active sessions
const callerActive = await SessionService.getActiveSessionForUser(callerId);
if (callerActive) {
  return res.status(409).json({ error: 'Conflict', message: 'You are already in an active call' });
}

const calleeActive = await SessionService.getActiveSessionForUser(calleeId);
if (calleeActive) {
  return res.status(409).json({ error: 'Conflict', message: 'Callee is currently in another call' });
}
```

### 5.7 🟡 Database Column Naming Convention
**Files**: `src/types/index.ts`, `src/services/SessionService.ts`  
**Issue**: TypeScript types use camelCase (`callerId`, `calleeId`, `startTime`) but Supabase/Postgres convention is snake_case (`caller_id`, `callee_id`, `start_time`). The current code assumes they match, which likely causes silent data mapping issues.

**Fix**: Either:
1. Use snake_case in the Supabase table and add a mapping layer, or  
2. Configure Supabase with camelCase columns (non-standard but simpler).

Recommended: Use snake_case in DB and map in service layer:
```typescript
// Mapper utility
export function mapSessionFromDb(row: any): Session {
  return {
    id: row.id,
    callerId: row.caller_id,
    calleeId: row.callee_id,
    state: row.state,
    roomId: row.room_id,
    startTime: row.start_time ? new Date(row.start_time) : undefined,
    endTime: row.end_time ? new Date(row.end_time) : undefined,
    duration: row.duration,
  };
}
```

### 5.8 🟡 Self-Call Prevention
**File**: `src/routes/sessionRoutes.ts:10-69`  
**Issue**: No check to prevent a user from calling themselves.

**Fix**:
```typescript
if (callerId === calleeId) {
  return res.status(400).json({ error: 'Bad Request', message: 'Cannot call yourself' });
}
```

---

## 6. Low Priority / Enhancements (P3)

### 6.1 🔵 Call History Endpoint
Add `GET /api/sessions/history` to return past calls for the authenticated user, with pagination.

### 6.2 🔵 User Profile Update Endpoint
Add `PUT /api/users/me` to allow users to update their profile (bio, avatar, tags).

### 6.3 🔵 Block/Unblock Endpoints
Add `POST /api/users/:userId/block` and `DELETE /api/users/:userId/block`.

### 6.4 🔵 API Versioning
Prefix all routes with `/api/v1/` to support future breaking changes.

### 6.5 🔵 OpenAPI / Swagger Documentation
Add `swagger-jsdoc` + `swagger-ui-express` for auto-generated API docs.

### 6.6 🔵 Health Check Enhancements
Current health check only returns `{ success: true }`. Add dependency checks:
```typescript
app.get('/api/health', async (req, res) => {
  const redisHealthy = await redisClient.ping().then(() => true).catch(() => false);
  
  res.json({
    success: true,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    dependencies: {
      redis: redisHealthy ? 'healthy' : 'unhealthy',
    },
  });
});
```

### 6.7 🔵 Supabase Client — Use Service Role Key Correctly
**File**: `src/lib/supabase.ts`  
**Issue**: The Supabase client is initialized with `serviceRoleKey` which bypasses Row Level Security. This is correct for server-to-server operations but should be explicit. Consider creating two clients:
```typescript
export const supabaseAdmin = createClient(config.supabase.url, config.supabase.serviceRoleKey);
export const supabaseAnon = createClient(config.supabase.url, config.supabase.anonKey);
```

### 6.8 🔵 WebSocket Message Types — Expand
Current WebSocket types: `join | leave | call | callAccepted | callEnded | presence`.  
Add: `callDeclined | callTimeout | error | reconnect | ping | pong`.

### 6.9 🔵 Connection Limiting per User
Allow only 1 WebSocket connection per user. If a user connects from a second tab/device, close the old connection.

```typescript
static addClient(userId: string, ws: WebSocket): void {
  const existing = this.clients.get(userId);
  if (existing && existing.readyState === WebSocket.OPEN) {
    existing.close(4000, 'Replaced by new connection');
  }
  this.clients.set(userId, ws);
  this.setUserPresence(userId, 'online');
}
```

---

## 7. Detailed Change Specifications

### 7.1 New Files to Create

| File | Purpose |
|---|---|
| `src/lib/logger.ts` | Pino-based structured logger |
| `src/errors/AppError.ts` | Custom error classes |
| `src/middleware/requestId.ts` | Correlation ID middleware |
| `src/middleware/validate.ts` | Zod validation middleware factory |
| `src/validators/session.validators.ts` | Session route schemas |
| `src/validators/user.validators.ts` | User route schemas |
| `src/types/express.d.ts` | Typed request interface |
| `src/utils/mappers.ts` | DB row → TypeScript type mappers |

### 7.2 Files to Modify

| File | Changes |
|---|---|
| `src/config/index.ts` | Add startup validation, remove unsafe defaults |
| `src/server.ts` | Add graceful shutdown, request ID middleware, structured logging, heartbeat |
| `src/middleware/authMiddleware.ts` | Use typed request, use logger, throw `UnauthorizedError` |
| `src/services/AuthService.ts` | Return typed result, stronger error handling |
| `src/services/PresenceService.ts` | Redis TTL, Redis Pub/Sub, connection limiting |
| `src/services/SessionService.ts` | Atomic state transitions, `crypto.randomUUID()`, state guards |
| `src/services/TokenService.ts` | `crypto.randomUUID()`, shorter token expiry |
| `src/services/UserService.ts` | DB mapping, error handling |
| `src/routes/sessionRoutes.ts` | Zod validation, typed request, self-call check, callee busy check, decline route |
| `src/routes/userRoutes.ts` | Zod validation, typed request |
| `src/types/index.ts` | Expand types, remove `any` |
| `package.json` | Add `zod`, `pino`, `pino-pretty` |

### 7.3 New Dependencies

```json
{
  "dependencies": {
    "zod": "^3.22.0",
    "pino": "^8.15.0",
    "pino-pretty": "^10.2.0"
  },
  "devDependencies": {
    "@types/ws": "^8.5.5"
  }
}
```

---

## 8. Database Schema Recommendations

The current code implies the following tables. Here is the recommended production schema:

### `users` table
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT,
  bio TEXT,
  tags TEXT[] DEFAULT '{}',
  price_voice INTEGER DEFAULT 0,
  price_video INTEGER DEFAULT 0,
  rating NUMERIC(2,1) DEFAULT 0.0,
  verified BOOLEAN DEFAULT FALSE,
  balance INTEGER DEFAULT 0,
  presence_state TEXT DEFAULT 'offline' CHECK (presence_state IN ('online', 'busy', 'offline')),
  is_online BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_is_online ON users(is_online) WHERE is_online = TRUE;
CREATE INDEX idx_users_presence_state ON users(presence_state);
```

### `sessions` table
```sql
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_id UUID NOT NULL REFERENCES users(id),
  callee_id UUID NOT NULL REFERENCES users(id),
  state TEXT NOT NULL DEFAULT 'initiated' 
    CHECK (state IN ('initiated', 'active', 'ended', 'declined', 'timeout')),
  room_id TEXT,
  call_type TEXT DEFAULT 'voice' CHECK (call_type IN ('voice', 'video')),
  start_time TIMESTAMPTZ DEFAULT NOW(),
  end_time TIMESTAMPTZ,
  duration INTEGER, -- seconds
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT different_users CHECK (caller_id != callee_id)
);

CREATE INDEX idx_sessions_caller ON sessions(caller_id);
CREATE INDEX idx_sessions_callee ON sessions(callee_id);
CREATE INDEX idx_sessions_active ON sessions(state) WHERE state IN ('initiated', 'active');
```

### `blocks` table
```sql
CREATE TABLE blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES users(id),
  blocked_id UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(blocker_id, blocked_id),
  CONSTRAINT no_self_block CHECK (blocker_id != blocked_id)
);

CREATE INDEX idx_blocks_blocker ON blocks(blocker_id);
CREATE INDEX idx_blocks_blocked ON blocks(blocked_id);
```

---

## 9. DevOps & Deployment Checklist

### Environment Variables — Production
```env
# REQUIRED (server won't start without these):
NODE_ENV=production
PORT=3001
JWT_SECRET=<64-character-random-string>
JWT_EXPIRES_IN=1h
CORS_ORIGIN=https://app.talkbuddys.com
REDIS_URL=redis://<user>:<password>@<host>:6379
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_ANON_KEY=<key>
SUPABASE_SERVICE_ROLE_KEY=<key>
VIDEO_SDK_API_KEY=<key>
VIDEO_SDK_SECRET=<key>
VIDEO_SDK_TOKEN_EXPIRY=600

# OPTIONAL:
LOG_LEVEL=info
```

### Docker
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

ENV NODE_ENV=production
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3001/api/health || exit 1

CMD ["node", "dist/server.js"]
```

### CI/CD Pipeline (Key Steps)
1. `npm ci`
2. `npm run lint` (add ESLint to server)
3. `npm run test:run`
4. `npm run build`
5. Docker build & push
6. Deploy with zero-downtime rolling update

---

## 10. Implementation Roadmap

### Sprint 1 — Security & Stability (Week 1)
- [ ] P0: Config validation & remove default JWT secret
- [ ] P0: Input validation with Zod
- [ ] P0: Remove all `any` types
- [ ] P0: Fix media token delivery to caller
- [ ] P0: Atomic session state transitions
- [ ] P1: Structured logging (Pino)
- [ ] P1: Graceful shutdown
- [ ] P1: Custom error classes

### Sprint 2 — Reliability & Scale Prep (Week 2)
- [ ] P1: Request ID middleware
- [ ] P1: Redis Pub/Sub for cross-instance WebSocket
- [ ] P1: Redis presence TTL + heartbeat
- [ ] P1: Call decline & timeout flow
- [ ] P2: Per-route rate limiting
- [ ] P2: Self-call prevention
- [ ] P2: Callee busy check

### Sprint 3 — Polish & Features (Week 3)
- [ ] P2: Cryptographic ID generation
- [ ] P2: DB column naming alignment
- [ ] P2: Media token expiry tuning
- [ ] P3: Call history endpoint
- [ ] P3: User profile update
- [ ] P3: Block/unblock endpoints
- [ ] P3: API versioning
- [ ] P3: Health check enhancements

### Sprint 4 — DevOps & Launch (Week 4)
- [ ] Docker setup
- [ ] CI/CD pipeline
- [ ] Monitoring & alerting
- [ ] Load testing
- [ ] Security audit
- [ ] API documentation

---

## Summary

The architecture is **well-designed** and the prototype demonstrates a clear understanding of the call flow. The primary gaps are:

1. **Security hardening** — secret management, input validation, type safety
2. **Reliability** — atomic operations, graceful shutdown, heartbeats
3. **Scalability** — Redis Pub/Sub for multi-instance, presence TTL
4. **Observability** — structured logging, correlation IDs
5. **Missing flows** — call decline, call timeout, token delivery to caller

Addressing the P0 and P1 items first will get the server to a **production-safe** state. P2 and P3 items ensure it's **production-ready at scale**.

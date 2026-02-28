# TalkBuddys Codebase Architecture

## Overview

TalkBuddys is a voice and video calling platform that connects users with companions for paid conversations. The application follows a modern full-stack architecture with a React frontend and Express.js backend, utilizing PostgreSQL for persistence and Redis for real-time presence tracking.

---

## Tech Stack

### Backend (Server)
| Technology | Purpose |
|------------|---------|
| **Node.js + Express 5** | HTTP server and REST API |
| **TypeScript** | Type safety across the codebase |
| **PostgreSQL** | Primary database |
| **Drizzle ORM** | Type-safe database queries |
| **Redis** | Presence tracking and caching |
| **WebSocket (ws)** | Real-time bidirectional communication |
| **Better Auth** | Authentication system |
| **Pino** | Structured logging |
| **Zod** | Input validation |
| **Video SDK** | Video/voice call infrastructure |

### Frontend (Client)
| Technology | Purpose |
|------------|---------|
| **React 19** | UI framework |
| **Vite 7** | Build tool and dev server |
| **TypeScript** | Type safety |
| **TanStack Router** | File-based routing |
| **TanStack Query** | Server state management |
| **Tailwind CSS 4** | Styling |
| **Radix UI** | Accessible UI primitives |
| **Better Auth Client** | Authentication |

---

## Project Structure

```
talkbuddys/
|-- client/                    # Frontend React application
|   |-- src/
|   |   |-- components/       # React components
|   |   |   |-- landing/       # Landing page components
|   |   |   |-- ui/            # Reusable UI primitives
|   |   |-- hooks/             # Custom React hooks
|   |   |-- lib/               # Utilities and API clients
|   |   |-- pages/             # Route-level page components
|   |   |-- router/            # Route definitions
|   |   |-- main.tsx           # Application entry point
|   |-- public/                # Static assets
|   |-- package.json
|
|-- server/                    # Backend Express application
|   |-- src/
|   |   |-- config/            # Environment configuration
|   |   |-- db/                # Database schema definitions
|   |   |-- errors/            # Custom error classes
|   |   |-- lib/               # Core utilities
|   |   |   |-- auth.ts        # Better Auth setup
|   |   |   |-- db.ts          # Drizzle ORM instance
|   |   |   |-- logger.ts      # Pino logger
|   |   |   |-- redis.ts       # Redis client
|   |   |-- middleware/        # Express middleware
|   |   |-- routes/            # API route handlers
|   |   |-- services/          # Business logic layer
|   |   |-- tests/             # Test files
|   |   |-- types/             # TypeScript type definitions
|   |   |-- validators/        # Zod validation schemas
|   |   |-- server.ts          # Server entry point
|   |-- drizzle/               # Database migrations
|   |-- package.json
|
|-- .gitignore
```

---

## Entry Points

### Backend Entry Point
[`server/src/server.ts`](server/src/server.ts:1)

The server entry point:
1. Validates configuration on startup
2. Sets up security middleware (Helmet, CORS)
3. Configures rate limiting
4. Mounts API routes
5. Creates WebSocket server
6. Implements graceful shutdown handling

### Frontend Entry Point
[`client/src/main.tsx`](client/src/main.tsx:1)

The client entry point:
1. Mounts React application to DOM
2. Sets up TanStack Query provider
3. Configures router provider
4. Wraps app in tooltip and toast providers

---

## Database Schema

Location: [`server/src/db/schema.ts`](server/src/db/schema.ts:1)

### Core Tables

```mermaid
erDiagram
    user ||--o{ session : has
    user ||--o{ account : has
    user ||--o| profile : has
    user ||--o{ callSession : initiates
    user ||--o{ transaction : has
    user ||--o{ review : writes
    user ||--o{ block : creates
    
    user {
        text id PK
        text name
        text email UK
        boolean email_verified
        text image
        user_role_enum role
        timestamp created_at
        timestamp updated_at
    }
    
    profile {
        text user_id PK
        text bio
        text avatar
        text gender
        text[] languages
        text[] interests
        integer price_voice
        integer price_video
        real rating
        integer balance
        boolean is_online
        presence_state_enum presence_state
    }
    
    callSession {
        uuid id PK
        text caller_id FK
        text callee_id FK
        session_state_enum state
        call_type_enum call_type
        text room_id
        timestamp start_time
        timestamp end_time
        integer duration
        real cost
    }
    
    transaction {
        uuid id PK
        text user_id FK
        real amount
        transaction_type_enum type
        transaction_status_enum status
        text reference_id
    }
```

### Enums
- **presence_state**: online, busy, offline
- **session_state**: initiated, active, ended, declined, timeout
- **call_type**: voice, video
- **user_role**: user, companion, admin
- **transaction_type**: credit_recharge, debit_call, payout, bonus
- **transaction_status**: pending, success, failed
- **verification_status**: pending, approved, rejected

---

## API Routes

Location: [`server/src/routes/`](server/src/routes/)

| Route | File | Purpose |
|-------|------|---------|
| `/api/auth/*` | Better Auth | Authentication endpoints |
| `/api/sessions/*` | [`sessionRoutes.ts`](server/src/routes/sessionRoutes.ts:1) | Call session management |
| `/api/users/*` | [`userRoutes.ts`](server/src/routes/userRoutes.ts:1) | User profile operations |
| `/api/wallet/*` | [`transaction.routes.ts`](server/src/routes/transaction.routes.ts:1) | Balance and transactions |
| `/api/companions/*` | [`companion.routes.ts`](server/src/routes/companion.routes.ts:1) | Companion search and profiles |
| `/api/admin/*` | [`admin.routes.ts`](server/src/routes/admin.routes.ts:1) | Admin dashboard operations |

### Session Endpoints
- `POST /api/sessions/create` - Initiate a new call
- `POST /api/sessions/accept` - Accept incoming call
- `POST /api/sessions/decline` - Decline incoming call
- `POST /api/sessions/end` - End active call
- `GET /api/sessions/active` - Get user's active session
- `GET /api/sessions/:sessionId` - Get session details

---

## Service Layer

Location: [`server/src/services/`](server/src/services/)

### SessionService
[`server/src/services/SessionService.ts`](server/src/services/SessionService.ts:1)

Handles call session lifecycle:
- Create, accept, decline, end sessions
- Atomic state transitions (prevents race conditions)
- Calculate call duration and cost
- Timeout stale sessions

### PresenceService
[`server/src/services/PresenceService.ts`](server/src/services/PresenceService.ts:1)

Manages real-time user presence:
- WebSocket client registry (in-memory Map)
- Redis presence tracking with TTL
- Broadcast presence updates
- Notify users of incoming calls

### UserService
[`server/src/services/UserService.ts`](server/src/services/UserService.ts:1)

User-related operations:
- Profile CRUD operations
- Balance management
- Block list checking

### TokenService
[`server/src/services/TokenService.ts`](server/src/services/TokenService.ts:1)

Video SDK token management:
- Generate room IDs
- Create authentication tokens for video calls

---

## WebSocket Architecture

The WebSocket server runs on the same port as the HTTP server at `/ws` path.

### Connection Flow
```mermaid
sequenceDiagram
    participant Client
    participant WSS as WebSocket Server
    participant Auth as Better Auth
    participant Redis
    
    Client->>WSS: WebSocket upgrade request
    WSS->>Auth: Validate session from cookies
    Auth-->>WSS: Session user or null
    alt Invalid session
        WSS->>Client: Close with 4001 Unauthorized
    else Valid session
        WSS->>Redis: Set presence online with TTL
        WSS->>Client: Connection accepted
        loop Every 30 seconds
            WSS->>Client: ping
            Client->>WSS: pong
            WSS->>Redis: Refresh presence TTL
        end
    end
```

### Message Types
| Type | Direction | Purpose |
|------|-----------|---------|
| `call` | Server->Client | Incoming call notification |
| `callAccepted` | Server->Client | Call accepted with room token |
| `callDeclined` | Server->Client | Call declined notification |
| `callEnded` | Server->Client | Call terminated |
| `callTimeout` | Server->Client | Session timed out |
| `presence` | Server->Client | User presence update |
| `ping/pong` | Bidirectional | Heartbeat |

---

## Authentication Flow

Uses **Better Auth** for session-based authentication.

### Backend Setup
[`server/src/lib/auth.ts`](server/src/lib/auth.ts:1)

```typescript
// Better Auth configuration
- Database adapter: Drizzle ORM
- Session storage: PostgreSQL
- Email/password authentication
- Cookie-based sessions
```

### Frontend Client
[`client/src/lib/auth.ts`](client/src/lib/auth.ts:1)

```typescript
// Better Auth React client
- useSession() hook for auth state
- signIn(), signUp(), signOut() methods
- Automatic cookie handling
```

---

## Configuration

Location: [`server/src/config/index.ts`](server/src/config/index.ts:1)

### Environment Variables
| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | 3001 | Server port |
| `NODE_ENV` | No | development | Environment |
| `CORS_ORIGIN` | No | http://localhost:5173 | Allowed origins |
| `DATABASE_URL` | Yes | - | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Yes | - | Session encryption key |
| `BETTER_AUTH_URL` | No | http://localhost:3001 | Base URL for auth |
| `REDIS_URL` | No | redis://localhost:6379 | Redis connection |
| `VIDEO_SDK_API_KEY` | Yes | - | Video SDK API key |
| `VIDEO_SDK_SECRET` | Yes | - | Video SDK secret |

---

## Middleware Stack

Location: [`server/src/middleware/`](server/src/middleware/)

| Middleware | File | Purpose |
|-----------|------|---------|
| `requestIdMiddleware` | [`requestId.ts`](server/src/middleware/requestId.ts:1) | Generate unique request IDs |
| `authMiddleware` | [`authMiddleware.ts`](server/src/middleware/authMiddleware.ts:1) | Validate session and attach user |
| `validate` | [`validate.ts`](server/src/middleware/validate.ts:1) | Zod schema validation |
| `errorHandler` | [`errorHandler.ts`](server/src/middleware/errorHandler.ts:1) | Centralized error handling |

### Request Processing Pipeline
```mermaid
flowchart LR
    Request --> Helmet
    Helmet --> CORS
    CORS --> JSONParser
    JSONParser --> RequestID
    RequestID --> PinoHTTP
    PinoHTTP --> RateLimit
    RateLimit --> Auth
    Auth --> RouteHandler
    RouteHandler --> ErrorHandler
    ErrorHandler --> Response
```

---

## Frontend Architecture

### Routing
Uses TanStack Router with defined routes in [`client/src/router/index.tsx`](client/src/router/index.tsx:1):

| Path | Component | Description |
|------|-----------|-------------|
| `/` | Home | Landing page |
| `/login` | AuthPage | Login form |
| `/signup` | AuthPage | Registration form |
| `/dashboard` | Dashboard | User dashboard |
| `/companion` | CompanionDashboard | Companion dashboard |
| `/admin` | AdminDashboard | Admin panel |
| `/*` | NotFound | 404 page |

### State Management
- **Server State**: TanStack Query ([`client/src/lib/queryClient.ts`](client/src/lib/queryClient.ts:1))
- **URL State**: TanStack Router
- **Local State**: React useState/useReducer

### API Client
[`client/src/lib/api.ts`](client/src/lib/api.ts:1) provides typed API methods:
- `api.wallet.*` - Balance, recharge, transactions
- `api.companions.*` - Search, get details
- `api.user.*` - Profile updates

---

## Key Patterns and Conventions

### 1. Service Layer Pattern
Business logic is encapsulated in service classes with static methods:
```typescript
export class SessionService {
  static async createSession(...) { }
  static async acceptSession(...) { }
}
```

### 2. Atomic State Transitions
Session state changes use database-level atomicity:
```typescript
// Only updates if state is 'initiated'
.update(callSession)
.set({ state: 'active' })
.where(and(
  eq(callSession.id, sessionId),
  eq(callSession.state, 'initiated')
))
```

### 3. Type-Safe Database Queries
Drizzle ORM provides full TypeScript inference:
```typescript
const rows = await db.select().from(callSession).where(eq(callSession.id, id));
// rows is fully typed
```

### 4. Structured Logging
Pino logger with request context:
```typescript
logger.info({ userId, sessionId }, 'Session created');
```

### 5. Validation with Zod
Request validation schemas in [`server/src/validators/`](server/src/validators/):
```typescript
export const createSessionSchema = z.object({
  body: z.object({
    calleeId: z.string().uuid(),
    callType: z.enum(['voice', 'video']).optional(),
  }),
});
```

### 6. Error Handling
Centralized error handler with custom AppError class:
```typescript
throw new AppError('NOT_FOUND', 'Session not found', 404);
```

---

## Getting Started for Developers

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis 6+

### Setup Steps

1. **Clone and install dependencies**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

2. **Configure environment**
   ```bash
   cp server/.env.example server/.env
   # Edit .env with your database and service credentials
   ```

3. **Run database migrations**
   ```bash
   cd server
   npm run db:push
   ```

4. **Start development servers**
   ```bash
   # Terminal 1 - Backend
   cd server && npm run dev
   
   # Terminal 2 - Frontend
   cd client && npm run dev
   ```

### Development Commands

| Command | Location | Purpose |
|---------|----------|---------|
| `npm run dev` | Both | Start development server |
| `npm run build` | Both | Build for production |
| `npm test` | Server | Run tests |
| `npm run db:studio` | Server | Open Drizzle Studio |
| `npm run lint` | Client | Run ESLint |

---

## Architecture Diagram

```mermaid
flowchart TB
    subgraph Client
        Browser[Browser]
        React[React App]
        TanStack[TanStack Router/Query]
    end
    
    subgraph Server
        Express[Express Server]
        WS[WebSocket Server]
        Auth[Better Auth]
        Services[Service Layer]
        Middleware[Middleware Stack]
    end
    
    subgraph Data
        PostgreSQL[(PostgreSQL)]
        Redis[(Redis)]
    end
    
    subgraph External
        VideoSDK[Video SDK]
    end
    
    Browser --> React
    React --> TanStack
    TanStack -->|HTTP| Express
    TanStack -->|WS| WS
    Express --> Middleware
    Middleware --> Auth
    Auth --> Services
    Services --> PostgreSQL
    Services --> Redis
    WS --> Auth
    WS --> Redis
    Services -->|Token Generation| VideoSDK
```

---

## Critical Files to Understand

1. **[`server/src/server.ts`](server/src/server.ts:1)** - Server initialization, WebSocket setup, graceful shutdown
2. **[`server/src/db/schema.ts`](server/src/db/schema.ts:1)** - All database tables and relationships
3. **[`server/src/config/index.ts`](server/src/config/index.ts:1)** - Configuration and environment handling
4. **[`server/src/services/SessionService.ts`](server/src/services/SessionService.ts:1)** - Core business logic for calls
5. **[`server/src/services/PresenceService.ts`](server/src/services/PresenceService.ts:1)** - Real-time presence system
6. **[`client/src/router/index.tsx`](client/src/router/index.tsx:1)** - Frontend routing structure
7. **[`client/src/lib/api.ts`](client/src/lib/api.ts:1)** - Frontend API client

---

## Common Development Tasks

### Adding a New API Endpoint
1. Create route handler in `server/src/routes/`
2. Create validation schema in `server/src/validators/`
3. Add business logic in `server/src/services/`
4. Mount router in `server/src/server.ts`
5. Add frontend API method in `client/src/lib/api.ts`

### Adding a New Database Table
1. Define table in `server/src/db/schema.ts`
2. Run `npm run db:generate` to create migration
3. Run `npm run db:migrate` to apply
4. Update TypeScript types in `server/src/types/`

### Adding a New Frontend Page
1. Create component in `client/src/pages/`
2. Add route in `client/src/router/index.tsx`
3. Add navigation link where appropriate
# TalkBuddys Server

Backend server for TalkBuddys - a web-based 1:1 voice and video calling application.

## Architecture Overview

The backend follows a microservices architecture with clear separation of concerns:

### Components

1. **API Gateway** - Single entry point for all API requests with JWT validation and rate limiting
2. **Auth Service** - Handles authentication and user identity verification using Supabase Auth
3. **User Service** - Manages user profiles, discovery, and block lists
4. **Presence Service** - Tracks online/offline/busy states using WebSockets and Redis
5. **Session Service** - Manages call lifecycle (initiated → active → ended)
6. **Token Service** - Generates secure media access tokens and room IDs
7. **Data Layer** - Supabase Postgres for persistent storage, Redis for real-time cache

## Features

- **User Authentication**: JWT-based authentication with Supabase integration
- **Real-time Presence**: WebSocket-based presence tracking with Redis
- **Session Management**: Call lifecycle tracking and state transitions
- **Token Generation**: Short-lived, scoped media tokens for secure SDK access
- **Rate Limiting**: API rate limiting to prevent abuse
- **Security**: CORS configuration, helmet security headers, token validation

## Prerequisites

- Node.js 18+
- Redis server
- Supabase account and project
- npm or yarn

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file from `.env.example`:
```bash
cp .env.example .env
```

3. Fill in the required environment variables:
- `PORT`: Server port (default: 3001)
- `NODE_ENV`: Environment (development/production)
- `CORS_ORIGIN`: Frontend origin for CORS
- `JWT_SECRET`: Secret key for JWT token generation
- `REDIS_URL`: Redis connection URL
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Supabase credentials
- `VIDEO_SDK_API_KEY`, `VIDEO_SDK_SECRET`: Voice/Video SDK credentials

4. Start the server:
```bash
# Development mode with hot reload
npm run dev

# Production build
npm run build
npm start
```

## API Endpoints

### Sessions

- `POST /api/sessions/create` - Create a new call session
- `POST /api/sessions/accept` - Accept an incoming call
- `POST /api/sessions/end` - End an active call
- `GET /api/sessions/active` - Get active call for user
- `GET /api/sessions/:sessionId` - Get session details

### Users

- `GET /api/users/me` - Get current user profile
- `GET /api/users/check-email?email=...` - Check if an email is already registered (public, rate-limited)
- `GET /api/users` - Get list of online users
- `GET /api/users/:userId` - Get user profile
- `GET /api/users/:userId/presence` - Get user presence state

### Health Check

- `GET /api/health` - Server health status

## WebSocket Connection

WebSocket endpoint: `ws://localhost:3001/ws?token={JWT_TOKEN}`

### Message Types

1. **call** - Incoming call notification
2. **callAccepted** - Call acceptance notification
3. **callEnded** - Call termination notification
4. **presence** - User presence state update
5. **ping/pong** - Connection keep-alive

## Database Structure

### Tables

1. **users** - User profiles with presence state
2. **sessions** - Call session metadata
3. **blocks** - User block lists
4. **call_history** - Call recording and history

## Security Considerations

- Media tokens are generated server-side only
- Tokens are short-lived and scoped to specific user/room
- JWT validation on every backend request
- Rate limiting at API Gateway
- CORS configuration to restrict origins
- Helmet security headers enabled

## Scalability

- Backend services are stateless and horizontally scalable
- Redis handles real-time presence efficiently
- Media scaling is offloaded to the SDK provider
- API Gateway supports rate limiting and traffic shaping

## Development

### Running Tests

```bash
npm run test
```

### Project Structure

```
src/
├── config/            # Configuration management
├── lib/              # External service integration (Redis, Supabase)
├── services/         # Core business logic
│   ├── AuthService.ts
│   ├── UserService.ts
│   ├── PresenceService.ts
│   ├── SessionService.ts
│   └── TokenService.ts
├── middleware/       # Express middleware
├── routes/          # API routes
├── types/           # TypeScript type definitions
├── tests/           # Tests
└── server.ts        # Entry point
```

## License

MIT

# TalkBuddys Platform

TalkBuddys is a real-time companion platform enabling users to connect with companions through audio and video calls. The platform features a built-in wallet system, real-time presence tracking, and an integrated payment gateway.

## Project Structure

The repository is organized as a monorepo-style structure:

- **/client**: React frontend built with Vite.
- **/server**: Node.js back-end service using Express and Drizzle ORM.
- **/drizzle**: Database migrations and schema definitions.

## Core Technology Stack

### Backend
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Better Auth (with Drizzle adapter)
- **Real-time**: WebSockets (ws) for presence and billing
- **Logging**: Pino for structured logging

### Frontend
- **Framework**: React.js with TypeScript
- **Build Tool**: Vite
- **State Management**: React Context / Hooks
- **Styling**: Tailwind CSS
- **Authentication**: Better Auth Client

### Infrastructure & Services
- **Video/Audio**: Agora SDK
- **Payments**: Razorpay Integration (supports test/mock modes)
- **Database Hosting**: Designed for PostgreSQL (Neon/Render/Railway)

## Getting Started

### Prerequisites
- Node.js 18 or higher
- PostgreSQL instance (local or hosted)

### 1. Repository Setup
Clone the repository and install dependencies in both the client and server directories:

```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Environment Configuration

#### Server Setup (server/.env)
Create a `.env` file in the `server` directory with the following variables:

```env
PORT=3001
NODE_ENV=development
DATABASE_URL=your_postgresql_url
BETTER_AUTH_SECRET=your_32_char_secret
BETTER_AUTH_URL=http://localhost:3001
CORS_ORIGIN=http://localhost:5173
AGORA_APP_ID=your_agora_id
AGORA_APP_CERTIFICATE=your_agora_certificate
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

#### Client Setup (client/.env)
Create a `.env` file in the `client` directory:

```env
VITE_API_URL=http://localhost:3001
VITE_AGORA_APP_ID=your_agora_id
```

### 3. Database Migration
Synchronize your database schema using Drizzle Kit:

```bash
cd server
npx drizzle-kit push
```

### 4. Running the Application
Start both services in development mode:

```bash
# In server directory
npm run dev

# In client directory
npm run dev
```

The server will be available at `http://localhost:3001` and the client at `http://localhost:5173`.

## Architecture Overview

### Authentication Flow
The system utilizes Better Auth for secure session management. Authenticated requests are handled via the `authMiddleware` which populates the user context.

### Real-time Interaction
- **Presence Service**: Tracks online/offline status of users and companions via WebSockets.
- **Billing Service**: Orchestrates the balance deduction during active calls.
- **Session Management**: Handles the lifecycle of a call (Initiated -> Active -> Ended).

### Payment & Wallet
Users recharge their wallet via Razorpay. The `PaymentGateway` factory manages the transition between `MockPaymentGateway` (for sandbox/development) and `RazorpayGateway` (for production/test keys).

## Development Guidelines

- **Type Safety**: New features must include appropriate TypeScript types in `server/src/types/index.ts`.
- **Error Handling**: Use the centralized `AppError` class for operational errors.
- **Logging**: Use the `logger.info()` or `logger.error()` methods instead of `console.log`.
- **Database Changes**: Modify `server/src/db/schema.ts` and use `npx drizzle-kit push` for development or `npx drizzle-kit generate` for migrations.

## Support
For technical issues or configuration help, refer to the internal `DEPLOYMENT.md` for production-specific requirements.

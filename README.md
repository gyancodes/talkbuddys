# TalkBuddys

TalkBuddys is a marketplace for paid, one-to-one conversations. A caller finds an available companion, adds prepaid credits and starts a voice or video call. The platform meters the conversation, records the caller's charge and tracks the companion's earnings. AI tools were used throughout product design and development. The conversations themselves take place between people.

## Who uses it

| Role | Main workflow | Web entry point |
| --- | --- | --- |
| Caller | Create an account, browse companions, top up a wallet, place calls and review call history | `/dashboard` |
| Companion | Apply for verification, manage a profile and availability, answer calls, track earnings and request a payout | `/companion` |
| Admin | Review applications and reports, manage accounts and payouts, inspect revenue and monitor service health | `/admin`, or the root of the admin subdomain |

Public pages cover payment terms, privacy, community guidelines, safety and account deletion requests. The web app and API live in this repository. The mobile integration guides describe how a separate mobile client can use the same backend. [Web routes](client/src/router/index.tsx) · [Mobile call integration](docs/ANDROID_CALL_TYPE_SWITCH.md)

## How a call works

1. **Sign in and find a companion.** Better Auth manages email/password sessions. The signup flow includes email verification codes. A companion controls availability, and the platform tracks online, busy and offline states. Signing in again triggers revocation of earlier sessions for that account.
2. **Fund the call.** The backend creates a Razorpay order in INR. After checkout, the backend verifies the payment signature and records the credit purchase. The wallet also has a webhook for payment events. The default conversion is one credit per INR, with configurable recharge limits of INR 50 to INR 50,000.
3. **Start and answer.** Creating a call records an `initiated` session and notifies the companion. Acceptance moves the session to `active` and issues Agora credentials for the participants. Declining or letting the invitation expire leads to `declined` or `timeout`. Billing starts on acceptance and requires at least one minute of credit at the applicable rate.
4. **Talk and change modes.** Agora RTC carries the audio and video. Agora RTM handles browser signaling. The application's WebSocket carries server events such as balance changes and presence updates. Firebase Cloud Messaging (FCM) delivers call notifications to registered devices. Only the paying caller can change an active call's mode. The backend records a new rate segment when the mode changes.
5. **Settle the call.** The billing service calculates charges from elapsed seconds and updates balances on a 10-second cycle, carrying fractional credits between ticks. Low balance triggers a warning, and insufficient funds can end the call. The caller sees one consolidated debit in wallet history. Companions can request withdrawals against their balance, subject to the configured minimum.

### Pricing

All values below are credits per minute. The code defines separate rates for the promotional display, the caller's debit and the companion's earnings. For example, two full minutes of voice followed by one full minute of video amount to **18 caller credits** and **8 companion credits** at the default rates. [Rate definitions](server/src/constants/callRates.ts) · [Billing logic](server/src/services/CallBillingService.ts) · [Payment policy page](client/src/pages/legal/PaymentPolicy.tsx)

| Call mode | Promotional display | Caller debit | Companion earnings |
| --- | ---: | ---: | ---: |
| Voice | 1 | 4 | 1.5 |
| Video | 5 | 10 | 5 |

## System architecture

| Layer | Implementation and responsibility |
| --- | --- |
| Web client | React 19 and TypeScript, built with Vite. TanStack Router handles navigation, TanStack Query manages server data, and Tailwind CSS styles the interface. |
| HTTP API | Node.js and Express 5 handle authentication, profiles, calls, wallets and administration. Routes validate inputs with Zod and delegate business logic to services. |
| Storage | PostgreSQL stores accounts, sessions, profiles, calls and financial records. Drizzle defines the schema and tracks SQL migrations. Cloudflare R2 serves uploaded avatars. |
| Live connections | Express and the WebSocket server share a port. PostgreSQL stores companion availability. The Node process holds socket connections, active billing timers and disconnect timers in memory. Redis is not required by the current server. |
| External services | Agora provides media and signaling, Razorpay handles checkout, Resend or SMTP delivers account email, Firebase sends push notifications, and Databuddy supports analytics. |

### Where to find the code

| Location | Start here for |
| --- | --- |
| [Client pages](client/src/pages) and [hooks](client/src/hooks) | Caller, companion and admin screens, Agora integration and availability |
| [Client libraries](client/src/lib) | HTTP requests, authentication, socket events and host selection |
| [Server entry point](server/src/server.ts) | Middleware order, mounted routes, WebSocket handling, timeouts and startup |
| [Routes](server/src/routes), [validators](server/src/validators) and [services](server/src/services) | Request contracts, permissions and business logic |
| [Database schema](server/src/db/schema) and [migrations](server/drizzle) | Persistent tables, relationships, state enums and schema history |
| [Server tests](server/src/tests) | Authentication, call rates, session service behavior and basic checks |

### Data model

A user has an identity, login sessions and a profile. A call session links a caller to a companion and records its mode, state, duration and cost. Wallet records hold balances and transactions for purchases, call debits, payouts, bonuses and refunds. A payout request has its own processing status so admins can follow it through settlement. Reviews connect feedback to users and optionally a call. Verification documents, moderation reports, deletion requests, push registrations, admin settings and audit logs support the operational workflows. [Schema definitions](server/src/db/schema)

## Run locally

Use Node.js 22.12 or later in the 22.x line, npm and a PostgreSQL database dedicated to development. The client and server have separate lockfiles and install commands. Run the following in PowerShell from the repository root.

**1. Install the server and prepare its environment.**

```powershell
Set-Location server
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `server/.env`. Set `DATABASE_URL` to your development database, for example `postgresql://USER:PASSWORD@localhost:5432/talkbuddys`. Set `BETTER_AUTH_SECRET` to a randomly generated secret. For local use, set `BETTER_AUTH_URL=http://localhost:3001`, `APP_BASE_URL=http://localhost:5173` and `CORS_ORIGIN=http://localhost:5173`. Configure email to complete signup and password recovery. Add the credentials for any other workflows you plan to exercise.

**2. Apply the database migrations and start the API** from the same server terminal.

```powershell
npm run db:migrate
npm run dev
```

**3. Start the web app** from a second terminal at the repository root.

```powershell
Set-Location client
npm ci --legacy-peer-deps
npm run dev
```

Open `http://localhost:5173`, or the address Vite prints. Vite proxies `/api` and `/ws` to port 3001. If Vite selects another port, include that origin in the auth and CORS configuration. Open `http://localhost:3001/api/health` for process uptime and `http://localhost:3001/api/docs` for the bundled API reference. The server logs the result of a separate PostgreSQL startup check.

### Configuration reference

| Feature | Settings |
| --- | --- |
| Database and auth | `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `APP_BASE_URL`, `CORS_ORIGIN`. Set `COOKIE_DOMAIN` when sharing sessions across deployed subdomains. |
| API and client routing | Server `PORT` defaults to 3001. Use `VITE_API_URL` for an explicit API origin and `VITE_WS_URL` for a full socket URL ending in `/ws`. Vite variables are public build-time values. |
| Calling | Set `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE`. Agora token lifetime defaults to 3,600 seconds. Production startup also requires the legacy `VIDEO_SDK_API_KEY` and `VIDEO_SDK_SECRET`. |
| Wallet | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. Use test credentials during local checkout. `CREDIT_CONVERSION_RATE`, `MIN_RECHARGE_AMOUNT` and `MAX_RECHARGE_AMOUNT` control top-ups. |
| Email | Supply `RESEND_API_KEY` and `RESEND_FROM_EMAIL`, or configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and sender settings. Use a verified sender with Resend in production. |
| Push | Use `FIREBASE_SERVICE_ACCOUNT_PATH` or the `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` combination. |
| Avatars | Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` and `R2_PUBLIC_URL`. Uploaded avatars must be reachable at that public URL. |
| Observability | `LOG_LEVEL`, `LOG_SLOW_REQUEST_MS` and `LOG_HTTP_IGNORE` control logging. `DATABUDDY_API_KEY` configures server analytics and `DATABUDDY_DISABLED` can disable them. |

Keep provider secrets in the server environment. The configuration module defines defaults and production startup requirements. [Server configuration](server/src/config/index.ts) · [Environment template](server/.env.example)

## API and event reference

| Path | Purpose |
| --- | --- |
| `/api/auth`, `/api/users` | Sign-in and reset flows, signup verification codes, current user, profile, avatar, availability and RTM token |
| `/api/companions` | Companion applications, listings and profile details |
| `/api/sessions` | POST to `/create`, `/accept`, `/decline`, `/switch-call-type`, `/refresh-token` or `/end`. GET `/active`, `/history` or `/:sessionId` to read state. |
| `/api/wallet` | Balance and summary, checkout order creation, payment verification, webhook, transaction history and withdrawals |
| `/api/reviews`, `/api/reports`, `/api/deletion-request` | Feedback, moderation and account deletion requests |
| `/api/push`, `/api/admin` | Device push registration and administrative operations |
| `/ws` | Authenticated connection for live server updates. The app exposes a separate subscription for monitoring. |

Use the [OpenAPI file](server/openapi.yml) for request examples and the [mounted route implementations](server/src/routes) for current behavior. For client integration, see the [event catalog](docs/events-architecture.md), [FCM payload reference](docs/FCM_PAYLOADS.md) and [push delivery guide](docs/fcm-server.md).

## Testing and release

| Working directory | Command | Purpose |
| --- | --- | --- |
| `client` | `npm run lint` | Run ESLint |
| `client` | `npm run build` | Type-check and produce the static site in `client/dist` |
| `server` | `npm run test:run` | Run Vitest once. Use a migrated test database for database-backed session tests. |
| `server` | `npm run build` | Compile the TypeScript server into `server/dist` |
| `server` | `npm run db:generate` | Generate a migration after editing the schema. Review the SQL before applying it. |
| `server` | `npm run db:migrate` | Apply checked-in migrations to the configured database |
| `server` | `npm start` | Run the compiled server |

**Manual end-to-end check.** Use two separate browser profiles with a caller and an available companion. Top up the caller with a Razorpay test payment. Place a voice call, accept it, switch to video and end the call. Compare the session history, caller debit and companion earnings with the time spent in each mode. Repeat with a declined call to check that billing starts only on acceptance. Exercise device push separately with a registered mobile device.

**Deployment.** Serve `client/dist` as a single-page app with deep-link rewrites. The checked-in Vercel configuration forwards API traffic to `api.talkbuddys.com`. Set the intended API and socket destinations for each environment. Run the backend as a long-lived Node process behind HTTPS with WebSocket upgrades enabled, apply migrations to the target PostgreSQL database and include `server/docs` with the API deployment. Configure Razorpay to deliver signed events to `/api/wallet/webhook`. [Client deployment configuration](client/vercel.json)

## Operations and known limits

- **Call recovery.** During an active call, a dropped application socket starts a 10-second reconnect grace period before the server attempts to end the call. A cleanup task checks every 30 seconds for unanswered sessions older than 60 seconds.
- **Restart and scaling behavior.** Active billing timers and socket connections belong to one Node process. Restarting that process loses the in-memory state. Running multiple API instances requires a strategy for shared event delivery and a single billing owner per call.
- **Payment reconciliation.** If checkout succeeds and the balance stays unchanged, trace the order ID through the pending wallet transaction, the verification response and the webhook log. The current server registers the JSON parser before the raw webhook parser. That can change the bytes used for signature verification. Verify delivery using a signed test event before enabling live payments.
- **Access control.** Public signup accepts caller and companion roles. Administrative HTTP routes use server-side middleware. Review monitoring subscription authorization separately before exposing operational metrics. The server applies request IDs, security headers and rate limits to relevant HTTP routes.
- **Analytics.** Admin reporting includes call volume, duration, peak hours and revenue from successful credit purchases. The default reporting window is 30 days. The metric named retention divides distinct callers during the window by total registered users. Interpret it as caller participation, rather than a returning-user cohort measure. [Analytics queries](server/src/services/AdminAnalyticsService.ts)
- **Diagnosing failures.** For a healthy HTTP response with failing account requests, inspect the database preflight and migration state. For sign-in loops, compare the browser origin, trusted origins, cookie domain and HTTPS settings. For a call that rings without media, check microphone or camera permission and Agora credentials. For missing live balance updates, check the application's WebSocket connection independently of media playback.

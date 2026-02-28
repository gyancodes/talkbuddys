# TalkBuddys Admin Dashboard — Architecture Plan

## Current State Analysis

The existing admin implementation is minimal:
- **Server**: [`server/src/routes/admin.routes.ts`](server/src/routes/admin.routes.ts:1) — Only 2 endpoints: `GET /api/admin/verifications` and `POST /api/admin/verify/:userId`
- **Client**: [`client/src/pages/AdminDashboard.tsx`](client/src/pages/AdminDashboard.tsx:1) — Basic 3-tab layout (Overview with hardcoded stats, Verifications list, placeholder Users tab)
- **Auth**: [`server/src/lib/auth.ts`](server/src/lib/auth.ts:1) — Better Auth with `role` field on user (`user | companion | admin`)
- **Schema**: [`server/src/db/schema.ts`](server/src/db/schema.ts:1) — Has `userRoleEnum` with `user | companion | admin`, no audit log table, no admin settings table

> **Note:** Only the `admin` role is used for admin access. There is no `super_admin` role — all admins have equal privileges.

---

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Client [Admin Frontend]
        AdminLayout[Admin Layout + Sidebar]
        UserMgmt[User Management]
        CompMgmt[Companion Management]
        RevMgmt[Revenue Management]
        VerifSys[Verification System]
        Analytics[Analytics Dashboard]
        Monitoring[App Monitoring]
        AdminAPI[Admin API Client]
    end

    subgraph Server [Admin Backend]
        AdminRoutes[Admin API Routes]
        AdminMiddleware[Admin Auth Middleware]
        AuditMiddleware[Audit Log Middleware]
        AdminService[AdminService]
        AnalyticsService[AdminAnalyticsService]
        MonitoringService[MonitoringService]
    end

    subgraph Database [PostgreSQL]
        AuditLog[audit_log table]
        AdminSettings[admin_settings table]
        VerifDocs[verification_document table]
        Payouts[payout table]
        ExistingTables[Existing tables: user, profile, callSession, transaction, wallet...]
    end

    AdminLayout --> UserMgmt
    AdminLayout --> CompMgmt
    AdminLayout --> RevMgmt
    AdminLayout --> VerifSys
    AdminLayout --> Analytics
    AdminLayout --> Monitoring

    UserMgmt --> AdminAPI
    CompMgmt --> AdminAPI
    RevMgmt --> AdminAPI
    VerifSys --> AdminAPI
    Analytics --> AdminAPI
    Monitoring --> AdminAPI

    AdminAPI --> AdminRoutes
    AdminRoutes --> AdminMiddleware
    AdminMiddleware --> AuditMiddleware
    AuditMiddleware --> AdminService
    AuditMiddleware --> AnalyticsService
    AuditMiddleware --> MonitoringService

    AdminService --> ExistingTables
    AdminService --> AuditLog
    AdminService --> AdminSettings
    AdminService --> VerifDocs
    AdminService --> Payouts
    AnalyticsService --> ExistingTables
    MonitoringService --> ExistingTables
```

---

## Phase 1: Database Schema Changes

### 1.1 Keep existing `userRoleEnum`

The existing [`userRoleEnum`](server/src/db/schema.ts:29) already has `admin` — no changes needed:

```
user_role: user | companion | admin
```

### 1.2 Add `user_status` enum and column

Add account status tracking to the [`user`](server/src/db/schema.ts:63) table:

```
user_status_enum: active | suspended | banned
```

Add `status` column to `user` table with default `active`.

### 1.3 New Table: `audit_log`

Tracks all admin actions for compliance and debugging.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| admin_id | text FK -> user.id | Admin who performed action |
| action | text | Action type: user_ban, user_unban, verify_approve, etc. |
| target_type | text | Entity type: user, companion, transaction, etc. |
| target_id | text | ID of the affected entity |
| details | jsonb | Additional context/metadata |
| ip_address | text | Admin IP address |
| created_at | timestamp | When action occurred |

### 1.4 New Table: `verification_document`

Stores document references for companion verification.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| user_id | text FK -> user.id | Companion user |
| document_type | text | id_front, id_back, selfie, background_check |
| document_url | text | Storage URL/path |
| status | verification_status | pending, approved, rejected |
| reviewed_by | text FK -> user.id | Admin who reviewed |
| review_notes | text | Rejection reason or notes |
| expires_at | timestamp | Document expiration |
| created_at | timestamp | Upload time |
| updated_at | timestamp | Last update |

### 1.5 New Table: `payout`

Tracks companion payouts separately from wallet transactions.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| companion_id | text FK -> user.id | Companion receiving payout |
| amount | real | Payout amount in INR |
| status | payout_status_enum | pending, processing, completed, failed |
| payment_method | text | bank_transfer, upi, etc. |
| payment_details | jsonb | Bank account info, UPI ID, etc. |
| processed_by | text FK -> user.id | Admin who processed |
| processed_at | timestamp | When processed |
| reference_id | text | External payment reference |
| created_at | timestamp | When created |

### 1.6 New Table: `admin_settings`

Global configuration for commission rates, fees, etc.

| Column | Type | Description |
|--------|------|-------------|
| id | uuid PK | Auto-generated |
| key | text UNIQUE | Setting key: commission_rate, min_payout, etc. |
| value | jsonb | Setting value |
| updated_by | text FK -> user.id | Last admin to update |
| updated_at | timestamp | Last update |

### 1.7 Schema ER Diagram (New Tables)

```mermaid
erDiagram
    user ||--o{ audit_log : triggers
    user ||--o{ verification_document : uploads
    user ||--o{ payout : receives
    
    audit_log {
        uuid id PK
        text admin_id FK
        text action
        text target_type
        text target_id
        jsonb details
        text ip_address
        timestamp created_at
    }
    
    verification_document {
        uuid id PK
        text user_id FK
        text document_type
        text document_url
        text status
        text reviewed_by FK
        text review_notes
        timestamp expires_at
        timestamp created_at
        timestamp updated_at
    }
    
    payout {
        uuid id PK
        text companion_id FK
        real amount
        text status
        text payment_method
        jsonb payment_details
        text processed_by FK
        timestamp processed_at
        text reference_id
        timestamp created_at
    }
    
    admin_settings {
        uuid id PK
        text key UK
        jsonb value
        text updated_by FK
        timestamp updated_at
    }
```

---

## Phase 2: Server-Side Service Layer

### 2.1 `AdminService` (new file: `server/src/services/AdminService.ts`)

Static methods for admin operations:

**User Management:**
- `listUsers(filters)` — Paginated user list with search, role filter, status filter, date range
- `getUserDetail(userId)` — Full user detail with profile, session history, transactions, activity
- `banUser(userId, adminId, reason)` — Set user status to banned + audit log
- `unbanUser(userId, adminId)` — Restore user status + audit log
- `suspendUser(userId, adminId, reason, until)` — Temporary suspension
- `resetPassword(userId, adminId)` — Trigger password reset
- `assignRole(userId, adminId, newRole)` — Change user role
- `getUserActivityLog(userId)` — Get audit trail for a user

**Companion Management:**
- `listCompanions(filters)` — Paginated companion list with verification, rating, earnings filters
- `getCompanionDetail(companionId)` — Full companion detail with performance metrics
- `updateCompanionProfile(companionId, adminId, data)` — Admin edit companion profile
- `getCompanionMetrics(companionId)` — Total sessions, avg rating, response time, completion rate

**Verification:**
- `getPendingVerifications(filters)` — Queue with pagination
- `reviewVerification(docId, adminId, status, notes)` — Approve/reject document
- `getVerificationHistory(userId)` — Full verification audit trail

**Revenue:**
- `getRevenueOverview(period)` — Revenue breakdown by period
- `getTransactionHistory(filters)` — All transactions with filters
- `getRefunds(filters)` — Refund management

**Payouts:**
- `getPendingPayouts()` — List pending companion payouts
- `processPayout(payoutId, adminId)` — Mark payout as processing/completed
- `schedulePayout(companionId, amount, adminId)` — Create new payout

**Settings:**
- `getSettings()` — All admin settings
- `updateSetting(key, value, adminId)` — Update a setting

### 2.2 `AdminAnalyticsService` (new file: `server/src/services/AdminAnalyticsService.ts`)

**Dashboard Metrics:**
- `getKeyMetrics()` — Total users, active users, companions, sessions, revenue, avg session duration
- `getUserGrowth(period)` — Registration counts by day/week/month
- `getSessionAnalytics(period)` — Sessions over time, duration distribution, peak hours
- `getRevenueAnalytics(period)` — Revenue trends, projections
- `getGeographicDistribution()` — Users by country/city
- `getCompanionLeaderboard(metric, limit)` — Top companions by rating/sessions/earnings
- `getRetentionAnalysis(period)` — User retention and churn rates

### 2.3 `MonitoringService` (new file: `server/src/services/MonitoringService.ts`)

**Real-time Metrics:**
- `getActiveUsersCount()` — From Redis presence data
- `getActiveCompanionsCount()` — From Redis presence data
- `getWebSocketStats()` — Connection count from PresenceService
- `getServerHealth()` — API response times, error rates (from pino logs or in-memory counters)
- `getDatabaseStatus()` — Connection pool stats from pg
- `getRedisStatus()` — Cache hit/miss ratio, memory usage
- `getRecentErrors(limit)` — Recent error logs
- `getSystemUptime()` — Process uptime, last restart

---

## Phase 3: Server-Side Admin API Routes

Restructure [`server/src/routes/admin.routes.ts`](server/src/routes/admin.routes.ts:1) into a modular route system:

### File Structure
```
server/src/routes/admin/
├── index.ts              # Main router, mounts sub-routers
├── users.routes.ts       # User management endpoints
├── companions.routes.ts  # Companion management endpoints
├── revenue.routes.ts     # Revenue & transaction endpoints
├── verification.routes.ts # Verification system endpoints
├── analytics.routes.ts   # Analytics dashboard endpoints
├── monitoring.routes.ts  # App monitoring endpoints
├── settings.routes.ts    # Admin settings endpoints
└── export.routes.ts      # Report export endpoints
```

### API Endpoints

#### Users (`/api/admin/users`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | List users with pagination, search, filters |
| GET | `/:id` | Get user detail |
| POST | `/:id/ban` | Ban user |
| POST | `/:id/unban` | Unban user |
| POST | `/:id/suspend` | Suspend user |
| POST | `/:id/reset-password` | Reset user password |
| PUT | `/:id/role` | Assign role |
| GET | `/:id/sessions` | Get user session history |
| GET | `/:id/transactions` | Get user transaction history |
| GET | `/:id/activity` | Get user activity log |

#### Companions (`/api/admin/companions`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | List companions with filters |
| GET | `/:id` | Get companion detail with metrics |
| PUT | `/:id/profile` | Update companion profile |
| GET | `/:id/metrics` | Get companion performance metrics |
| GET | `/:id/payouts` | Get companion payout history |

#### Revenue (`/api/admin/revenue`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/overview` | Revenue dashboard data |
| GET | `/transactions` | Transaction history with filters |
| GET | `/by-companion` | Revenue grouped by companion |
| GET | `/by-service` | Revenue grouped by service type |
| GET | `/refunds` | Refund list |
| POST | `/refunds/:id/process` | Process a refund |

#### Payouts (`/api/admin/payouts`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | List all payouts with status filter |
| GET | `/pending` | Pending payouts |
| POST | `/:id/process` | Process a payout |
| POST | `/schedule` | Schedule a new payout |

#### Verification (`/api/admin/verification`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/pending` | Pending verification queue |
| GET | `/documents/:id` | Get document detail with preview |
| POST | `/documents/:id/review` | Approve/reject document |
| GET | `/history/:userId` | Verification history for user |

#### Analytics (`/api/admin/analytics`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/metrics` | Key metrics cards |
| GET | `/user-growth` | User registration trends |
| GET | `/sessions` | Session analytics |
| GET | `/revenue` | Revenue trends |
| GET | `/geographic` | Geographic distribution |
| GET | `/leaderboard` | Companion leaderboard |
| GET | `/retention` | Retention analysis |

#### Monitoring (`/api/admin/monitoring`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/realtime` | Active users/companions count |
| GET | `/websocket` | WebSocket stats |
| GET | `/health` | Server health metrics |
| GET | `/database` | Database status |
| GET | `/redis` | Redis status |
| GET | `/errors` | Recent error logs |
| GET | `/uptime` | System uptime |

#### Settings (`/api/admin/settings`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | Get all settings |
| PUT | `/:key` | Update a setting |

#### Export (`/api/admin/export`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/users` | Export users CSV |
| GET | `/transactions` | Export transactions CSV |
| GET | `/revenue-report` | Export revenue report CSV/PDF |
| GET | `/companions` | Export companions CSV |

---

## Phase 4: Admin Middleware Enhancements

### 4.1 Admin Auth Middleware

Refactor [`requireAdmin`](server/src/routes/admin.routes.ts:11) into a reusable middleware in its own file. All admins have equal privileges:

```typescript
// Single admin role — all admins have full access
const requireAdmin = async (req, res, next) => { ... }
```

### 4.2 Audit Log Middleware

Automatically log admin actions:

```typescript
const auditLog = (action: string, targetType: string) => {
  return async (req, res, next) => {
    // After response, log the action
    res.on('finish', () => {
      if (res.statusCode < 400) {
        AdminService.createAuditLog({
          adminId: req.user.id,
          action,
          targetType,
          targetId: req.params.id,
          details: req.body,
          ipAddress: req.ip,
        });
      }
    });
    next();
  };
};
```

### 4.3 Update Express Type Definitions

Extend [`AuthenticatedUser`](server/src/types/express.d.ts:3) to include `role`:

```typescript
export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: 'user' | 'companion' | 'admin';
}
```

---

## Phase 5: Client-Side Admin Layout

### 5.1 File Structure

```
client/src/
├── pages/admin/
│   ├── AdminLayout.tsx          # Layout with sidebar + header
│   ├── AdminOverview.tsx        # Main dashboard with key metrics
│   ├── UserManagement.tsx       # User listing page
│   ├── UserDetail.tsx           # User detail page
│   ├── CompanionManagement.tsx  # Companion listing page
│   ├── CompanionDetail.tsx      # Companion detail page
│   ├── RevenueManagement.tsx    # Revenue dashboard
│   ├── TransactionHistory.tsx   # Transaction listing
│   ├── PayoutManagement.tsx     # Payout management
│   ├── VerificationQueue.tsx    # Verification queue
│   ├── AnalyticsDashboard.tsx   # Analytics with charts
│   ├── AppMonitoring.tsx        # Real-time monitoring
│   └── AdminSettings.tsx        # Settings page
├── components/admin/
│   ├── AdminSidebar.tsx         # Sidebar navigation
│   ├── AdminHeader.tsx          # Top header with user info
│   ├── DataTable.tsx            # Reusable data table with sort/filter/pagination
│   ├── MetricCard.tsx           # Key metric display card
│   ├── StatusBadge.tsx          # Status indicator badge
│   ├── DateRangePicker.tsx      # Date range filter
│   ├── ExportButton.tsx         # CSV/PDF export trigger
│   ├── charts/
│   │   ├── LineChart.tsx        # Revenue/growth line charts
│   │   ├── BarChart.tsx         # Session/distribution bar charts
│   │   ├── PieChart.tsx         # Distribution pie charts
│   │   ├── AreaChart.tsx        # Area charts for trends
│   │   └── HeatMap.tsx          # Peak hours heatmap
│   └── modals/
│       ├── BanUserModal.tsx     # Ban confirmation with reason
│       ├── SuspendUserModal.tsx # Suspend with duration
│       ├── VerifyDocModal.tsx   # Document review modal
│       ├── ProcessPayoutModal.tsx # Payout processing
│       └── RefundModal.tsx      # Refund processing
```

### 5.2 Sidebar Navigation Structure

```mermaid
flowchart TD
    Sidebar[Admin Sidebar]
    Sidebar --> Overview[Dashboard Overview]
    Sidebar --> Users[User Management]
    Sidebar --> Companions[Companion Management]
    Sidebar --> Revenue[Revenue Management]
    Sidebar --> Verification[Verification Queue]
    Sidebar --> Analytics[Analytics]
    Sidebar --> Monitoring[App Monitoring]
    Sidebar --> Settings[Settings]
```

### 5.3 Routing Updates

Update [`client/src/router/index.tsx`](client/src/router/index.tsx:1) to support nested admin routes:

```
/admin                    → AdminLayout + AdminOverview
/admin/users              → UserManagement
/admin/users/:id          → UserDetail
/admin/companions         → CompanionManagement
/admin/companions/:id     → CompanionDetail
/admin/revenue            → RevenueManagement
/admin/revenue/transactions → TransactionHistory
/admin/revenue/payouts    → PayoutManagement
/admin/verification       → VerificationQueue
/admin/analytics          → AnalyticsDashboard
/admin/monitoring         → AppMonitoring
/admin/settings           → AdminSettings
```

---

## Phase 6: Client-Side Admin API Client

Extend [`client/src/lib/api.ts`](client/src/lib/api.ts:1) with comprehensive admin methods:

```typescript
api.admin = {
  // Users
  users: {
    list(filters): Promise<PaginatedUsers>,
    getById(id): Promise<UserDetail>,
    ban(id, reason): Promise<void>,
    unban(id): Promise<void>,
    suspend(id, reason, until): Promise<void>,
    resetPassword(id): Promise<void>,
    assignRole(id, role): Promise<void>,
    getSessions(id, filters): Promise<PaginatedSessions>,
    getTransactions(id, filters): Promise<PaginatedTransactions>,
    getActivity(id): Promise<ActivityLog[]>,
  },
  // Companions
  companions: {
    list(filters): Promise<PaginatedCompanions>,
    getById(id): Promise<CompanionDetail>,
    updateProfile(id, data): Promise<void>,
    getMetrics(id): Promise<CompanionMetrics>,
    getPayouts(id): Promise<PaginatedPayouts>,
  },
  // Revenue
  revenue: {
    getOverview(period): Promise<RevenueOverview>,
    getTransactions(filters): Promise<PaginatedTransactions>,
    getByCompanion(): Promise<CompanionRevenue[]>,
    getByService(): Promise<ServiceRevenue[]>,
    getRefunds(filters): Promise<PaginatedRefunds>,
    processRefund(id): Promise<void>,
  },
  // Payouts
  payouts: {
    list(filters): Promise<PaginatedPayouts>,
    getPending(): Promise<Payout[]>,
    process(id): Promise<void>,
    schedule(data): Promise<void>,
  },
  // Verification
  verification: {
    getPending(): Promise<VerificationDoc[]>,
    getDocument(id): Promise<VerificationDoc>,
    review(id, status, notes): Promise<void>,
    getHistory(userId): Promise<VerificationDoc[]>,
  },
  // Analytics
  analytics: {
    getMetrics(): Promise<KeyMetrics>,
    getUserGrowth(period): Promise<GrowthData>,
    getSessions(period): Promise<SessionAnalytics>,
    getRevenue(period): Promise<RevenueAnalytics>,
    getGeographic(): Promise<GeoData>,
    getLeaderboard(metric): Promise<LeaderboardEntry[]>,
    getRetention(period): Promise<RetentionData>,
  },
  // Monitoring
  monitoring: {
    getRealtime(): Promise<RealtimeStats>,
    getWebSocket(): Promise<WSStats>,
    getHealth(): Promise<HealthStatus>,
    getDatabase(): Promise<DBStatus>,
    getRedis(): Promise<RedisStatus>,
    getErrors(limit): Promise<ErrorLog[]>,
    getUptime(): Promise<UptimeInfo>,
  },
  // Settings
  settings: {
    getAll(): Promise<AdminSetting[]>,
    update(key, value): Promise<void>,
  },
  // Export
  export: {
    users(filters): Promise<Blob>,
    transactions(filters): Promise<Blob>,
    revenueReport(period): Promise<Blob>,
    companions(filters): Promise<Blob>,
  },
}
```

---

## Phase 7-12: UI Module Details

### User Management Module
- **DataTable** with columns: Name, Email, Role, Status, Verified, Registered, Actions
- **Search** by name/email
- **Filters**: Status dropdown, Role dropdown, Date range picker
- **Row actions**: View detail, Ban/Unban, Suspend, Change role
- **Bulk actions**: Ban selected, Export selected
- **Detail page**: Tabs for Profile, Sessions, Transactions, Activity Log

### Companion Management Module
- **DataTable** with columns: Name, Rating, Verification, Earnings, Sessions, Online Status
- **Filters**: Verification status, Rating range, Earnings tier, Availability
- **Detail page**: Profile editor, Performance metrics cards, Session history, Payout history
- **Metrics cards**: Total sessions, Avg rating, Response time, Completion rate, Total earnings

### Revenue Management Module
- **Overview cards**: Today revenue, This week, This month, This year
- **Line chart**: Revenue over time with period selector
- **Transaction table**: Filterable by type, status, date range
- **Payout management**: Pending queue, Process button, History
- **Commission settings**: Editable commission rate, minimum payout threshold

### Verification System Module
- **Queue view**: Cards with document preview thumbnails
- **Document viewer**: Full-size image preview with zoom
- **Action buttons**: Approve with notes, Reject with required reason
- **History tab**: All past verifications with status timeline
- **Reminder indicators**: Overdue verifications highlighted

### Analytics Dashboard Module
- **Key metrics row**: 6 metric cards with sparklines
- **User growth**: Line/area chart with period toggle
- **Session analytics**: Multi-chart view — sessions over time, duration histogram, peak hours heatmap
- **Revenue trends**: Area chart with projection line
- **Geographic map**: Choropleth or bubble chart by region
- **Leaderboard**: Sortable table of top companions

### App Monitoring Module
- **Real-time counters**: Active users, Active companions, WebSocket connections
- **Health indicators**: Green/yellow/red status dots
- **Server metrics**: API response time chart, Error rate chart
- **Database panel**: Connection pool usage bar, Query performance
- **Redis panel**: Memory usage, Hit/miss ratio gauge
- **Error log**: Scrollable list with severity badges, timestamp, message
- **Auto-refresh**: Poll every 10-30 seconds

---

## Phase 13: Export Functionality

### CSV Export
- Use client-side CSV generation for simple exports
- Server-side streaming for large datasets
- Columns configurable per export type

### PDF Export
- Server-side PDF generation using a library like `pdfkit` or `@react-pdf/renderer`
- Formatted revenue reports with charts rendered as images
- Alternatively, use browser print-to-PDF for simpler implementation

---

## Phase 14: Dependencies

### Server Dependencies
```json
{
  "pdfkit": "^0.15.0"  // PDF generation (optional, can defer)
}
```

### Client Dependencies
```json
{
  "recharts": "^2.15.0",       // Charts library
  "file-saver": "^2.0.5",      // File download helper
  "@types/file-saver": "^2.0.7" // TypeScript types
}
```

Note: The project already has `framer-motion`, `lucide-react`, `radix-ui`, and all shadcn/ui components which will be heavily reused.

---

## Implementation Order & Dependencies

```mermaid
flowchart LR
    P1[Phase 1: DB Schema] --> P2[Phase 2: Services]
    P2 --> P3[Phase 3: API Routes]
    P2 --> P4[Phase 4: Middleware]
    P4 --> P3
    
    P14[Phase 14: Dependencies] --> P5[Phase 5: Admin Layout]
    P5 --> P6[Phase 6: API Client]
    
    P3 --> P7[Phase 7: User Mgmt UI]
    P3 --> P8[Phase 8: Companion Mgmt UI]
    P3 --> P9[Phase 9: Revenue Mgmt UI]
    P3 --> P10[Phase 10: Verification UI]
    P3 --> P11[Phase 11: Analytics UI]
    P3 --> P12[Phase 12: Monitoring UI]
    
    P6 --> P7
    P6 --> P8
    P6 --> P9
    P6 --> P10
    P6 --> P11
    P6 --> P12
    
    P7 --> P13[Phase 13: Export]
    P9 --> P13
```

### Recommended Build Order:
1. **Phase 14** — Install dependencies first
2. **Phase 1** — Database schema (migration)
3. **Phase 4** — Middleware (needed by routes)
4. **Phase 2** — Service layer
5. **Phase 3** — API routes
6. **Phase 5** — Admin layout + sidebar
7. **Phase 6** — API client extensions
8. **Phase 7-12** — UI modules (can be parallelized, but recommended order: Users → Companions → Verification → Revenue → Analytics → Monitoring)
9. **Phase 13** — Export functionality

---

## Key Design Decisions

1. **Recharts over Chart.js** — Better React integration, composable components, works well with shadcn/ui styling
2. **Modular route files** — Split admin routes into separate files for maintainability
3. **Audit logging as middleware** — Automatic, consistent logging without manual calls in every handler
4. **Client-side CSV export** — Simpler implementation, no server load for small datasets
5. **TanStack Query for data fetching** — Consistent with existing codebase, provides caching and refetching
6. **Nested routes under /admin** — Clean URL structure, shared layout via TanStack Router
7. **Single admin role** — All admins have equal privileges; no role hierarchy needed
8. **Polling for monitoring** — Simpler than WebSocket for admin dashboard; 10-30s intervals sufficient

---

## Files to Create (Summary)

### Server (New Files)
| File | Purpose |
|------|---------|
| `server/src/routes/admin/index.ts` | Main admin router |
| `server/src/routes/admin/users.routes.ts` | User management endpoints |
| `server/src/routes/admin/companions.routes.ts` | Companion management endpoints |
| `server/src/routes/admin/revenue.routes.ts` | Revenue endpoints |
| `server/src/routes/admin/verification.routes.ts` | Verification endpoints |
| `server/src/routes/admin/analytics.routes.ts` | Analytics endpoints |
| `server/src/routes/admin/monitoring.routes.ts` | Monitoring endpoints |
| `server/src/routes/admin/settings.routes.ts` | Settings endpoints |
| `server/src/routes/admin/export.routes.ts` | Export endpoints |
| `server/src/services/AdminService.ts` | Admin business logic |
| `server/src/services/AdminAnalyticsService.ts` | Analytics queries |
| `server/src/services/MonitoringService.ts` | System monitoring |
| `server/src/middleware/adminMiddleware.ts` | Admin auth + audit middleware |
| `server/src/validators/admin.validators.ts` | Zod schemas for admin endpoints |
| `server/drizzle/XXXX_admin_tables.sql` | Migration for new tables |

### Server (Modified Files)
| File | Change |
|------|--------|
| [`server/src/db/schema.ts`](server/src/db/schema.ts:1) | Add new tables, extend enums |
| [`server/src/server.ts`](server/src/server.ts:1) | Mount new admin router |
| [`server/src/types/index.ts`](server/src/types/index.ts:1) | Add admin-related types |
| [`server/src/types/express.d.ts`](server/src/types/express.d.ts:1) | Add role to AuthenticatedUser |

### Client (New Files)
| File | Purpose |
|------|---------|
| `client/src/pages/admin/AdminLayout.tsx` | Admin layout with sidebar |
| `client/src/pages/admin/AdminOverview.tsx` | Dashboard overview |
| `client/src/pages/admin/UserManagement.tsx` | User listing |
| `client/src/pages/admin/UserDetail.tsx` | User detail view |
| `client/src/pages/admin/CompanionManagement.tsx` | Companion listing |
| `client/src/pages/admin/CompanionDetail.tsx` | Companion detail view |
| `client/src/pages/admin/RevenueManagement.tsx` | Revenue dashboard |
| `client/src/pages/admin/TransactionHistory.tsx` | Transaction listing |
| `client/src/pages/admin/PayoutManagement.tsx` | Payout management |
| `client/src/pages/admin/VerificationQueue.tsx` | Verification queue |
| `client/src/pages/admin/AnalyticsDashboard.tsx` | Analytics with charts |
| `client/src/pages/admin/AppMonitoring.tsx` | Real-time monitoring |
| `client/src/pages/admin/AdminSettings.tsx` | Settings page |
| `client/src/components/admin/AdminSidebar.tsx` | Sidebar navigation |
| `client/src/components/admin/AdminHeader.tsx` | Top header |
| `client/src/components/admin/DataTable.tsx` | Reusable data table |
| `client/src/components/admin/MetricCard.tsx` | Metric display card |
| `client/src/components/admin/StatusBadge.tsx` | Status badge |
| `client/src/components/admin/DateRangePicker.tsx` | Date range filter |
| `client/src/components/admin/ExportButton.tsx` | Export trigger |
| `client/src/components/admin/charts/*.tsx` | Chart components (5 files) |
| `client/src/components/admin/modals/*.tsx` | Modal components (5 files) |

### Client (Modified Files)
| File | Change |
|------|--------|
| [`client/src/router/index.tsx`](client/src/router/index.tsx:1) | Add nested admin routes |
| [`client/src/lib/api.ts`](client/src/lib/api.ts:1) | Add admin API methods |

### Files to Remove
| File | Reason |
|------|--------|
| [`server/src/routes/admin.routes.ts`](server/src/routes/admin.routes.ts:1) | Replaced by modular `admin/` directory |
| [`client/src/pages/AdminDashboard.tsx`](client/src/pages/AdminDashboard.tsx:1) | Replaced by `pages/admin/` directory |

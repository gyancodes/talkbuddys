# TalkBuddys — Deployment Guide

> **Stack**: Client (Vite + React) on **Vercel** | Server (Express + Node) on **Render** | Database (PostgreSQL) on **Render**

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [1. Database Setup (Render PostgreSQL)](#1-database-setup-render-postgresql)
- [2. Server Deployment (Render)](#2-server-deployment-render)
- [3. Client Deployment (Vercel)](#3-client-deployment-vercel)
- [4. DNS / Custom Domain Setup](#4-dns--custom-domain-setup)
- [5. Environment Variables — Full Reference](#5-environment-variables--full-reference)
- [6. Post-Deployment Checklist](#6-post-deployment-checklist)
- [7. Login Redirect Fix (Cookie Issue)](#7-login-redirect-fix-cookie-issue)
- [8. Troubleshooting](#8-troubleshooting)

---

## Prerequisites

- GitHub repo with `client/` and `server/` directories
- [Vercel](https://vercel.com) account (free tier works)
- [Render](https://render.com) account (Starter plan recommended for server)
- Domain name (optional but recommended — e.g. `talkbuddys.com`)

---

## 1. Database Setup (Render PostgreSQL)

1. Go to [Render Dashboard](https://dashboard.render.com) → **New** → **PostgreSQL**
2. Configure:

   | Setting        | Value                              |
   | -------------- | ---------------------------------- |
   | **Name**       | `talkbuddysdb`                     |
   | **Database**   | `talkbuddysdb`                     |
   | **User**       | `talkbuddysdb_user`                |
   | **Region**     | Singapore (or nearest to your users) |
   | **Plan**       | Starter ($7/mo) or Free (90-day limit) |

3. After creation, copy the **External Database URL** — you'll need it for the server.

   ```
   postgresql://talkbuddysdb_user:<password>@dpg-xxxxx.singapore-postgres.render.com/talkbuddysdb?sslmode=require
   ```

---

## 2. Server Deployment (Render)

### Step 1: Create Web Service

1. Render Dashboard → **New** → **Web Service**
2. Connect your GitHub repository
3. Configure:

   | Setting           | Value                            |
   | ----------------- | -------------------------------- |
   | **Name**          | `talkbuddys-api`                 |
   | **Root Directory**| `server`                         |
   | **Runtime**       | Node                             |
   | **Build Command** | `npm install && npm run build && npx drizzle-kit push` |
   | **Start Command** | `npm start`                      |
   | **Plan**          | Starter ($7/mo) or higher        |
   | **Region**        | Singapore (same as DB)           |

### Step 2: Add Environment Variables

Go to **Environment** tab → add all variables listed below:

```env
# ─── Core ───────────────────────────────────────────────────────
NODE_ENV=production
PORT=3001

# ─── CORS ───────────────────────────────────────────────────────
# Comma-separated list of allowed frontend origins
CORS_ORIGIN=https://talkbuddys.com,https://www.talkbuddys.com

# ─── Database ───────────────────────────────────────────────────
# Use the External Database URL from Render PostgreSQL
DATABASE_URL=postgresql://talkbuddysdb_user:<PASSWORD>@dpg-xxxxx.singapore-postgres.render.com/talkbuddysdb?sslmode=require

# ─── Better Auth ────────────────────────────────────────────────
# IMPORTANT: Generate a strong secret → run: openssl rand -base64 32
BETTER_AUTH_SECRET=<GENERATE_A_STRONG_32_CHAR_SECRET>
# Must be the server's public URL
BETTER_AUTH_URL=https://talkbuddys-api.onrender.com

# ─── Agora Video SDK ───────────────────────────────────────────
AGORA_APP_ID=your-agora-app-id
AGORA_APP_CERTIFICATE=your-agora-app-certificate
AGORA_TOKEN_EXPIRY=3600

# ─── Video SDK (legacy — required by config validation) ─────────
VIDEO_SDK_API_KEY=dummy-api-key
VIDEO_SDK_SECRET=dummy-api-secret
VIDEO_SDK_TOKEN_EXPIRY=600

# ─── Payment Gateway (Razorpay) ────────────────────────────────
# Use real keys when ready for production payments
RAZORPAY_KEY_ID=mock_key_id
RAZORPAY_KEY_SECRET=mock_key_secret
RAZORPAY_WEBHOOK_SECRET=mock_webhook_secret

# ─── Wallet Config ──────────────────────────────────────────────
CREDIT_CONVERSION_RATE=1
MIN_RECHARGE_AMOUNT=50
MAX_RECHARGE_AMOUNT=50000
```

> ⚠️ **IMPORTANT**: Replace `<GENERATE_A_STRONG_32_CHAR_SECRET>` with a real secret. Generate one:
> ```bash
> openssl rand -base64 32
> ```

### Step 3: Deploy

Click **Create Web Service**. Render will:
1. Clone your repo
2. Run `npm install && npm run build && npx drizzle-kit push`
3. Start the server with `npm start`

### Step 4: Verify

```bash
curl https://talkbuddys-api.onrender.com/api/health
# Expected: {"success":true,"timestamp":"...","uptime":...}
```

---

## 3. Client Deployment (Vercel)

### Step 1: Import Project

1. [Vercel Dashboard](https://vercel.com/dashboard) → **Add New** → **Project**
2. Import your GitHub repository
3. Configure:

   | Setting             | Value     |
   | ------------------- | --------- |
   | **Framework Preset**| Vite      |
   | **Root Directory**  | `client`  |
   | **Build Command**   | `npm run build` |
   | **Output Directory**| `dist`    |
   | **Install Command** | `npm install` |

### Step 2: Add Environment Variables

Go to **Settings** → **Environment Variables**:

```env
# ─── API URL ────────────────────────────────────────────────────
# LEAVE THIS EMPTY or don't set it at all!
# The vercel.json rewrites proxy /api/* to your Render server.
# This avoids cross-origin cookie issues.
# VITE_API_URL=

# ─── Agora (client-side) ───────────────────────────────────────
VITE_AGORA_APP_ID=your-agora-app-id

# ─── WebSocket (optional) ──────────────────────────────────────
# Only needed if auto-detection in socket.ts doesn't work for your domain
# VITE_WS_URL=wss://talkbuddys-api.onrender.com/ws
```

> 💡 **Why leave `VITE_API_URL` empty?**  
> Your `vercel.json` already proxies `/api/*` → your Render server. When `VITE_API_URL` is empty, the client makes API calls to the same origin (`https://talkbuddys.com/api/...`), which Vercel rewrites to your backend. This makes cookies work seamlessly — no cross-origin issues!

### Step 3: Verify `vercel.json`

Make sure `client/vercel.json` looks like this:

```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://talkbuddys-api.onrender.com/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

> Update the destination URL to match your actual Render service URL.  
> If using a custom domain like `api.talkbuddys.com`, use that instead.

### Step 4: Deploy

Click **Deploy**. Vercel will build and deploy automatically.

---

## 4. DNS / Custom Domain Setup

### If using `talkbuddys.com`:

Add these DNS records at your domain registrar:

| Type  | Name  | Value                              | Purpose         |
| ----- | ----- | ---------------------------------- | --------------- |
| A     | `@`   | `76.76.21.21`                      | Vercel (client) |
| CNAME | `www` | `cname.vercel-dns.com`             | Vercel (client) |
| CNAME | `api` | `talkbuddys-api.onrender.com`      | Render (server) |

Then:
1. **Vercel**: Project Settings → Domains → Add `talkbuddys.com` and `www.talkbuddys.com`
2. **Render**: Service Settings → Custom Domains → Add `api.talkbuddys.com`

After adding the custom domain on Render, update:
- `BETTER_AUTH_URL` on Render → `https://api.talkbuddys.com`
- `CORS_ORIGIN` on Render → `https://talkbuddys.com,https://www.talkbuddys.com`
- `vercel.json` destination → `https://api.talkbuddys.com/api/:path*`

---

## 5. Environment Variables — Full Reference

### Server (Render)

| Variable                  | Required | Default         | Description                              |
| ------------------------- | -------- | --------------- | ---------------------------------------- |
| `NODE_ENV`                | ✅       | `development`   | Set to `production`                      |
| `PORT`                    | ❌       | `3001`          | Render sets this automatically           |
| `CORS_ORIGIN`             | ✅       | localhost URLs  | Comma-separated frontend origins         |
| `DATABASE_URL`            | ✅       | —               | PostgreSQL connection string             |
| `BETTER_AUTH_SECRET`      | ✅       | —               | Session signing secret (32+ chars)       |
| `BETTER_AUTH_URL`         | ✅       | `localhost:3001` | Server's public URL                     |
| `AGORA_APP_ID`            | ✅       | —               | Agora app ID                             |
| `AGORA_APP_CERTIFICATE`   | ✅       | —               | Agora app certificate                    |
| `AGORA_TOKEN_EXPIRY`      | ❌       | `3600`          | Agora token lifetime (seconds)           |
| `VIDEO_SDK_API_KEY`       | ✅*      | —               | Legacy — set to `dummy-api-key`          |
| `VIDEO_SDK_SECRET`        | ✅*      | —               | Legacy — set to `dummy-api-secret`       |
| `VIDEO_SDK_TOKEN_EXPIRY`  | ❌       | `600`           | Legacy                                   |
| `RAZORPAY_KEY_ID`         | ❌       | `mock_key_id`   | Razorpay key (use real for prod)         |
| `RAZORPAY_KEY_SECRET`     | ❌       | `mock_key_secret` | Razorpay secret                        |
| `RAZORPAY_WEBHOOK_SECRET` | ❌       | `mock_webhook_secret` | Razorpay webhook secret            |
| `CREDIT_CONVERSION_RATE`  | ❌       | `1`             | INR to credits ratio                     |
| `MIN_RECHARGE_AMOUNT`     | ❌       | `50`            | Min recharge in INR                      |
| `MAX_RECHARGE_AMOUNT`     | ❌       | `50000`         | Max recharge in INR                      |

### Client (Vercel)

| Variable           | Required | Default           | Description                          |
| ------------------ | -------- | ----------------- | ------------------------------------ |
| `VITE_API_URL`     | ❌       | `window.location.origin` | **Leave empty** for proxy mode |
| `VITE_AGORA_APP_ID`| ✅       | —                 | Agora app ID (client-side)           |
| `VITE_WS_URL`      | ❌       | auto-detected     | WebSocket URL override               |

---

## 6. Post-Deployment Checklist

- [ ] Server health check returns 200: `curl https://api.talkbuddys.com/api/health`
- [ ] Client loads at `https://talkbuddys.com`
- [ ] Sign up creates an account successfully
- [ ] Login works and redirects to `/dashboard`
- [ ] Session persists after page refresh (stay logged in)
- [ ] WebSocket connects (check browser console for "WebSocket connected")
- [ ] Companions list loads on dashboard
- [ ] Wallet balance displays correctly

---

## 7. Login Redirect Fix (Cookie Issue)

### Problem

After login, the backend returns 200 and sets cookies, but the redirect to `/dashboard` fails. The dashboard calls `useSession()` which returns null, so the user gets kicked back to `/login`.

### Root Cause

When `VITE_API_URL` is set to `https://api.talkbuddys.com`, the client makes cross-origin API calls. The auth cookie is set for `api.talkbuddys.com`, but `useSession()` may not send it correctly due to cross-origin cookie restrictions.

### Solution

**Don't set `VITE_API_URL` on Vercel.** Let the client use same-origin API calls via the Vercel proxy:

1. Client calls `https://talkbuddys.com/api/auth/sign-in/email` (same origin)
2. Vercel rewrites this to `https://api.talkbuddys.com/api/auth/sign-in/email`
3. Cookie is set for `talkbuddys.com` (same origin)
4. `useSession()` reads the cookie from `talkbuddys.com` ✅
5. Redirect to `/dashboard` works ✅

### What to change

1. **Vercel**: Remove or leave `VITE_API_URL` empty
2. **`vercel.json`**: Already configured correctly (proxies `/api/*`)
3. **Server `CORS_ORIGIN`**: Include `https://talkbuddys.com`
4. **Redeploy both** client and server

---

## 8. Troubleshooting

### "502 Bad Gateway" on Render
- Check Render logs for startup errors
- Verify `DATABASE_URL` is correct and accessible
- Ensure `BETTER_AUTH_SECRET` is set

### Login works locally but not in production
- Verify `VITE_API_URL` is **NOT** set on Vercel
- Check `CORS_ORIGIN` includes your Vercel domain
- Check `BETTER_AUTH_URL` matches your Render service URL

### WebSocket not connecting
- WebSocket connections cannot go through Vercel rewrites
- `socket.ts` auto-detects and connects directly to `wss://api.talkbuddys.com/ws`
- Verify Render service supports WebSocket (it does by default)

### Database migration fails
- Run manually via Render Shell: `cd server && npx drizzle-kit push`
- Ensure `DATABASE_URL` env var is set before running migrations

### "Missing required environment variables" error
- The server validates config on startup in production
- Check that `DATABASE_URL`, `BETTER_AUTH_SECRET`, `VIDEO_SDK_SECRET`, `AGORA_APP_ID`, and `AGORA_APP_CERTIFICATE` are all set

---

## Architecture Diagram

```
                    ┌─────────────────────────┐
                    │     DNS Provider        │
                    │  talkbuddys.com → Vercel│
                    │  api.talkbuddys.com     │
                    │       → Render          │
                    └────────┬────────────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
    ┌─────────▼─────────┐   │   ┌──────────▼──────────┐
    │     Vercel         │   │   │      Render          │
    │  (Static Client)   │   │   │   (Node.js Server)   │
    │                    │   │   │                      │
    │  talkbuddys.com    │   │   │  api.talkbuddys.com  │
    │                    │   │   │                      │
    │  /api/* ─rewrites──┼───┘   │  Express + WS        │
    │  to Render         │       │  Better Auth         │
    │                    │       │  Drizzle ORM         │
    └────────────────────┘       └──────────┬───────────┘
                                            │
                                 ┌──────────▼───────────┐
                                 │  Render PostgreSQL    │
                                 │  (talkbuddysdb)       │
                                 └──────────────────────┘
```

# URL Shortener (MERN Stack)

A full-stack URL shortener built with **MongoDB, Express 5, React 19, Vite, and Tailwind CSS v4**, featuring **Email OTP authentication**, **link lifecycle controls**, **client-side QR code generation (PNG/SVG)**, and **zero-dependency in-memory caching & batched click analytics**.

---

## Features

### URL Shortening & Link Controls
* **Instant Short Links & Custom Aliases:** Generates collision-retried 7-character `nanoid` codes or validated custom aliases (`3–32` chars, blocking reserved app routes).
* **QR Code Generator & Export:** Generates client-side QR codes with one-click **PNG** and **SVG** downloads.
* **Expiration & Click Caps:** Optional expiration timestamp (`expiresAt`) and maximum click limit (`maxClicks`) per link, returning a clean `410 Gone` status page once expired, paused, or capped.
* **Dashboard Management:**
  * Summary KPI cards (**Total Links**, **Total Clicks**, **Top Performing Link**)
  * Live search (by alias or destination URL), sort (*Newest First* / *Most Clicked*), and server-backed pagination
  * **Pause / Resume**, **Edit** destination & limits, and **Delete** with confirmation modal

### Authentication & Security
* **Email OTP Verification:** Signup requires 6-digit OTP email verification (HMAC-SHA256 hashed, max 5 attempts, 60s resend cooldown, 10-minute MongoDB TTL auto-cleanup) via **Brevo** or **Resend** HTTPS APIs.
* **Flexible Login:** Sign in with **Email + Password** or passwordless **Email OTP**.
* **Forgot & Reset Password:** 3-step email OTP confirmation flow that updates the password and logs the user in cleanly.
* **Dual-Token JWT Auth:** Short-lived (`15m`) access token kept in memory (not `localStorage`) paired with a `7d` `httpOnly` refresh token cookie and Axios request-queue refresh handling.
* **Non-Blocking Hashing & Rate Limiting:** Uses Node's `crypto.scrypt` in `libuv` worker threads (with backward-compatible `bcryptjs` verification) and `express-rate-limit` across auth, OTP, URL creation, and redirect endpoints.

### Performance & Scalability Architecture
* **In-Memory Bounded LRU Cache:** Hot `short_url → link metadata` entries (and `30s` negative `404` caches) are served from RAM in `< 1 ms` without hitting MongoDB on repeat clicks.
* **Batched Click Counting (`bulkWrite`):** Redirect clicks accumulate in an in-memory buffer and flush to MongoDB every **15 seconds** (and on `SIGINT`/`SIGTERM`) via a single `bulkWrite` operation, avoiding per-click DB write-lock contention.
* **Lean Indexed Queries:** Uses compound indexing (`{ user: 1, _id: -1 }`), `.lean()`, field projections, and `.exists()` checks.

---

## Architecture Overview

```text
+--------------------------+       HTTPS + JWT / Cookie       +--------------------------+
|   React 19 + Vite SPA    | <------------------------------> |    Express 5 REST API    |
+--------------------------+                                  +------------+-------------+
                                                                           |
                    +-----------------------+------------------------------+----------------------+
                    |                       |                              |                      |
                    v                       v                              v                      v
        +-----------------------+  +--------------------+     +------------------------+  +---------------+
        | In-Memory LRU Cache   |  |   Click Buffer     |     |  MongoDB (Mongoose 8)  |  | Brevo/Resend  |
        | (20k hot links, <1ms) |  |  (15s bulkWrite)   | --> | users, shorturls, otps |  | (OTP Emails)  |
        +-----------------------+  +--------------------+     +------------------------+  +---------------+
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router v6, Axios, `qrcode.react`, `react-toastify` |
| **Backend** | Node.js (ESM), Express 5, Mongoose 8, NanoID 5, `jsonwebtoken`, `crypto.scrypt` / `bcryptjs`, `express-rate-limit`, `cors`, `cookie-parser` |
| **Database** | MongoDB (TTL indexes for OTP expiration + compound indexes for dashboard queries) |
| **Email Delivery** | Brevo Transactional API or Resend API (over HTTPS) |

---

## Project Structure

```text
URL_Shortner/
├── BACKEND/
│   ├── index.js                         # Express app, CORS, routes, click-flush lifecycle
│   ├── package.json
│   └── src/
│       ├── config/mongo.config.js       # Mongoose connection + pool settings
│       ├── controller/                  # auth.controller.js, shorturl.controller.js
│       ├── dao/                         # user.dao.js, short_url.js, otp.dao.js
│       ├── middleware/                  # auth.middleware.js, ratelimit.middleware.js
│       ├── models/                      # user.model.js, shorturl.model.js, otp.model.js
│       ├── routes/                      # auth.route.js, shorturl.route.js
│       ├── services/                    # auth, shorturl, email, clickBuffer services
│       └── utils/                       # jwt.js, helper.js, urlCache.js, errorhandler.js
└── FRONTEND/
    ├── index.html
    ├── package.json
    ├── vercel.json                      # SPA rewrite rules
    └── src/
        ├── api/                         # auth.api.js, shorturl.api.js
        ├── components/                  # Navbar, Url_form, QrModal
        ├── context/AuthContext.jsx      # Session persistence & logout state
        ├── pages/                       # Homepage, Login, Signup, ForgotPassword, Dashboard
        ├── routing/                     # AppRoutes, ProtectedRoute, GuestRoute
        └── utils/axiosInstance.js       # Bearer injection + 401 refresh queue
```

---

## Local Setup

### Prerequisites
* **Node.js** `v20+`
* **MongoDB** (local or MongoDB Atlas)
* **Brevo** or **Resend** API key *(optional in development — when omitted, OTP codes print to the backend console)*

### 1. Clone the Repository
```bash
git clone https://github.com/portfolio0/url-shortener-mern.git
cd url-shortener-mern
```

### 2. Configure Backend (`BACKEND/.env`)
Create `BACKEND/.env` with the following variables:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `3000` |
| `MONGO_URI` | MongoDB connection string | `mongodb+srv://.../urlshortener` |
| `JWT_ACCESS_SECRET` | Secret for 15-minute access tokens | `your_access_secret` |
| `JWT_REFRESH_SECRET` | Secret for 7-day refresh tokens | `your_refresh_secret` |
| `APP_URL` | Public backend base URL for short links | `http://localhost:3000` |
| `CLIENT_URL` | Frontend origin for CORS | `http://localhost:5173` |
| `NODE_ENV` | `development` or `production` | `development` |
| `EMAIL_PROVIDER` | `brevo` or `resend` | `brevo` |
| `BREVO_API_KEY` | Brevo transactional API key | `xkeysib-...` |
| `RESEND_API_KEY` | Resend API key *(if using Resend)* | `re_...` |
| `EMAIL_FROM` | Verified sender email address | `you@example.com` |
| `EMAIL_FROM_NAME` | Sender display name | `URL Shortener` |

Install dependencies and start the backend:
```bash
cd BACKEND
npm install
npm run dev
```

### 3. Configure & Run Frontend (`FRONTEND`)
Optionally create `FRONTEND/.env` (defaults to `http://localhost:3000`):
```env
VITE_API_URL=http://localhost:3000
```

Install dependencies and start the frontend:
```bash
cd FRONTEND
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Reference

### Health & Redirect
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | API health check |
| `GET` | `/:id` | Public | Redirects to destination URL (`302`) or returns `410` if paused/expired/capped |

### URL Management (`/api/create`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/create` | Optional | Create a short URL (`url`, optional `customalias`, `expiresAt`, `maxClicks`) |
| `GET` | `/api/create/myurls` | Bearer | Fetch paginated user links (`?page=1&limit=20`) |
| `PATCH` | `/api/create/:id` | Bearer | Update `full_url`, `isActive`, `expiresAt`, or `maxClicks` |
| `DELETE` | `/api/create/:id` | Bearer | Delete a link owned by the user |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Public | Register unverified account & send signup OTP |
| `POST` | `/api/auth/verify-signup-otp` | Public | Verify email OTP & issue session tokens |
| `POST` | `/api/auth/resend-otp` | Public | Resend OTP (`signup`, `login`, or `reset_password`) |
| `POST` | `/api/auth/login` | Public | Login with email & password |
| `POST` | `/api/auth/login-otp/request` | Public | Request passwordless login OTP |
| `POST` | `/api/auth/login-otp/verify` | Public | Verify login OTP & issue session tokens |
| `POST` | `/api/auth/forgot-password` | Public | Send password-reset OTP |
| `POST` | `/api/auth/verify-reset-otp` | Public | Confirm reset OTP & return short-lived `resetToken` |
| `POST` | `/api/auth/reset-password` | Public | Set new password & log in |
| `POST` | `/api/auth/refresh` | Cookie | Issue a new access token from `refreshtoken` cookie |
| `GET` | `/api/auth/me` | Bearer | Get current authenticated user |
| `POST` | `/api/auth/logout` | Cookie | Revoke refresh token & clear cookie |

---

## Deployment Notes
* **Backend (Render / Node Host):** Set `NODE_ENV=production`, `APP_URL` to your backend HTTPS URL, `CLIENT_URL` to your frontend HTTPS URL, and configure `BREVO_API_KEY` (or `RESEND_API_KEY`) + `EMAIL_FROM`.
* **Frontend (Vercel):** Set `VITE_API_URL` to your deployed backend URL. [`FRONTEND/vercel.json`](FRONTEND/vercel.json) is preconfigured for React Router SPA rewrites.

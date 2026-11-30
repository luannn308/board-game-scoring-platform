# Board Game Scoring — Multi-Tenant SaaS Platform

A full-stack, mobile-first **Multi-Tenant SaaS** platform for board game clubs to track live matches, dynamic scoring rules, Bayesian Win Score leaderboards, and club analytics.

> **Live DEV Demo:** [https://dev.homeboard.fun](https://dev.homeboard.fun)  
> **Demo Account (Isolated Sandbox Club):** `demo@homeboard.fun` / `Demo@2026`  
> *(Includes pre-seeded sample matches, 3 club members, 26 board games, leaderboards, and comments so you can explore and create/edit matches freely.)*

---

## Architecture Overview

```text
board-game-scoring-platform/
├── client-web/   # Mobile-first PWA Client App (Next.js 15, React, Tailwind CSS, Zustand, Socket.IO)
├── admin-web/    # System & Club Admin Dashboard (Next.js, TypeScript, Recharts)
├── backend/      # REST API & Realtime Engine (Node.js, Express, TypeScript, MongoDB, Socket.IO, R2)
└── docs/         # Living Architecture Specs, API Contracts, Data Models & Design System
```

---

## Key Engineering Highlights

- **Multi-Tenant Architecture & Group RBAC:** Isolated club spaces via `X-Group-Id` tenant headers, Group Switcher, invite-code approvals, and granular resource-level permissions (`MATCH`, `BOARDGAME`, `USER`, `CATEGORY`).
- **Dynamic Scoring Engine:** Supports diverse board game rule systems without per-game hardcoded forms:
  - `COLUMN_BASED` (multi-column scoring grids, e.g., *Wingspan*, *Race for the Galaxy*)
  - `TOTAL_SCORE_ONLY` (e.g., *Dune: Imperium*, *SETI*)
  - `WINNER_ONLY` & faction selection
- **Backend Performance Optimization:**
  - Eliminated N+1 queries via MongoDB `$in` batching and `O(N)` Map grouping — **reducing DB queries by 95.1% (103 → 5)** and **speeding up API responses by 3.15x**.
  - Added an **OOM-safe LRU cache** with targeted prefix invalidation on mutations.
  - Offloaded match-result notifications to an asynchronous **Resend API** job worker.
- **Cost-Efficient Media Pipeline:** Direct image optimization & upload to **Cloudflare R2** (`$0` egress) with client-side preview and preloading.
- **Realtime & Analytics:** Live updates via **Socket.IO**, Bayesian Win Score leaderboards, personal records, achievements, and **Recharts** club analytics.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Client Web (`client-web/`)** | Next.js 15 (App Router), React, JavaScript/TypeScript, Zustand, Tailwind CSS, PWA |
| **Admin Web (`admin-web/`)** | Next.js 14, React 18, TypeScript, Tailwind CSS, Context API, Recharts |
| **Backend (`backend/`)** | Node.js, Express.js, TypeScript, MongoDB, Mongoose, JWT, Socket.IO |
| **Infra & Services** | Vercel, Render, MongoDB Atlas, Cloudflare R2, Resend API |

---

## Local Development

Each service includes its own `.env.example` with required environment variables:

```bash
# 1. Backend API
cd backend && cp .env.example .env && npm install && npm run dev

# 2. Client Web (PWA)
cd client-web && cp .env.example .env.local && npm install && npm run dev

# 3. Admin Web
cd admin-web && cp .env.example .env.local && npm install && npm run dev
```

---

## Author

**Nguyen Ngoc Luan** — Full Stack Developer  
[GitHub](https://github.com/luannn308) · [LinkedIn](https://www.linkedin.com/in/luannn308/) · `luannn308@gmail.com`

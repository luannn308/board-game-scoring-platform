# Board Game Scoring — Multi-Tenant SaaS Platform

A full-stack, mobile-first **Multi-Tenant SaaS** platform that helps board game clubs replace messy spreadsheets with isolated club spaces, dynamic live scoring, fair **Bayesian Win Score** leaderboards, and match memories.

> **Live DEV Demo:** [https://dev.homeboard.fun](https://dev.homeboard.fun)  
> **Demo Account (Isolated Sandbox Club):** `demo@homeboard.fun` / `Demo@2026`  
> *(Pre-seeded with `Demo Sandbox Club`, 3 members, 26 board games, 4 sample matches, leaderboards, and comments — feel free to create/edit matches, post comments, and test the scoring engine.)*

---

## Mobile PWA Preview (`client-web`)

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/screenshots/01-home.png" alt="Club Game Catalog" width="200" /><br />
      <sub><b>1. Club Game Catalog</b></sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/02-history.png" alt="Match History" width="200" /><br />
      <sub><b>2. Match History</b></sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/03-match-detail.png" alt="Match Detail, Photos & Comments" width="200" /><br />
      <sub><b>3. Detail, R2 Photos & Comments</b></sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/screenshots/04-scoring.png" alt="Dynamic Multi-Column Scoring Engine" width="200" /><br />
      <sub><b>4. Multi-Column Score Grid</b></sub>
    </td>
  </tr>
</table>

---

## Business & Product Flows

### 1. Club Onboarding & Multi-Tenant Space
Each board game club manages its own private space, members, game library, and rankings independently — without mixing data across clubs.

```mermaid
flowchart LR
    A["New User\nSign Up / Log In"] --> B{"Start or Join\na Club?"}
    B -->|"Create Club"| C["Create Club Space\n(Becomes Owner +\nGets Invite Code)"]
    B -->|"Join Club"| D["Enter Invite Code\n(Request Sent)"]
    D --> E["Club Owner Approves\n& Assigns Role"]
    C --> F["Isolated Club Workspace\n(Own Games, Members,\nMatches & Leaderboard)"]
    E --> F
```

### 2. Game Night — Match Scoring & Community Flow
Built for fast mobile usage right at the table during game night:

```mermaid
flowchart LR
    A["1. Pick Board Game\n(Club Library or\nQuick-Create)"] --> B["2. Select Players\n& Factions"]
    B --> C["3. Score Match\n(Multi-Column / Total /\nWinner-Only Rules)"]
    C --> D["4. Attach Photos\n& Match Notes"]
    D --> E["5. Save Result"]
    E --> F["Auto-Rank Winners &\nUpdate Bayesian\nLeaderboard"]
    E --> G["Email Recap &\nClub Comment Thread"]
```

### 3. Product Roles & Ecosystem

```mermaid
flowchart TD
    Owner["Club Owner / Admin"] --> PWA["Client Mobile PWA\n(dev.homeboard.fun)"]
    Member["Club Member"] --> PWA
    SysAdmin["System Admin"] --> AdminDash["Admin Dashboard\n(dev-admin.homeboard.fun)"]

    PWA --> Core1["Live Scoring & Match History"]
    PWA --> Core2["Fair Leaderboards & Personal Records"]
    PWA --> Core3["Club Catalog & Member Approvals"]
    AdminDash --> Core4["Global Game Library, Analytics & Audit Logs"]
```

---

## Key Engineering Highlights & Benchmarks

| Metric | Before (N+1 Queries) | After (`$in` Batching + `Map`) | Improvement |
| :--- | :---: | :---: | :---: |
| **MongoDB Queries / Request** | `103` | `5` | **-95.1%** |
| **API Response Speed** | Baseline (1.0x) | **3.15x faster** | **+215% throughput** |
| **Media Bandwidth Cost** | Traditional storage | **Cloudflare R2** | **`$0` egress** |

- **Dynamic Scoring Engine:** Supports `COLUMN_BASED` (e.g., *Wingspan*), `TOTAL_SCORE_ONLY` (e.g., *Dune: Imperium*, *SETI*), and `WINNER_ONLY` games without hardcoded forms.
- **Multi-Tenant Isolation & RBAC:** Strict per-club scoping via `X-Group-Id` headers and granular permissions (`MATCH`, `BOARDGAME`, `USER`, `CATEGORY`).
- **Bayesian Win Score:** Fair ranking formula so 1-match players do not unfairly outrank active club veterans.
- **Reliability & Performance:** OOM-safe LRU cache with prefix invalidation, Socket.IO realtime updates, and asynchronous Resend email notifications.

---

## Repository Structure

```text
board-game-scoring-platform/
├── client-web/   # Mobile-first PWA Client App (Next.js 15, React, Tailwind CSS, Zustand)
├── admin-web/    # System & Club Admin Dashboard (Next.js 14, TypeScript, Recharts)
├── backend/      # REST API & Realtime Engine (Node.js, Express, TypeScript, MongoDB, R2)
└── docs/         # Living Architecture Specs, API Contracts, Data Models & Design System
```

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

Each service includes its own `.env.example` template:

```bash
# 1. Backend API
cd backend && cp .env.example .env && npm install && npm run dev

# 2. Client Web PWA
cd client-web && cp .env.example .env.local && npm install && npm run dev

# 3. Admin Dashboard
cd admin-web && cp .env.example .env.local && npm install && npm run dev
```

---

## Author

**Nguyen Ngoc Luan** — Full Stack Developer  
[GitHub](https://github.com/luannn308) · [LinkedIn](https://www.linkedin.com/in/luannn308/) · `luannn308@gmail.com`

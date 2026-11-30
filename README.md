# Board Game Scoring — Multi-Tenant SaaS Platform

A full-stack, mobile-first **Multi-Tenant SaaS** platform for board game clubs to manage isolated club spaces, track live matches with dynamic scoring rules, compute **Bayesian Win Score** leaderboards, and analyze player/game statistics in real time.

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

## Table of Contents

- [1. System Architecture](#1-system-architecture)
- [2. Multi-Tenant & RBAC Request Flow](#2-multi-tenant--rbac-request-flow)
- [3. Match Scoring, Media & Async Stats Pipeline](#3-match-scoring-media--async-stats-pipeline)
- [4. Core Data Model (ERD)](#4-core-data-model-erd)
- [5. Key Engineering Highlights & Benchmarks](#5-key-engineering-highlights--benchmarks)
- [6. Repository Structure](#6-repository-structure)
- [7. Key API Endpoints](#7-key-api-endpoints)
- [8. Local Development](#8-local-development)

---

## 1. System Architecture

The platform is designed with **isolated DEV/PROD environments** across Vercel (Frontends), Render (Backend API), MongoDB Atlas (Database), Cloudflare R2 (`$0` egress object storage), and Resend (Async email notifications).

```mermaid
flowchart LR
    subgraph Clients["Frontend Apps (Vercel)"]
        PWA["Client Web PWA\n(Next.js 15 · React · Zustand)\ndev.homeboard.fun"]
        Admin["Admin Dashboard\n(Next.js 14 · TypeScript · Recharts)\ndev-admin.homeboard.fun"]
    end

    subgraph Backend["Backend API Server (Render)"]
        API["Express + TypeScript REST API\n(JWT · X-Group-Id · RBAC)"]
        Cache["OOM-Safe In-Memory\nLRU Cache"]
        Socket["Socket.IO\nRealtime Engine"]
        Worker["Async Job Worker\n(Stats + Email)"]
    end

    subgraph Infra["Data & Cloud Services"]
        DB[("MongoDB Atlas\nMulti-Tenant Collections")]
        R2[("Cloudflare R2\n$0-Egress Image Storage")]
        Resend["Resend API\nMatch Result Emails"]
    end

    PWA -->|"HTTPS REST + X-Group-Id"| API
    Admin -->|"HTTPS REST + X-Group-Id"| API
    PWA <-->|"WebSocket Events"| Socket
    API <--> Cache
    API --> DB
    API -->|"Image Optimization + Upload"| R2
    API -->|"Enqueue Jobs"| Worker
    Worker --> DB
    Worker --> Resend
    API --> Socket
```

---

## 2. Multi-Tenant & RBAC Request Flow

Every club operates in a strictly isolated tenant space identified by the `X-Group-Id` header. Access is enforced through a 3-stage middleware chain (`auth` → `group` → `permission`) with granular permissions across `MATCH`, `BOARDGAME`, `USER`, and `CATEGORY`.

```mermaid
sequenceDiagram
    autonumber
    participant Client as Client PWA / Admin Web
    participant Auth as authMiddleware (JWT)
    participant GroupMW as groupMiddleware (X-Group-Id)
    participant Perm as permissionMiddleware (RBAC)
    participant Service as Domain Service + LRU Cache
    participant DB as MongoDB Atlas

    Client->>Auth: HTTP Request (Authorization: Bearer JWT, X-Group-Id)
    Auth->>Auth: Verify JWT & load User
    Auth->>GroupMW: Attach req.user
    GroupMW->>DB: Verify active Group & GroupMember(group_id, user_id)
    alt Not a member or PENDING/REMOVED
        GroupMW-->>Client: 403 Forbidden
    end
    GroupMW->>Perm: Attach req.group & req.groupMember
    Perm->>Perm: Check role (OWNER/ADMIN) or resource/action permission
    alt Missing permission
        Perm-->>Client: 403 Forbidden
    end
    Perm->>Service: Execute handler scoped to group_id
    Service->>Service: Check LRU Cache (key includes group_id)
    alt Cache Hit
        Service-->>Client: 200 OK (Cached Response)
    else Cache Miss
        Service->>DB: Scoped query with $in batching & O(N) Map grouping
        DB-->>Service: Documents
        Service->>Service: Populate LRU Cache
        Service-->>Client: 200 OK
    end
```

---

## 3. Match Scoring, Media & Async Stats Pipeline

Matches support multiple scoring models (`COLUMN_BASED`, `TOTAL_SCORE_ONLY`, `WINNER_ONLY`) plus faction selection and memory photos stored on Cloudflare R2. Heavy stat recalculations and emails run asynchronously so the API responds immediately.

```mermaid
sequenceDiagram
    autonumber
    participant Player as Club Member (PWA)
    participant API as Match API (Express)
    participant R2 as Cloudflare R2
    participant Engine as Dynamic Scoring Engine
    participant DB as MongoDB Atlas
    participant Worker as Async Job Worker
    participant Socket as Socket.IO

    opt Upload Match Photos (up to 3 images)
        Player->>API: POST /api/v1/matches/upload-images
        API->>R2: Compress & store WebP/JPEG ($0 egress)
        R2-->>API: Public R2 URLs
        API-->>Player: imageAttachments[]
    end

    Player->>API: PUT /api/v1/matches/:id/scores (player_scores, description, images)
    API->>Engine: Calculate totals (COLUMN_BASED / TOTAL_SCORE_ONLY / WINNER_ONLY)
    Engine->>Engine: Rank players & determine winner(s)
    Engine->>DB: Persist Match & MatchPlayer records
    API->>API: Invalidate LRU Cache prefixes (matches:, board-games:, users:)
    API->>Worker: Enqueue background stats & email jobs
    API->>Socket: Emit match updated event to group room
    API-->>Player: 200 OK ("Scores updated and stats calculated")

    par Background Processing
        Worker->>DB: Recalculate Bayesian Win Score, GroupMember & BoardGame stats
    and Email Notification (when enabled)
        Worker->>Worker: Render match summary & send via Resend API
    end
```

---

## 4. Core Data Model (ERD)

```mermaid
erDiagram
    USER ||--o{ GROUP_MEMBER : "joins"
    GROUP ||--o{ GROUP_MEMBER : "has"
    GROUP ||--o{ GROUP_BOARD_GAME : "enables"
    BOARD_GAME ||--o{ GROUP_BOARD_GAME : "catalog"
    GROUP ||--o{ MATCH : "hosts"
    BOARD_GAME ||--o{ MATCH : "played in"
    MATCH ||--o{ MATCH_PLAYER : "records"
    USER ||--o{ MATCH_PLAYER : "plays"
    MATCH ||--o{ MATCH_COMMENT : "discusses"
    USER ||--o{ MATCH_COMMENT : "authors"

    GROUP {
        ObjectId _id
        string name
        string slug
        string invite_code
        boolean is_public
        number member_count
        number match_count
    }
    GROUP_MEMBER {
        ObjectId _id
        ObjectId group_id
        ObjectId user_id
        string role "OWNER | ADMIN | MEMBER"
        string status "PENDING | ACTIVE | REMOVED"
        object permissions
        object stats
    }
    BOARD_GAME {
        ObjectId _id
        string name
        string slug
        string scoring_type "COLUMN_BASED | TOTAL_SCORE_ONLY | WINNER_ONLY"
        array score_columns
        array factions
    }
    MATCH {
        ObjectId _id
        ObjectId group_id
        ObjectId board_game_id
        date play_date
        number player_count
        array image_attachments
    }
    MATCH_PLAYER {
        ObjectId _id
        ObjectId match_id
        ObjectId user_id
        map scores
        number total_score
        number rank
        boolean is_winner
    }
```

---

## 5. Key Engineering Highlights & Benchmarks

### Backend Query & Latency Optimization
Eliminated N+1 query loops in leaderboard and history aggregation by replacing sequential per-item DB lookups with **MongoDB `$in` batching** and **`O(N)` JavaScript `Map` grouping**:

| Metric | Before (N+1 Queries) | After (`$in` Batching + `Map`) | Improvement |
| :--- | :---: | :---: | :---: |
| **MongoDB Queries / Request** | `103` | `5` | **-95.1%** |
| **API Response Speed** | Baseline (1.0x) | **3.15x faster** | **+215% throughput** |
| **Memory Footprint** | Unbounded cache risk | **OOM-safe LRU Cache** | Predictable RAM on Free Tier |

### Product & Architecture Features
- **Dynamic Scoring Engine:** New board games with arbitrary scoring columns (e.g., *Wingspan*: Bird, Bonus, Goal, Egg, Food, Tucked) or single total scores (e.g., *Dune: Imperium*, *SETI*) work out of the box without frontend code deploys.
- **Bayesian Win Score Leaderboard:** Prevents 1-match players with a 100% win rate from unfairly outranking active club veterans.
- **Zero-Egress Image Pipeline:** Migrated media storage to **Cloudflare R2** (`$0` bandwidth cost) with optimistic client previews and image preloading.
- **Audit Logging & Reliability:** Full audit trails for mutations (`CREATE` / `UPDATE` / `DELETE`) and async job queues for non-blocking API responses.

---

## 6. Repository Structure

```text
board-game-scoring-platform/
├── client-web/                 # Mobile-first PWA Client App (Next.js 15, React, Zustand)
│   ├── src/app/                # App Router pages (Home, Game, History, Group Games, Account)
│   ├── src/components/         # Dynamic ScoreGrid, FactionSelector, Group Modals, Lightbox
│   ├── src/store/              # Zustand stores (auth, group, game, appData, mappers)
│   └── src/api/                # API client with automatic X-Group-Id injection
├── admin-web/                  # Admin Dashboard (Next.js 14, TypeScript, Recharts)
│   └── src/app/dashboard/      # Games, Matches, Players, Groups, Leaderboard, Audit Logs
├── backend/                    # Express + TypeScript Backend API
│   ├── src/models/             # 13 Mongoose schemas (Multi-Tenant Group, Match, Stats, Jobs)
│   ├── src/middlewares/        # JWT auth, Group tenant resolution, RBAC permission guard
│   ├── src/services/           # Scoring engine, Stats/Bayesian calculator, R2, Resend, Realtime
│   └── src/scripts/            # Zero-data-loss multi-tenant migration & stats backfill scripts
└── docs/                       # Living Specs (Architecture, Multi-Tenant, API, Design System)
```

---

## 7. Key API Endpoints

| Area | Endpoints | Highlights |
| :--- | :--- | :--- |
| **Auth** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me` | JWT auth, bcrypt hashing, role-safe registration |
| **Groups (Multi-Tenant)** | `GET/POST /api/v1/groups`, `POST /api/v1/groups/join`, `PATCH /api/v1/groups/:id/members/:memberId` | Invite codes, member approval workflow, RBAC permissions |
| **Board Games** | `GET /api/v1/board-games`, `GET /api/v1/board-games/:id/overview` | Dynamic scoring columns, factions, club catalog |
| **Matches & Scoring** | `POST /api/v1/matches`, `PUT /api/v1/matches/:id/scores`, `POST /api/v1/matches/:id/comments` | Multi-rule scoring engine, R2 image attachments, comments |
| **Analytics & Leaderboard** | `GET /api/v1/leaderboard`, `GET /api/v1/dashboard` | Bayesian Win Score, personal records, Recharts metrics |

---

## 8. Local Development

Each service includes its own `.env.example` template:

```bash
# 1. Backend API (Node.js + Express + TypeScript)
cd backend && cp .env.example .env && npm install && npm run dev

# 2. Client Web PWA (Next.js 15)
cd client-web && cp .env.example .env.local && npm install && npm run dev

# 3. Admin Dashboard (Next.js 14 + TypeScript)
cd admin-web && cp .env.example .env.local && npm install && npm run dev
```

---

## Author

**Nguyen Ngoc Luan** — Full Stack Developer  
[GitHub](https://github.com/luannn308) · [LinkedIn](https://www.linkedin.com/in/luannn308/) · `luannn308@gmail.com`

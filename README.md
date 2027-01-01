# Padosi — Neighbourhood Group-Ordering App for Quick Commerce

**Padosi** helps apartment and street neighbours within **200–300 m** pool quick-commerce grocery orders (Blinkit, Zepto, Swiggy Instamart, BigBasket Now) so small individual baskets clear minimum-order thresholds together, waive small-cart/delivery fees, and split remaining charges fairly.

---

## Core Highlights

- **Real Interactive Map & Exact Location (`10 m – 500 m`):** Powered by Leaflet & OpenStreetMap with high-accuracy browser GPS + draggable pin placement, plus bounding-box + PostgreSQL Haversine queries so residents can coordinate with neighbours even 10 meters away (same floor/next door) up to 300–500 m and walk over to collect from the host's place.
- **Neighbourhood Community Poll Chat:** Geofenced live chat (`/api/community/messages` + `/topic/community`) where residents can message nearby neighbours when they are about to order and attach a live group basket directly inside the announcement.
- **Real-Time Collaborative Carts (WebSockets / STOMP):** Broadcasts live updates over `/topic/polls/nearby`, `/topic/polls/{pollId}`, and `/topic/community` whenever neighbours join, add/edit/remove items, unlock the minimum threshold, change split strategy, update payment settlement, or post pickup notes.
- **Exact-Paisa Per-Participant Fee Splitting:** Supports both **Proportional** (by basket subtotal) and **Equal** splits using largest-remainder distribution so individual fee shares always sum to the exact pooled fee down to ₹0.01, while displaying each neighbour's solo-order fee savings.
- **JWT Authentication & Role Checks:** Stateless Spring Security + JJWT (`HS256`) secures REST APIs and STOMP `CONNECT` handshakes, enforcing host-only lifecycle transitions (`OPEN` → `THRESHOLD_MET` → `LOCKED` → `ORDERED` → `DELIVERED`) and owner-only cart item edits.
- **Primary Product Success Metric:** Tracks **share of started polls that reach the minimum-order threshold** (`thresholdConversionRatePct`), alongside resolved conversion rate, average time to reach threshold, total pooled GMV, total estimated fees saved, and per-platform breakdown.
- **Consumer-First UI:** React + Tailwind CSS interface designed with everyday neighbourhood language (walking circle visual radar, quick-add staples, copyable split summary, payment tracking, and neighbour pickup notes).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Spring WebSocket (STOMP) |
| Database & Migrations | PostgreSQL 16, Flyway (`V1__init_schema.sql`, `V2__add_settlement_and_poll_notes.sql`) |
| Auth | Stateless JWT (`jjwt` 0.12.6) + BCrypt password hashing |
| Frontend | React 19, Vite 6, Tailwind CSS 4, `@stomp/stompjs`, `lucide-react` |
| Testing | JUnit 5, Spring Boot Test, MockMvc, H2 (`MODE=PostgreSQL`) |
| Containers | Docker & Docker Compose |

---

## Quick Start

### Option A: Local Development (Postgres in Docker + Spring Boot + Vite)

1. **Start PostgreSQL:**
   ```bash
   docker compose up -d postgres
   ```

2. **Run the Backend (seeds sample Indiranagar residents & polls automatically):**
   ```bash
   cd backend
   mvn spring-boot:run
   ```
   Backend runs at `http://localhost:8080`.

3. **Run the Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

### Option B: Full Stack via Docker Compose

```bash
docker compose --profile full up -d --build
```
Open `http://localhost:3000` (Nginx serves the React build and proxies `/api` and `/ws` to the Spring Boot backend).

---

## Demo Accounts (Pre-seeded around RV Coliving PG, Mailsandra, Bengaluru)

All seeded accounts share the password `padosi123`:

| Resident | Email | Building / Room | Distance from RV Coliving PG |
| --- | --- | --- | --- |
| Ananya Sharma | `ananya.rvpg@padosi.local` | Room 204 · RV Coliving PG | 0 m (Center) |
| Rohan Kulkarni | `rohan.rvpg@padosi.local` | Room 308 · RV Coliving PG | ~9 m |
| Meera Nair | `meera.rvpg@padosi.local` | Block B 112 · Global City Rd | ~95 m |
| Kabir Verma | `kabir.rvpg@padosi.local` | Flat 401 · Mailsandra Enclave | ~180 m |
| Farhan Ali | `farhan.rvpg@padosi.local` | Near Pattanagere Metro Gate | ~600 m (outside 300 m circle) |

---

## API Overview

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/google/start`, `GET /api/auth/google/callback`, `GET /api/auth/google-config`, `GET /api/auth/me`, `PUT /api/auth/location`
- **Polls:** `GET /api/polls/platforms`, `GET /api/polls/nearby`, `POST /api/polls/seed-nearby`, `GET /api/polls/mine`, `GET /api/polls/{pollId}`, `POST /api/polls`, `POST /api/polls/{pollId}/join`, `POST /api/polls/{pollId}/leave`, `PATCH /api/polls/{pollId}/status`, `PATCH /api/polls/{pollId}/strategy`, `PATCH /api/polls/{pollId}/drop-note`, `PATCH /api/polls/{pollId}/payment-details`, `PATCH /api/polls/{pollId}/participants/{participantId}/settlement`, `POST /api/polls/{pollId}/notes`
- **Cart & Host Checklist:** `POST /api/polls/{pollId}/cart/items`, `PATCH /api/polls/{pollId}/cart/items/{itemId}`, `PATCH /api/polls/{pollId}/cart/items/{itemId}/host-status`, `DELETE /api/polls/{pollId}/cart/items/{itemId}`
- **Community Chat:** `GET /api/community/messages`, `POST /api/community/messages`
- **Metrics & Health:** `GET /api/metrics`, `GET /api/health`
- **WebSocket (STOMP):** `/ws` endpoint broadcasting `PollEventMessage` to `/topic/polls/nearby` and `/topic/polls/{pollId}`, and `CommunityMessageResponse` to `/topic/community`

### Enabling Real Google Sign-In
Add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `/home/levi/Project/padosi/.env` (the backend reads it automatically) and set the Authorized Redirect URI in Google Cloud Console to `http://localhost:8080/api/auth/google/callback`.

---

## Running Tests

```bash
cd backend
mvn test
```

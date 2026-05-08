# Customer Search POC

A React + TypeScript proof-of-concept demonstrating customer search with autocomplete suggestions, recent search history, add/edit customers, and TanStack Query cache management — backed by a NestJS API and PostgreSQL database.

---

## Quick Start

**1. Start the database**

```bash
docker compose up -d
```

**2. Start the backend** (new terminal)

```bash
cd backend
npm install
npm run start:dev
```

**3. Start the frontend** (new terminal)

```bash
npm install
npm run dev
```

Open the URL Vite prints in the terminal (default `http://localhost:5173`).
Backend runs at `http://localhost:3000/api`.

---

## Stack

### Frontend

| Tool | Version | Role |
|---|---|---|
| React | 19 | UI rendering (React Compiler enabled) |
| TypeScript | 6 | Type safety |
| Vite | 8 | Dev server + bundler |
| TanStack Query | 5 | Server-state caching |
| Tailwind CSS | 4 | Utility-first styling via Vite plugin |

### Backend

| Tool | Version | Role |
|---|---|---|
| NestJS | 11 | REST API framework |
| TypeORM | 0.3 | ORM + migrations |
| PostgreSQL | 16 | Persistent data store |
| Docker Compose | — | Local database container |

No localStorage. No UI component library.

---

## Features

- **Customer card grid** — all customers shown by default; live-filtered as you type
- **Real-time search** — card grid updates on every keystroke, filtered in-memory from cached customer list
- **Add customer** — modal form with validation; 409 conflict on duplicate email or account number
- **Edit customer** — hover any card and click Edit; pre-filled modal, same validation
- **Search input** with Enter key support and ✕ clear button
- **Autocomplete dropdown** — top 5 suggestions (name · email · account# on one line), computed synchronously as you type
- **Recent searches** — latest 5 shown in dropdown above suggestions, separated by a divider
- **Per-item remove** — dismiss a single recent search with ✕
- **Clear all** — wipe the entire recent search history
- **Skeleton loading** — animated placeholder cards on initial load
- **"Show all" link** — clears search input and returns to the full customer list
- **Full error states** for all async operations

---

## Backend API

All data is served by the NestJS backend at `http://localhost:3000/api`.

### Customers

| Endpoint | Method | Description |
|---|---|---|
| `/api/customers` | GET | All customers, ordered by name |
| `/api/customers/search?q=` | GET | `ILIKE` filtered `Customer[]` |
| `/api/customers/suggestions?q=` | GET | Top 10 `Suggestion[]` |
| `/api/customers` | POST | Create customer — returns full `Customer[]` |
| `/api/customers/:id` | PATCH | Update customer — returns full `Customer[]` |

### Recent Searches

| Endpoint | Method | Description |
|---|---|---|
| `/api/recent-searches` | GET | Latest 5 `RecentSearch[]` |
| `/api/recent-searches` | POST | Save (deduped, capped at 5) — returns `RecentSearch[]` |
| `/api/recent-searches/:id` | DELETE | Remove one — returns `RecentSearch[]` |
| `/api/recent-searches` | DELETE | Clear all — returns `[]` |

---

## Project Documents

### Top-level

| File | Purpose |
|---|---|
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Layer breakdown, data flow, state ownership table, design decisions |
| [CLAUDE.md](./CLAUDE.md) | Rules and conventions for AI-assisted development |
| [SKILLS.md](./SKILLS.md) | Index linking to the per-topic skill files in `skills/` |

### `skills/` folder

| File | Covers |
|---|---|
| [skills/coding-standards.md](./skills/coding-standards.md) | TypeScript, naming, functions, comments, import order |
| [skills/state-management.md](./skills/state-management.md) | Local vs server state, `useQuery`, `useMutation`, `setQueryData` |
| [skills/component-patterns.md](./skills/component-patterns.md) | Extraction rules, conditional rendering, keys, refs, loading states |
| [skills/api-layer.md](./skills/api-layer.md) | Frontend HTTP client, backend REST API, NestJS modules, TypeORM entities |
| [skills/tailwind-conventions.md](./skills/tailwind-conventions.md) | Class ordering, colour palette, typography, skeleton states |
| [skills/performance.md](./skills/performance.md) | What is fast, bottleneck thresholds, mitigations, production metrics |
| [skills/tanstack-query-patterns.md](./skills/tanstack-query-patterns.md) | `useQuery`, `useMutation`, `setQueryData`, key rules, anti-patterns |
| [skills/backend-patterns.md](./skills/backend-patterns.md) | NestJS module structure, TypeORM usage, seeding, CORS, validation |

---

## How It Works

### Initial load

On mount, `useQuery(["customers", "all"])` fetches all customers from `GET /api/customers`. Skeleton cards show while the request is in-flight. The full list renders once the response arrives and is cached for the rest of the session (`staleTime: Infinity`). The response is also written to a module-level variable in `searchApi.ts` for synchronous suggestion filtering.

### Real-time filtering

As the user types, `displayedCustomers` is recomputed via `useMemo` — filtering the cached `allCustomersQuery.data` in-memory on every keystroke. No network call is made during typing.

### Add / Edit customer

Clicking **+ Add Customer** or the **Edit** button on a card opens `AddEditCustomerModal`. On submit, `POST /customers` or `PATCH /customers/:id` is called. The backend returns the full updated `Customer[]`, which is written to both the module cache (`setCachedCustomers`) and the TanStack Query cache (`setQueryData`) — no refetch needed.

### Autocomplete suggestions

While the dropdown is open and the user has typed something, `suggestedCustomers` (top 5 from the live-filtered list) is shown — one row per customer with name · email · account# on a single line.

### Recent searches

Saved queries are persisted to PostgreSQL and managed as server state under `["recent-searches", "customers"]`. After every mutation (save, remove, clear), the backend returns the full updated list written into the cache via `setQueryData`. Cap: latest **5**, enforced server-side by immediate deletion.

---

## Commands

### Frontend (repo root)

```bash
npm run dev          # Start Vite dev server
npm run build        # Type-check + production build
npm run lint         # ESLint
npx tsc --noEmit     # Type-check only
```

### Backend (`backend/`)

```bash
npm run start:dev    # Start NestJS in watch mode
npm run build        # Compile TypeScript
npm run lint         # ESLint
```

### Database

```bash
docker compose up -d    # Start PostgreSQL container
docker compose down     # Stop container (data persists in volume)
docker compose down -v  # Stop and delete all data
```

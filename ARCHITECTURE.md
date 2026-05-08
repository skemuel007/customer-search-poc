# Architecture

## Overview

A full-stack customer search POC. The frontend is built with React, TypeScript, Vite, TanStack Query, and Tailwind CSS v4. The backend is a NestJS REST API backed by PostgreSQL, managed through TypeORM with migrations. Docker Compose provides the local database.

The design separates concerns into four layers: database, backend API, frontend HTTP client, and UI.

---

## Folder Structure

```
docker-compose.yml            # PostgreSQL 16 container

backend/                      # NestJS application
├── src/
│   ├── customers/
│   │   ├── customer.entity.ts          # TypeORM entity
│   │   ├── customers.service.ts        # Business logic (CRUD + search)
│   │   ├── customers.controller.ts     # GET, POST, PATCH /api/customers routes
│   │   ├── customers.module.ts
│   │   └── dto/
│   │       ├── create-customer.dto.ts  # Validated POST body
│   │       └── update-customer.dto.ts  # Validated PATCH body (all fields optional)
│   ├── recent-searches/
│   │   ├── recent-search.entity.ts     # TypeORM entity
│   │   ├── recent-searches.service.ts  # Save / remove / clear logic, cap = 5
│   │   ├── recent-searches.controller.ts # REST routes
│   │   └── recent-searches.module.ts
│   ├── database/
│   │   ├── database.module.ts          # Imports Customer entity, provides SeederService
│   │   ├── seeder.service.ts           # Seeds 10 customers on first boot (OnApplicationBootstrap)
│   │   ├── typeorm.config.ts           # Standalone DataSource for TypeORM CLI
│   │   └── migrations/
│   │       └── *-InitialSchema.ts      # Creates customers + recent_searches tables
│   ├── common/
│   │   └── logging.middleware.ts       # HTTP request/response logger
│   ├── app.module.ts                   # Root module — TypeORM + ConfigModule + middleware
│   └── main.ts                         # Bootstrap, CORS (any localhost port), global prefix
└── .env                                # DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME

src/                          # React frontend
├── api/
│   └── searchApi.ts          # HTTP client — types + fetch wrappers + module cache
├── components/
│   └── AddEditCustomerModal.tsx  # Shared add/edit modal with validation
├── hooks/
│   └── useRecentSearches.ts  # Server-state layer — TanStack Query wrappers
├── pages/
│   └── SearchPage.tsx        # UI layer — rendering and local interaction state
├── App.tsx                   # QueryClientProvider root
├── index.css                 # Tailwind CSS v4 import + global reset
└── main.tsx                  # React DOM entry point

skills/                       # Per-topic coding skill documents
```

---

## Layer Responsibilities

### Backend — `backend/src/`

The NestJS application owns all data persistence. It exposes a REST API at `http://localhost:3000/api` with a global `/api` prefix, CORS enabled for any localhost port (regex `^http://localhost(:\d+)?$`), and TypeORM migrations run automatically on start (`migrationsRun: true`, `synchronize: false`).

**`customers` module**

| Route | Method | Service method | Description |
|---|---|---|---|
| `/api/customers` | GET | `findAll()` | All customers, ordered by name |
| `/api/customers/search?q=` | GET | `search(query)` | `ILIKE` filter on name, email, account_number |
| `/api/customers/suggestions?q=` | GET | `suggestions(query)` | Top 10 label+type pairs from matching customers |
| `/api/customers` | POST | `create(dto)` | Creates customer — returns full `Customer[]`. 409 on duplicate email/account |
| `/api/customers/:id` | PATCH | `update(id, dto)` | Partial update — returns full `Customer[]`. 409 on conflict, 404 if not found |

Both `create` and `update` check for unique constraint violations before saving and return the complete updated list, enabling `setQueryData` on the frontend.

**`recent-searches` module**

| Route | Method | Service method | Description |
|---|---|---|---|
| `/api/recent-searches` | GET | `findAll()` | Latest 5, ordered by `lastSearchedAt DESC` |
| `/api/recent-searches` | POST | `save(query, area)` | Dedupes (case-insensitive), inserts, caps at 5 |
| `/api/recent-searches/:id` | DELETE | `remove(id)` | Deletes by UUID, returns updated list |
| `/api/recent-searches` | DELETE | `clearAll()` | Truncates table, returns `[]` |

Every mutating endpoint returns the full updated `RecentSearch[]`, enabling `setQueryData` on the frontend.

**`database` module**

Provides `SeederService` which implements `OnApplicationBootstrap`. Seeds 10 default customers after migrations complete, only when the table is empty (idempotent).

**`common/logging.middleware.ts`**

Logs every HTTP request with method, URL, status code, and response time. Applied globally via `AppModule.configure()`.

---

### `src/api/searchApi.ts` — Frontend HTTP Client

The only frontend file that knows about the backend URL or fetch mechanics. Imports no React or TanStack Query code.

| Export | Type | Description |
|---|---|---|
| `Customer` | interface | `id`, `name`, `email`, `accountNumber` |
| `CustomerInput` | interface | `name`, `email`, `accountNumber` (no `id`) — used for create/update bodies |
| `RecentSearch` | interface | `id`, `query`, `searchArea`, `lastSearchedAt` |
| `Suggestion` | interface | `label`, `type` (`name` \| `email` \| `accountNumber`) |
| `getAllCustomers()` | async | `GET /api/customers` — cached in module after first call |
| `setCachedCustomers(list)` | sync | Overwrites the module cache after create/update mutations |
| `searchCustomers(input)` | async | `GET /api/customers/search?q=` |
| `createCustomer(input)` | async | `POST /api/customers` — returns full `Customer[]` |
| `updateCustomer(id, input)` | async | `PATCH /api/customers/:id` — returns full `Customer[]` |
| `getRecentSearches()` | async | `GET /api/recent-searches` |
| `saveRecentSearch(input)` | async | `POST /api/recent-searches` |
| `removeRecentSearch(id)` | async | `DELETE /api/recent-searches/:id` |
| `clearAllRecentSearches()` | async | `DELETE /api/recent-searches` |

`getAllCustomers` caches its response in a module-level `cachedCustomers` variable. `setCachedCustomers` keeps it in sync after mutations. This lets `displayedCustomers` in `SearchPage` filter synchronously without extra network calls.

---

### `src/components/AddEditCustomerModal.tsx` — Add / Edit Modal

Shared modal used for both adding and editing customers. Receives `initial?: Customer` (undefined = add mode), `onSave`, `onClose`, `isSubmitting`, and `error` as props.

- Closes on Escape key or backdrop click
- Auto-focuses first field on open
- Forces account number to uppercase via `toUpperCase()` on change
- Displays server error messages (duplicate email/account) inline
- Delegates all mutation logic to the parent (`SearchPage`)

---

### `src/hooks/useRecentSearches.ts` — Server-State Layer

Wraps all recent-search API calls in TanStack Query primitives. Owns the cache key `["recent-searches", "customers"]`. All mutations write their response directly into the cache via `setQueryData`.

---

### `src/pages/SearchPage.tsx` — UI Layer

Holds only local interaction state. All persistent state lives in the query cache.

**Local state:**
- `inputValue` — controlled input string
- `dropdownOpen` — whether the dropdown is visible
- `modal` — `null | { mode: "add" } | { mode: "edit"; customer: Customer }`
- `modalError` — string | null surfaced from mutation errors

**Derived values (no state):**
- `trimmedInput` — `inputValue.trim()`
- `allCustomers` — `allCustomersQuery.data ?? []`
- `displayedCustomers` — `useMemo` filter of `allCustomers` by `trimmedInput`
- `suggestedCustomers` — `trimmedInput ? displayedCustomers.slice(0, 5) : []`
- `hasRecent`, `hasSuggestions`, `showDropdown` — boolean flags

**Queries / mutations in this file:**
- `useQuery(["customers", "all"])` — fetches all customers once; `staleTime: Infinity`
- `searchMutation` — `POST` to save recent search after explicit search
- `createMutation` — `POST /customers`, calls `applyCustomerUpdate` on success
- `updateMutation` — `PATCH /customers/:id`, calls `applyCustomerUpdate` on success

**`applyCustomerUpdate`** — called by both create and update on success. Calls `setCachedCustomers` (module cache) and `queryClient.setQueryData(["customers","all"], updated)` atomically.

**Components in this file:**
- `SearchPage` — page orchestrator
- `CustomerCard` — card with hover-reveal Edit button
- `SkeletonCard` — animated placeholder during initial load

---

## Data Flow

```
App mounts
  │
  ├─ useQuery(["customers", "all"]) → GET /api/customers
  │       └─ Customer[] cached (staleTime: Infinity) + module cache populated
  │               └─ displayedCustomers = allCustomers (unfiltered)
  │
  └─ useQuery(["recent-searches", "customers"]) → GET /api/recent-searches
          └─ RecentSearch[] cached (latest 5)

User types
  │
  ├─ onChange → inputValue (useState)
  │                │
  │                └─ useMemo → filter allCustomers [sync, in-memory]
  │                                 └─ displayedCustomers updates instantly
  │                                 └─ suggestedCustomers = top 5 → dropdown
  │
  └─ Search button / Enter
            │
            ▼
      searchMutation.mutate(query)   [saves to recent searches only]
            │  POST /api/recent-searches
            └─ onSuccess(RecentSearch[]) → setQueryData → dropdown updates

User clicks "+ Add Customer"
  └─ modal = { mode: "add" }
        └─ AddEditCustomerModal opens
              └─ onSave → createMutation.mutate(input)
                    │  POST /api/customers
                    └─ onSuccess(Customer[]) → setCachedCustomers + setQueryData
                          └─ displayedCustomers recomputes → grid updates

User clicks "Edit" on a card
  └─ modal = { mode: "edit", customer }
        └─ AddEditCustomerModal opens (pre-filled)
              └─ onSave → updateMutation.mutate({ id, input })
                    │  PATCH /api/customers/:id
                    └─ onSuccess(Customer[]) → setCachedCustomers + setQueryData
                          └─ displayedCustomers recomputes → grid updates

User opens dropdown (empty input)
  └─ recentSearches from cache → "Recent searches" section (up to 5)

User types in input
  └─ suggestedCustomers (top 5, in-memory) → "Suggestions" section
     Each row: name · email · account# on one line
     If both exist → divider between sections

User clicks ✕ on a recent search
  └─ removeSearch(id) → DELETE /api/recent-searches/:id
          └─ onSuccess(RecentSearch[]) → setQueryData → dropdown updates

User clicks "Clear all"
  └─ clearAll() → DELETE /api/recent-searches
          └─ onSuccess([]) → setQueryData → dropdown closes
```

---

## State Ownership

| State | Owner | Lifetime |
|---|---|---|
| `inputValue` | `useState` in `SearchPage` | Until cleared or unmount |
| `dropdownOpen` | `useState` in `SearchPage` | Until closed or outside click |
| `modal` | `useState` in `SearchPage` | Until closed |
| `modalError` | `useState` in `SearchPage` | Until modal closes or next submit |
| Recent searches | TanStack Query `["recent-searches", "customers"]` | Until page reload |
| All customers | TanStack Query `["customers", "all"]` (`staleTime: Infinity`) | Until page reload |
| Module cache | `cachedCustomers` in `searchApi.ts` | Until page reload |
| Customers (persistent) | PostgreSQL via TypeORM | Forever (survives restarts) |
| Recent searches (persistent) | PostgreSQL via TypeORM | Forever (survives restarts) |

---

## Key Design Decisions

**Real-time filtering in-memory, not network.**
`displayedCustomers` is derived from the cached all-customers list via `useMemo` on every keystroke. No debounce, no network call during typing. At ~50k+ records, move to a backend search endpoint with `pg_trgm`.

**`setQueryData` instead of `invalidateQueries`.**
Every mutating backend endpoint returns the complete updated list. Writing it directly into the cache eliminates a redundant GET and makes the UI feel instant.

**Module cache kept in sync with query cache.**
`setCachedCustomers` is called alongside `setQueryData` after every customer mutation. This keeps the suggestion filter source consistent with what's displayed in the grid.

**Add and edit share one modal component.**
`AddEditCustomerModal` is mode-driven via the `initial` prop. Add mode = no `initial`; edit mode = `initial` pre-fills all fields. All mutation logic stays in `SearchPage`.

**Conflict detection before save.**
`CustomersService.create` and `update` both query for duplicate email or account number before writing and throw `ConflictException` (409). The frontend extracts the `message` field from the error body and surfaces it inline in the modal.

**Recent search cap enforced immediately, not via background job.**
The cap (5) is applied synchronously in the same request flow — delete oldest entries after insert. The response always returns the correct trimmed list. A background job would allow the list to briefly exceed the cap, causing a flash of extra items.

**Migrations over `synchronize: true`.**
Schema is managed via explicit TypeORM migration files (`migrationsRun: true`). `synchronize: false` prevents accidental data loss on entity changes.

**Seeding on `OnApplicationBootstrap`.**
`SeederService` fires after migrations complete, checks the row count, and seeds only when the table is empty (idempotent).

**CORS accepts any localhost port.**
`main.ts` uses a regex origin (`^http://localhost(:\d+)?$`) so any Vite port works without config changes. Set `CORS_ORIGIN` env var to lock down in production.

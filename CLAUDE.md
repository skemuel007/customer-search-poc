# CLAUDE.md

Guidelines for AI-assisted work on this project.

## Project Purpose

A full-stack React + TypeScript POC demonstrating customer search with real-time filtering, add/edit customers, recent searches, autocomplete suggestions, and TanStack Query cache management. The frontend talks to a NestJS REST API backed by PostgreSQL.

## Stack

### Frontend
- React 19 + TypeScript 6
- Vite 8 (with React Compiler via `babel-plugin-react-compiler`)
- TanStack Query v5
- Tailwind CSS v4 (via `@tailwindcss/vite` plugin)
- No component library

### Backend
- NestJS 11 + TypeScript
- TypeORM 0.3 with `synchronize: false` + `migrationsRun: true`
- PostgreSQL 16 (via Docker Compose)
- `@nestjs/config` for `.env` loading

## Folder Conventions

```
backend/src/customers/         NestJS module — entity, service, controller, dto/
backend/src/recent-searches/   NestJS module — entity, service, controller
backend/src/database/          Seeder, TypeORM CLI config, migration files
backend/src/common/            Shared middleware (logging)
backend/src/app.module.ts      Root module — TypeORM + ConfigModule + middleware wiring
backend/.env                   DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
src/api/                       Frontend HTTP client — types + fetch functions. No React imports.
src/components/                Shared UI components (modals, etc.)
src/hooks/                     TanStack Query wrappers only. One hook per domain concept.
src/pages/                     Page-level components. Local state + hook composition only.
skills/                        Per-topic coding skill documents.
docker-compose.yml             PostgreSQL container definition.
```

## Detailed Rules

Full rules are documented in the `skills/` folder. Key references:

| Topic | File |
|---|---|
| TypeScript, naming, functions, comments | [skills/coding-standards.md](./skills/coding-standards.md) |
| `useState` vs `useQuery`, `setQueryData`, anti-patterns | [skills/state-management.md](./skills/state-management.md) |
| Component extraction, keys, refs, loading states | [skills/component-patterns.md](./skills/component-patterns.md) |
| Frontend HTTP client, backend REST API, NestJS + TypeORM | [skills/api-layer.md](./skills/api-layer.md) |
| NestJS module structure, entities, seeding, CORS | [skills/backend-patterns.md](./skills/backend-patterns.md) |
| Tailwind class ordering, palette, skeleton states | [skills/tailwind-conventions.md](./skills/tailwind-conventions.md) |
| Bottlenecks, thresholds, mitigations | [skills/performance.md](./skills/performance.md) |
| `useQuery`, `useMutation`, `setQueryData` patterns | [skills/tanstack-query-patterns.md](./skills/tanstack-query-patterns.md) |

## Non-Negotiable Rules (summary)

### State
- Recent searches are **server state** — TanStack Query only. Never `useState`.
- After every mutation that returns an updated list, use `queryClient.setQueryData`. Do not call `invalidateQueries`.
- Search results / displayed customers are **derived** from `allCustomersQuery.data` via `useMemo`. Do not mirror into a separate `useState`.
- All-customers list lives in `useQuery(["customers", "all"])` with `staleTime: Infinity`.

### Frontend API layer (`src/api/searchApi.ts`)
- No React or TanStack Query imports.
- Every function maps 1:1 to a backend endpoint.
- Every customer mutation endpoint returns the **full updated `Customer[]`** — the service enforces this.
- Every recent-search mutation endpoint returns the **full updated `RecentSearch[]`**.
- `getAllCustomers` caches its result in `cachedCustomers` for synchronous in-memory filtering.
- `setCachedCustomers` must be called alongside `setQueryData` after any customer mutation to keep both caches in sync.

### Backend
- Each domain concept is its own NestJS module (entity + service + controller + module file).
- DTOs live in `dto/` subfolder of the domain module and use `class-validator` decorators.
- Every `DELETE` and `POST /recent-searches` endpoint returns the full updated `RecentSearch[]`.
- Every `POST` and `PATCH /customers` endpoint returns the full updated `Customer[]`.
- `synchronize: false` — schema changes go through migration files only.
- Seed data is inserted in `OnApplicationBootstrap` (after migrations) only when the table is empty.
- All DB credentials are read from environment variables via `ConfigService`. Never hardcode.

### Styling
- Tailwind utility classes only. No inline `style` props.
- Do not use `@apply`.
- No additional Tailwind plugins.

### TypeScript
- No `any`. Use `unknown` + narrowing.
- All exported shapes defined as explicit interfaces in `src/api/searchApi.ts`.
- Run `npx tsc --noEmit` (frontend) and `npm run build` (backend) before considering any task complete.

### Caps
- Recent searches: latest **5** — enforced immediately in `RecentSearchesService.save` via synchronous DB-level delete (not a background job).
- Suggestions: top **5** — `suggestedCustomers = trimmedInput ? displayedCustomers.slice(0, 5) : []` in `SearchPage`.

## Commands

### Frontend (repo root)
```bash
npm run dev       # Start Vite dev server
npm run build     # Type-check + Vite production build
npm run lint      # ESLint
npx tsc --noEmit  # Type-check only
```

### Backend (`backend/`)
```bash
npm run start:dev          # NestJS in watch mode
npm run build              # Compile TypeScript
npm run lint               # ESLint
npm run migration:generate # Generate migration from entity diff (requires live DB)
npm run migration:create   # Create empty migration file
npm run migration:run      # Run pending migrations
npm run migration:revert   # Revert last migration
```

### Database
```bash
docker compose up -d    # Start PostgreSQL
docker compose down     # Stop (data persists)
docker compose down -v  # Stop and wipe all data
```

## What Not To Do

- Do not use `localStorage` or `sessionStorage`.
- Do not install a UI component library.
- Do not use `invalidateQueries` where `setQueryData` is sufficient.
- Do not debounce the card grid or suggestion list — both filter in memory synchronously.
- Do not add `useCallback` or `memo` manually — the React Compiler handles this.
- Do not mix inline `style` props with Tailwind classes on the same element.
- Do not use `@apply` in CSS.
- Do not enable `synchronize: true` — all schema changes go through migrations.
- Do not hardcode database credentials — always use `ConfigService` / `.env`.
- Do not call `setCachedCustomers` without also calling `setQueryData`, or vice versa — both must stay in sync.

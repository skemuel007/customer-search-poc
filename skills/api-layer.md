# API Layer

How the frontend HTTP client is structured and how it maps to the backend REST API.

---

## Overview

There are two distinct "API layer" files in this project:

| File | Role |
|---|---|
| `src/api/searchApi.ts` | Frontend HTTP client — types + `fetch` wrappers |
| `backend/src/*/` | NestJS modules — entities, services, controllers |

The frontend never talks to the database directly. It calls the NestJS REST API, which owns all persistence.

---

## Frontend — `src/api/searchApi.ts`

### Purpose

The only frontend file that knows the backend base URL or how HTTP requests are made. Imports no React or TanStack Query code. All other frontend files import types and functions from here.

### Type definitions

```ts
export interface Customer {
  id: string;
  name: string;
  email: string;
  accountNumber: string;
}

export interface CustomerInput {
  name: string;
  email: string;
  accountNumber: string;
}

export interface RecentSearch {
  id: string;
  query: string;
  searchArea: "customers";
  lastSearchedAt: string;
}

export interface Suggestion {
  label: string;
  type: "name" | "email" | "accountNumber";
}
```

### Function → endpoint mapping

| Frontend function | HTTP | Backend route |
|---|---|---|
| `getAllCustomers()` | GET | `/api/customers` |
| `searchCustomers({ query })` | GET | `/api/customers/search?q=` |
| `createCustomer(input)` | POST | `/api/customers` — returns `Customer[]` |
| `updateCustomer(id, input)` | PATCH | `/api/customers/:id` — returns `Customer[]` |
| `getRecentSearches()` | GET | `/api/recent-searches` |
| `saveRecentSearch({ query, searchArea })` | POST | `/api/recent-searches` |
| `removeRecentSearch(id)` | DELETE | `/api/recent-searches/:id` |
| `clearAllRecentSearches()` | DELETE | `/api/recent-searches` |

### Module-level customer cache

`getAllCustomers` stores its response in a module-level variable after the first call. `SearchPage` filters this via `useMemo` synchronously on every keystroke. After any customer mutation, `setCachedCustomers` keeps it in sync.

```ts
let cachedCustomers: Customer[] = [];

export async function getAllCustomers(): Promise<Customer[]> {
  if (cachedCustomers.length > 0) return cachedCustomers;
  const data = await get<Customer[]>("/customers");
  cachedCustomers = data;
  return data;
}

export function setCachedCustomers(customers: Customer[]): void {
  cachedCustomers = customers;
}
```

Always call `setCachedCustomers` alongside `queryClient.setQueryData` after a mutation — both caches must stay in sync.

### Error handling

Non-2xx responses throw an `Error` with the message extracted from the response JSON body (`message` field from NestJS `HttpException`). This surfaces validation errors and conflict messages (409) inline in the modal.

```ts
function extractMessage(body: string, fallback: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: string | string[] };
    const msg = parsed.message;
    return Array.isArray(msg) ? msg.join(", ") : (msg ?? fallback);
  } catch {
    return fallback;
  }
}
```

### Rules

- **No React, no TanStack Query.** The client is framework-agnostic.
- **Every customer mutation returns `Customer[]`** — the backend guarantees this.
- **Every recent-search mutation returns `RecentSearch[]`** — the backend guarantees this.
- **Throw on non-OK responses** so TanStack Query's `isError` state triggers correctly.

### Adding a new frontend function

Checklist:
- [ ] Add the corresponding backend route first (see [skills/backend-patterns.md](./backend-patterns.md))
- [ ] Add a typed fetch call using the `get`, `post`, `patch`, or `del` helper
- [ ] Export it and wire up a `useQuery` or `useMutation` in the appropriate hook or page
- [ ] Update `ARCHITECTURE.md` with the new endpoint

---

## Backend — `backend/src/`

See [skills/backend-patterns.md](./backend-patterns.md) for the full breakdown of module structure, entities, services, controllers, DTOs, seeding, and TypeORM rules.

### Endpoint contract

Every mutating endpoint returns the **full updated collection**:

- `POST /api/customers` → `Customer[]`
- `PATCH /api/customers/:id` → `Customer[]`
- `POST /api/recent-searches` → `RecentSearch[]`
- `DELETE /api/recent-searches/:id` → `RecentSearch[]`
- `DELETE /api/recent-searches` → `[]`

This is what allows the frontend to call `setQueryData` instead of triggering a re-fetch.

### Data integrity rules in `RecentSearchesService.save`

1. **Trim the query** before any comparison or storage.
2. **Do not save an empty string.** Return the current list unchanged.
3. **Deduplicate case-insensitively** — delete any existing row with the same `LOWER(query)` and `search_area` before inserting.
4. **Insert the new entry** — `lastSearchedAt` is set by `@CreateDateColumn`.
5. **Cap at 5** — after inserting, fetch all rows ordered by `lastSearchedAt DESC`, delete any beyond index 5 immediately (not via background job).

```ts
private static readonly CAP = 5;

async save(query: string, searchArea = "customers"): Promise<RecentSearch[]> {
  const trimmed = query.trim();
  if (!trimmed) return this.findAll();

  await this.repo.createQueryBuilder().delete()
    .where("LOWER(query) = LOWER(:q) AND search_area = :area", { q: trimmed, area: searchArea })
    .execute();

  await this.repo.save(this.repo.create({ query: trimmed, searchArea }));

  const all = await this.repo.find({ order: { lastSearchedAt: "DESC" } });
  if (all.length > RecentSearchesService.CAP) {
    await this.repo.delete(all.slice(RecentSearchesService.CAP).map((r) => r.id));
  }

  return this.findAll();
}
```

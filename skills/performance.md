# Performance

What is fast, what will break at scale, and how to fix each bottleneck.

---

## What Is Fast Today

### Synchronous suggestion filtering from the in-memory cache
`getSuggestionsFromCache` runs a single pass over `cachedCustomers` (the already-fetched all-customers list) with a `Set` for deduplication. No network call, no debounce. `useMemo` recomputes it only when the trimmed input string changes.

```ts
const suggestions = useMemo(() => getSuggestionsFromCache(trimmedInput), [trimmedInput]);
```

At 10 records: < 0.01 ms per keystroke.
At 10,000 records: < 1 ms per keystroke (single linear scan, O(n)).
At 100,000 records: consider a server-side typeahead endpoint with `pg_trgm`.

### All-customers fetched once with `staleTime: Infinity`
The customer list is treated as session-static. It is fetched once on app mount via `useQuery(["customers", "all"])` and cached indefinitely. No re-fetches on window focus, remount, or navigation.

```ts
const allCustomersQuery = useQuery({
  queryKey: ["customers", "all"],
  queryFn: getAllCustomers,
  staleTime: Infinity,
});
```

Without `staleTime: Infinity`: re-fetches on every window focus and component remount.
With `staleTime: Infinity`: one GET per page load.

### `setQueryData` instead of `invalidateQueries`
After every mutation, the backend returns the complete updated recent-search list. This is written directly into the TanStack Query cache — no extra GET request is made. The UI reflects the new state in the same render cycle as the mutation response.

```ts
onSuccess: (updatedList) => {
  queryClient.setQueryData(["recent-searches", "customers"], updatedList);
},
```

Without this pattern: 2 round-trips per user action (POST → GET).
With this pattern: 1 round-trip per user action (POST only).

### PostgreSQL `ILIKE` search
Search queries are handled by the database. `ILIKE` on `name`, `email`, and `account_number` returns only matching rows — no full scan in application memory.

```ts
.where("c.name ILIKE :q OR c.email ILIKE :q OR c.account_number ILIKE :q", { q: `%${query}%` })
```

### React Compiler
The Vite template enables `babel-plugin-react-compiler`. It analyses the component tree at build time and inserts memoization automatically. Manual `useCallback` and `memo` calls are not needed.

### Cap enforcement at the service layer
Both recent searches (cap: 10) and suggestions (cap: 10) are bounded at the source. The dropdown never renders more than 20 rows total.

### Skeleton cards prevent layout shift
During a search, six skeleton cards are rendered in place of results. They match the real card dimensions, so no reflow occurs when results arrive. This is a Cumulative Layout Shift (CLS) optimisation.

---

## Bottlenecks at Scale

### 1. `getSuggestionsFromCache` linear scan over all-customers list

| Threshold | Symptom | Mitigation |
|---|---|---|
| ~50,000 records | Keystroke lag > 16 ms | Move to `GET /api/customers/suggestions?q=` with `pg_trgm` index |
| ~200,000 records | Slow initial `getAllCustomers` fetch | Stop prefetching everything; use the suggestions endpoint exclusively |

Enable trigram search on the backend:

```sql
-- Run once in the database
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_customers_name_trgm ON customers USING gin (name gin_trgm_ops);
CREATE INDEX idx_customers_email_trgm ON customers USING gin (email gin_trgm_ops);
```

Then the existing `ILIKE` query benefits from the index automatically.

### 2. Fetching all customers on mount

| Threshold | Symptom | Mitigation |
|---|---|---|
| ~1,000 records | Perceptible load time on first visit | Paginate `GET /api/customers` |
| ~10,000 records | Large payload blocks render | Move suggestions fully server-side; stop fetching all customers |

### 3. All search results rendered at once

| Threshold | Symptom | Mitigation |
|---|---|---|
| ~100 results | Slow initial paint | Add virtual scrolling (TanStack Virtual) |
| ~500 results | UI freeze on render | Add `page` + `pageSize` to `GET /api/customers/search` |

```ts
// Backend sketch — paginated search
async search(query: string, page = 0, pageSize = 20): Promise<Customer[]> {
  return this.repo.createQueryBuilder("c")
    .where("c.name ILIKE :q OR c.email ILIKE :q OR c.account_number ILIKE :q", { q: `%${query}%` })
    .orderBy("c.name", "ASC")
    .skip(page * pageSize)
    .take(pageSize)
    .getMany();
}
```

### 4. No request deduplication on the search mutation

`useMutation` does not deduplicate concurrent calls. If the user clicks Search rapidly, multiple requests can be in-flight simultaneously. In production:

- Debounce the search trigger (300–500 ms is standard for explicit search actions).
- Or use `useQuery` with `enabled` instead of `useMutation` if search should be reactive to input.

### 5. `synchronize: true` in TypeORM

Auto-sync is fast for development but dangerous in production — it can drop columns or tables on schema changes.

In production: disable `synchronize`, generate TypeORM migrations, and run them explicitly on deploy.

```ts
// production app.module.ts
synchronize: false,
migrations: ["dist/migrations/*.js"],
migrationsRun: true,
```

---

## Metrics to Watch in Production

| Metric | Tool | Target |
|---|---|---|
| Time to first suggestion | Browser DevTools Performance tab | < 16 ms (one frame) |
| `GET /api/customers` response | Network tab | < 200 ms p95 |
| `GET /api/customers/search` response | Network tab | < 300 ms p95 |
| Layout shift on results load | Lighthouse CLS | < 0.1 |
| Re-render count on keystroke | React DevTools Profiler | 1 render per keystroke |
| Cache hit rate | TanStack Query Devtools | All-customers: 100% after first load; Recent searches: ~100% between page loads |
| DB query time | PostgreSQL `EXPLAIN ANALYZE` | ILIKE search: < 50 ms at 10k rows |

# State Management

How state is categorised, where it lives, and how it flows through the application.

---

## The Two Categories of State

### Local UI state — `useState`
Ephemeral interaction state that belongs to a single component and has no value to anything outside it.

Examples in this project:
- `inputValue` — the current text in the search input
- `dropdownOpen` — whether the suggestion dropdown is visible
- `modal` — which modal is open and its initial data (`null | { mode: "add" } | { mode: "edit"; customer }`)
- `modalError` — inline error string from the last failed mutation

Rules:
- Never lift local state higher than the component that owns it.
- Never cache local state in TanStack Query.
- Reset it explicitly when the user action that created it is complete (e.g. `setDropdownOpen(false)` after selecting a result).

### Server state — TanStack Query
Any data that originates from (or is persisted to) a remote source, even a mocked one. Characterised by having a lifecycle independent of any single component: it can be stale, loading, or error.

Examples in this project:
- Recent searches — fetched, saved, removed, cleared via async API functions
- All customers — fetched once on mount, updated after create/update mutations via `setQueryData`

Rules:
- Never duplicate server state into `useState`. The query cache is the single source of truth.
- Always provide a `queryKey` that uniquely identifies the data. Use an array: `["recent-searches", "customers"]`.
- After a mutation that returns the complete updated collection, write it directly into the cache with `setQueryData`. Do not trigger a re-fetch.

---

## TanStack Query Primitives Used

### `useQuery` — background data
Used for data that should be fetched automatically when the component mounts and kept fresh.

```ts
const recentSearchesQuery = useQuery({
  queryKey: ["recent-searches", "customers"],
  queryFn: getRecentSearches,
});
```

The query fetches on mount, is shared across all consumers of the same key, and re-renders dependents when it updates.

### `useMutation` — explicit user actions
Used for operations the user triggers intentionally: search, save, remove, clear.

```ts
const searchMutation = useMutation({
  mutationFn: (query: string) => searchCustomers({ query }),
  onSuccess: (_data, query) => saveSearch(query),
});
```

Key properties available from every mutation:
| Property | Meaning |
|---|---|
| `isPending` | Request is in-flight |
| `isSuccess` | Last call completed successfully |
| `isError` | Last call threw |
| `data` | Result of the last successful call |
| `error` | Error from the last failed call |
| `variables` | Arguments passed to the last `mutate()` call |
| `reset()` | Clear data/error back to idle |

### `queryClient.setQueryData` — instant cache update
After any mutation that returns the full updated state, write the result directly into the cache. This replaces `invalidateQueries` + re-fetch in cases where the server already told you the new state.

```ts
onSuccess: (updatedList: RecentSearch[]) => {
  queryClient.setQueryData(["recent-searches", "customers"], updatedList);
},
```

---

## State Ownership Table

| State | Type | Owner | Lifetime |
|---|---|---|---|
| `inputValue` | Local UI | `SearchPage` | Until cleared or page unmounts |
| `dropdownOpen` | Local UI | `SearchPage` | Until closed or outside click |
| `modal` | Local UI | `SearchPage` | Until closed |
| `modalError` | Local UI | `SearchPage` | Until modal closes or next submit |
| `displayedCustomers` | Derived | `useMemo` in `SearchPage` | Recomputed on `allCustomers` or `trimmedInput` change |
| `suggestedCustomers` | Derived | Inline slice in `SearchPage` | Recomputed on `displayedCustomers` change |
| Recent searches | Server (query) | TanStack Query `["recent-searches", "customers"]` | Until page reload (persisted in DB) |
| All customers | Server (query) | TanStack Query `["customers", "all"]` (`staleTime: Infinity`) | Until page reload |
| Module cache | Derived | `cachedCustomers` in `searchApi.ts` | Until page reload; kept in sync via `setCachedCustomers` |

---

## Anti-Patterns to Avoid

### Mirroring server state into `useState`
```ts
// Bad — two sources of truth
const [results, setResults] = useState<Customer[]>([]);
const searchMutation = useMutation({
  onSuccess: (data) => setResults(data), // now state is duplicated
});

// Good — mutation data IS the state
const results = searchMutation.data ?? [];
```

### Calling `invalidateQueries` when `setQueryData` is sufficient
```ts
// Bad — triggers an unnecessary GET after a POST
onSuccess: async () => {
  await queryClient.invalidateQueries({ queryKey: ["recent-searches", "customers"] });
},

// Good — POST response contains the new state; write it directly
onSuccess: (updatedList) => {
  queryClient.setQueryData(["recent-searches", "customers"], updatedList);
},
```

### Storing derived values as state
```ts
// Bad — displayedCustomers is derived; storing it adds a sync problem
const [displayed, setDisplayed] = useState<Customer[]>([]);
useEffect(() => {
  setDisplayed(filterCustomers(allCustomers, trimmedInput));
}, [allCustomers, trimmedInput]);

// Good — derive synchronously with useMemo
const displayedCustomers = useMemo(() => {
  const q = trimmedInput.toLowerCase();
  if (!q) return allCustomers;
  return allCustomers.filter((c) =>
    c.name.toLowerCase().includes(q) ||
    c.email.toLowerCase().includes(q) ||
    c.accountNumber.toLowerCase().includes(q),
  );
}, [allCustomers, trimmedInput]);
```

### Forgetting to sync the module cache after a mutation
```ts
// Bad — setQueryData updates the React Query cache but not the module-level cachedCustomers
queryClient.setQueryData(CUSTOMERS_KEY, updated);

// Good — always call both
setCachedCustomers(updated);
queryClient.setQueryData(CUSTOMERS_KEY, updated);
```

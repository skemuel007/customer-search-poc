# TanStack Query Patterns

How TanStack Query v5 is used in this project, with rules and worked examples for each pattern.

---

## Setup

One `QueryClient` is created at the application root, outside any component, so it is never recreated on re-render.

```tsx
// App.tsx
const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SearchPage />
    </QueryClientProvider>
  );
}
```

---

## Pattern 1 — `useQuery` for background data

Use `useQuery` for data that should load automatically when a component mounts.

```ts
// useRecentSearches.ts
const recentSearchesQuery = useQuery({
  queryKey: ["recent-searches", "customers"],
  queryFn: getRecentSearches,
});

// SearchPage.tsx — fetched once, never re-fetched
const allCustomersQuery = useQuery({
  queryKey: ["customers", "all"],
  queryFn: getAllCustomers,
  staleTime: Infinity,
});
```

**Query key rules:**
- Always an array: `["entity", "filter"]`
- Must uniquely identify the data subset
- Changing any element of the key triggers a new fetch

**`staleTime: Infinity`** tells TanStack Query to never treat this data as stale — no re-fetch on window focus or remount. Use this only for session-static data (e.g. a seeded reference list).

**What you get:**
```ts
recentSearchesQuery.data      // RecentSearch[] | undefined
recentSearchesQuery.isLoading // true on first load, false after
recentSearchesQuery.isError   // true if queryFn threw
recentSearchesQuery.error     // the thrown value
```

**Safe default for missing data:**
```ts
const recentSearches = recentSearchesQuery.data ?? [];
const allCustomers = allCustomersQuery.data ?? [];
```

---

## Pattern 2 — `useMutation` for user-triggered actions

Use `useMutation` for operations that the user explicitly triggers: search, save, remove, clear.

```ts
const searchMutation = useMutation({
  mutationFn: (query: string) => searchCustomers({ query }),
  onSuccess: (_data, query) => saveSearch(query),
});
```

**Trigger it:**
```ts
searchMutation.mutate("John");
```

**Read its state:**
```ts
searchMutation.isPending    // in-flight
searchMutation.isSuccess    // last call succeeded
searchMutation.isError      // last call threw
searchMutation.data         // result of last successful call
searchMutation.error        // error from last failed call
searchMutation.variables    // args passed to the last mutate() call
```

**Reset back to idle:**
```ts
searchMutation.reset();
// clears data, error, and status — used when user clears the search
```

---

## Pattern 3 — `setQueryData` for instant cache updates

When a mutation returns the complete updated state, write it directly into the cache. This eliminates the extra GET that `invalidateQueries` would trigger.

```ts
const saveRecentSearchMutation = useMutation({
  mutationFn: (query: string) => saveRecentSearch({ query, searchArea: "customers" }),
  onSuccess: (updatedList: RecentSearch[]) => {
    queryClient.setQueryData(["recent-searches", "customers"], updatedList);
  },
});
```

The cache update is synchronous. Any component subscribed to `["recent-searches", "customers"]` re-renders immediately, in the same event loop tick as the `onSuccess` callback.

**When to use `setQueryData`:**
- The mutation response contains the full updated collection
- You want zero-latency cache updates

**When to use `invalidateQueries` instead:**
- The mutation returns only the changed item and you need a fresh GET to know the full new state
- The server may have applied additional transformations you cannot predict client-side

---

## Pattern 4 — Shared cache key constant

Define the query key as a `const` tuple so it is reused without risk of typos.

```ts
const RECENT_SEARCHES_KEY = ["recent-searches", "customers"] as const;

useQuery({ queryKey: RECENT_SEARCHES_KEY, queryFn: getRecentSearches });
queryClient.setQueryData(RECENT_SEARCHES_KEY, updatedList);
```

`as const` narrows the type from `string[]` to `readonly ["recent-searches", "customers"]`, which catches mismatches at compile time.

---

## Pattern 5 — Centralising all mutations in one hook

All recent-search operations (fetch, save, remove, clear) are grouped in `useRecentSearches`. The hook owns the cache key and exposes clean named methods.

```ts
// useRecentSearches.ts
export function useRecentSearches() {
  const queryClient = useQueryClient();

  const recentSearchesQuery = useQuery({ ... });
  const saveRecentSearchMutation = useMutation({ ... });
  const removeRecentSearchMutation = useMutation({ ... });
  const clearAllMutation = useMutation({ ... });

  return {
    recentSearches: recentSearchesQuery.data ?? [],
    isLoadingRecent: recentSearchesQuery.isLoading,
    recentError: recentSearchesQuery.error,
    saveSearch: saveRecentSearchMutation.mutate,
    removeSearch: removeRecentSearchMutation.mutate,
    clearAll: clearAllMutation.mutate,
  };
}
```

**Benefits:**
- `SearchPage` never imports a query key or calls `queryClient` directly
- Adding a new operation (e.g. rename) means one change in the hook, not in every consumer
- Unit tests can mock the hook at the module boundary

---

## Anti-Patterns

### Using `useQuery` for search results
Search is user-triggered, not background-fetched. `useQuery` would refetch on window focus and stale-time expiry, producing confusing UX.

```ts
// Bad — will refetch on tab focus, etc.
const resultsQuery = useQuery({
  queryKey: ["search", query],
  queryFn: () => searchCustomers({ query }),
  enabled: !!query,
});

// Good — stays idle until the user acts
const searchMutation = useMutation({ mutationFn: ... });
```

### Calling `invalidateQueries` when the mutation already returned the new state
```ts
// Bad — two round-trips for a single user action
onSuccess: async () => {
  await queryClient.invalidateQueries({ queryKey: RECENT_SEARCHES_KEY });
},

// Good — one round-trip; mutation response IS the new state
onSuccess: (updatedList) => {
  queryClient.setQueryData(RECENT_SEARCHES_KEY, updatedList);
},
```

### Creating `QueryClient` inside a component
```tsx
// Bad — new client (and empty cache) on every render
function App() {
  const queryClient = new QueryClient(); // ← recreated constantly
  return <QueryClientProvider client={queryClient}>...</QueryClientProvider>;
}

// Good — stable reference outside the component
const queryClient = new QueryClient();
function App() {
  return <QueryClientProvider client={queryClient}>...</QueryClientProvider>;
}
```

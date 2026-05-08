# Coding Standards

Rules that apply to every file in this project, regardless of layer.

---

## TypeScript

### Explicit types at boundaries
Every exported function, hook, and component must have explicit parameter and return types. Inference is fine for internal variables.

```ts
// Good — boundary is explicit
export async function searchCustomers(input: { query: string }): Promise<Customer[]> { ... }

// Bad — return type inferred, breaks contract visibility
export async function searchCustomers(input: { query: string }) { ... }
```

### No `any`
Use `unknown` with type narrowing, or define a proper interface. `any` disables the type checker for everything downstream.

```ts
// Bad
function handle(data: any) { ... }

// Good
function handle(data: unknown) {
  if (typeof data === "string") { ... }
}
```

### Interfaces over type aliases for object shapes
Use `interface` for data shapes that may be extended. Use `type` for unions, intersections, and utility types.

```ts
// Good
export interface Customer {
  id: string;
  name: string;
  email: string;
  accountNumber: string;
}

// Good — union, so type alias is appropriate
type SearchArea = "customers" | "orders" | "products";
```

### `as const` for static lookup tables
When a value will never change and needs to be inferred as a literal type, use `as const`.

```ts
const RECENT_SEARCHES_KEY = ["recent-searches", "customers"] as const;
// Inferred as readonly ["recent-searches", "customers"], not string[]
```

---

## Naming

| Thing | Convention | Example |
|---|---|---|
| Components | PascalCase | `CustomerCard`, `SearchPage` |
| Hooks | camelCase, `use` prefix | `useRecentSearches` |
| API functions | camelCase, verb first | `searchCustomers`, `getRecentSearches` |
| Types / Interfaces | PascalCase | `Customer`, `RecentSearch` |
| Constants | SCREAMING_SNAKE_CASE | `MOCK_CUSTOMERS` |
| Local variables | camelCase | `trimmedInput`, `hasSearched` |
| Files | camelCase | `searchApi.ts`, `useRecentSearches.ts` |
| Component files | PascalCase | `SearchPage.tsx`, `CustomerCard.tsx` |

---

## Functions

### One responsibility per function
Each function does one thing. If a function needs a comment to explain what its second half does, split it.

### Early return over nesting
Return early on guard conditions rather than wrapping the happy path in an `if` block.

```ts
// Good
export function getSuggestions(query: string): Suggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  // ... happy path
}

// Bad
export function getSuggestions(query: string): Suggestion[] {
  const q = query.trim().toLowerCase();
  if (q) {
    // ... everything nested
  }
  return [];
}
```

### Pure functions in the frontend API layer
Functions in `src/api/searchApi.ts` must not produce side effects beyond the module-level customer cache. No DOM access, no React state, no imports from other layers. All persistence goes through the backend.

---

## Comments

Write no comments by default. Add one only when the **why** is non-obvious — a constraint, a subtle invariant, a workaround. Never describe what the code does; the code itself does that.

```ts
// Good — explains a non-obvious constraint
// Keep only latest 10; mirrors the server-side session cap
recentSearchesStore = recentSearchesStore.slice(0, 10);

// Bad — restates the code
// Slice the array to get the first 10 items
recentSearchesStore = recentSearchesStore.slice(0, 10);
```

---

## Imports

Order imports in three groups, separated by blank lines:
1. External packages (`react`, `@tanstack/react-query`)
2. Internal absolute/aliased paths
3. Relative paths (`../api/...`, `./...`)

```ts
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { getSuggestionsFromCache, searchCustomers } from "../api/searchApi";
import type { Customer } from "../api/searchApi";
import { useRecentSearches } from "../hooks/useRecentSearches";
```

Always import types with `import type` to keep the runtime bundle clean.

---

## File length

No hard limit, but if a file exceeds ~300 lines it is usually a sign that a component or function should be extracted. `SearchPage.tsx` is an exception because it owns a complex layout with tightly coupled interaction logic.

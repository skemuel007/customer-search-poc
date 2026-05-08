# Component Patterns

How React components are structured, composed, and kept maintainable in this project.

---

## Component Responsibilities

Each component has exactly one job. The job is determined by which layer it sits in.

| Layer | File location | Responsibility |
|---|---|---|
| Page | `src/pages/` | Orchestrates state, hooks, and layout. Owns the full interaction flow. |
| UI component | Defined in the same file or extracted | Receives props, renders markup, emits callbacks. No hooks that touch server state. |

`SearchPage` is a page component — it holds `useState`, calls hooks, and wires events.
`CustomerCard` and `SkeletonCard` are pure UI components — they receive props and render.

---

## Extracting Components

Extract a component when:
- The same markup appears more than once
- A block has its own clear visual/semantic boundary and stable props
- The parent file is growing hard to scan

Do not extract when:
- It would require passing many props that are already in scope
- The block renders once and has no reuse potential
- Extraction would force an awkward callback prop chain

### Example — `CustomerCard`

Extracted because every customer in the grid renders identically, and the initials-avatar logic is non-trivial enough to warrant its own boundary.

```tsx
function CustomerCard({ customer }: { customer: Customer }) {
  const initials = customer.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex items-start gap-4 ...">
      <div className="... rounded-full">{initials}</div>
      <div className="min-w-0">
        <p className="font-semibold truncate">{customer.name}</p>
        <p className="text-xs text-gray-500 truncate">{customer.email}</p>
        <span className="... rounded">{customer.accountNumber}</span>
      </div>
    </div>
  );
}
```

### Example — `SkeletonCard`

Extracted because it mirrors `CustomerCard`'s layout exactly but replaces content with animated placeholder blocks. Having both in the same file makes the visual parity obvious.

---

## Conditional Rendering

Prefer flat conditionals over nested ternaries. For three or more conditions, use early returns or separate named variables.

```tsx
// Good — readable booleans drive the JSX
const hasRecent = recentSearches.length > 0;
const hasSuggestions = suggestions.length > 0;
const showDropdown = dropdownOpen && (hasRecent || hasSuggestions);

{showDropdown && (
  <div className="...">
    {hasRecent && <RecentSection />}
    {hasRecent && hasSuggestions && <Divider />}
    {hasSuggestions && <SuggestionsSection />}
  </div>
)}
```

```tsx
// Bad — nested ternaries become unreadable past two levels
{dropdownOpen ? (recentSearches.length > 0 ? <Recent /> : null) : null}
```

---

## Event Handlers

Name event handlers `handle<Action>` when they are defined in the component, and `on<Action>` when they are props passed to a child.

```tsx
// In the page component — handler defined here
function handleSearch(query: string) { ... }
function handleRecentClick(query: string) { ... }
function handleClear() { ... }

// On a child component — prop name uses "on" prefix
<CustomerCard onSelect={handleSelect} />
```

Keep event handlers short. If a handler body is more than ~5 lines, extract the logic into a named helper.

---

## The `key` Prop

Always use a stable, unique identifier as the `key` — not the array index.

```tsx
// Good — stable ID from the data
{recentSearches.map((item) => (
  <div key={item.id}>...</div>
))}

// Good — composite key when no single ID exists
{suggestions.map((item) => (
  <div key={`${item.type}:${item.label}`}>...</div>
))}

// Bad — index is unstable when items are removed or reordered
{recentSearches.map((item, i) => (
  <div key={i}>...</div>
))}
```

---

## Loading States

Every async operation must have a visible loading state. For lists, use skeleton cards rather than a spinner so the layout does not jump when data arrives.

```tsx
{searchMutation.isPending && (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: 6 }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
)}
```

Skeleton count should match the expected result count. Six skeletons for a grid of up to ten results is a reasonable approximation.

---

## Refs

Use `useRef` for values that must persist across renders without triggering a re-render, and for direct DOM access.

In this project, `wrapperRef` holds the search wrapper DOM node to detect outside clicks. It is never read during render — only in a `mousedown` event listener.

```tsx
const wrapperRef = useRef<HTMLDivElement>(null);

// DOM access in an effect, not during render
useEffect(() => {
  function onClickOutside(e: MouseEvent) {
    if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
      setDropdownOpen(false);
    }
  }
  document.addEventListener("mousedown", onClickOutside);
  return () => document.removeEventListener("mousedown", onClickOutside);
}, []);
```

Always clean up event listeners in the effect's return function to prevent memory leaks on unmount.

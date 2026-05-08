# Skills Index

Reusable patterns and conventions extracted from this codebase.
Each file in the `skills/` folder covers one topic in depth.

---

| File | Covers |
|---|---|
| [coding-standards.md](./skills/coding-standards.md) | TypeScript rules, naming conventions, function design, comments, import order |
| [state-management.md](./skills/state-management.md) | Local vs server state, `useQuery`, `useMutation`, `setQueryData`, anti-patterns |
| [component-patterns.md](./skills/component-patterns.md) | Component responsibilities, extraction rules, conditional rendering, keys, refs, loading states |
| [api-layer.md](./skills/api-layer.md) | Frontend HTTP client, backend REST contract, data integrity rules |
| [backend-patterns.md](./skills/backend-patterns.md) | NestJS module structure, TypeORM entities, services, seeding, CORS, env config |
| [tailwind-conventions.md](./skills/tailwind-conventions.md) | Tailwind v4 setup, class ordering, colour palette, typography scale, skeleton states |
| [performance.md](./skills/performance.md) | What is fast and why, bottleneck thresholds, mitigations, production metrics |
| [tanstack-query-patterns.md](./skills/tanstack-query-patterns.md) | `useQuery`, `useMutation`, `setQueryData`, query key rules, hook centralisation, anti-patterns |

---

## Quick Reference

### Where does state live?
→ [state-management.md](./skills/state-management.md) — State Ownership Table

### How should I name this?
→ [coding-standards.md](./skills/coding-standards.md) — Naming

### How do I add a new frontend API function?
→ [api-layer.md](./skills/api-layer.md) — Adding a new frontend function

### How do I add a new backend route or module?
→ [backend-patterns.md](./skills/backend-patterns.md) — Adding a New Backend Feature

### Why is the UI updating instantly after a mutation?
→ [tanstack-query-patterns.md](./skills/tanstack-query-patterns.md) — Pattern 3: `setQueryData`

### When will suggestions get slow?
→ [performance.md](./skills/performance.md) — Bottlenecks at Scale

### How do I apply Tailwind classes consistently?
→ [tailwind-conventions.md](./skills/tailwind-conventions.md) — Class Organisation

### How does the all-customers fetch work?
→ [tanstack-query-patterns.md](./skills/tanstack-query-patterns.md) — Pattern 1: `staleTime: Infinity`

### How does NestJS talk to PostgreSQL?
→ [backend-patterns.md](./skills/backend-patterns.md) — TypeORM Configuration

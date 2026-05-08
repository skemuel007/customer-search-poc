# Tailwind Conventions

How Tailwind CSS v4 is used in this project and the rules for keeping class strings consistent.

---

## Setup

This project uses **Tailwind CSS v4** via the official Vite plugin — no PostCSS config, no `tailwind.config.js`.

```ts
// vite.config.ts
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss(), react(), babel(...)],
})
```

```css
/* src/index.css */
@import "tailwindcss";
```

That is the entire configuration. Tailwind v4 scans source files automatically.

---

## Class Organisation

Within a single element, order classes in this sequence:

1. **Layout** — `flex`, `grid`, `block`, `hidden`, `relative`, `absolute`
2. **Sizing** — `w-*`, `h-*`, `min-w-*`, `max-w-*`
3. **Spacing** — `p-*`, `px-*`, `py-*`, `m-*`, `gap-*`
4. **Typography** — `text-*`, `font-*`, `tracking-*`, `leading-*`, `truncate`
5. **Visual** — `bg-*`, `border-*`, `rounded-*`, `shadow-*`, `ring-*`, `opacity-*`
6. **State** — `hover:*`, `focus:*`, `disabled:*`, `active:*`
7. **Transitions** — `transition`, `transition-all`, `duration-*`
8. **Responsive** — `sm:*`, `md:*`, `lg:*`, `xl:*`

```tsx
// Good — layout → sizing → spacing → typography → visual → state → responsive
<div className="flex items-start gap-4 min-w-0 bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-blue-200 transition-all">
```

---

## Responsive Grid

The customer card grid uses `auto-fill` columns to avoid hard-coded breakpoint counts:

```tsx
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
```

- `grid-cols-1` — single column on mobile
- `sm:grid-cols-2` — two columns from 640 px
- `lg:grid-cols-3` — three columns from 1024 px

---

## Interactive States

Every clickable element must have a visible hover and focus state.

```tsx
// Button with hover + focus ring + disabled
<button className="bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 transition">
  Search
</button>

// Ghost button (dropdown row)
<button className="hover:bg-gray-50 text-gray-800 text-left">
  {item.query}
</button>
```

---

## Colour Palette

Use semantic colour names from the Tailwind default scale consistently:

| Role | Class |
|---|---|
| Primary action | `bg-blue-600`, `text-blue-600`, `hover:bg-blue-700` |
| Destructive / remove | `text-red-500`, `hover:text-red-700` |
| Body text | `text-gray-900` |
| Secondary text | `text-gray-500`, `text-gray-400` |
| Borders | `border-gray-200`, `border-gray-300` |
| Backgrounds | `bg-white`, `bg-gray-50`, `bg-gray-100` |
| Avatar / accent | `bg-blue-100`, `text-blue-700` |
| Badge | `bg-blue-100`, `text-blue-700` (or `bg-gray-100` for neutral) |

Do not use arbitrary values (`bg-[#abc123]`) unless the design token is not available in the default scale and adding it to a config is impractical for a POC.

---

## Typography Scale

| Use | Classes |
|---|---|
| Page heading | `text-2xl font-bold text-gray-900` |
| Section heading | `text-base font-semibold text-gray-700` |
| Card title | `text-sm font-semibold text-gray-900` |
| Body / metadata | `text-sm text-gray-500` |
| Label / badge | `text-xs font-semibold uppercase tracking-wider text-gray-400` |
| Dropdown label | `text-[11px] font-semibold uppercase tracking-widest text-gray-400` |

---

## Skeleton / Loading States

Skeleton cards use `animate-pulse` with `bg-gray-200` blocks that mirror the card layout proportions.

```tsx
function SkeletonCard() {
  return (
    <div className="flex items-start gap-4 bg-white border border-gray-200 rounded-xl p-5 animate-pulse">
      <div className="shrink-0 w-11 h-11 rounded-full bg-gray-200" />
      <div className="flex-1 min-w-0 space-y-2 pt-1">
        <div className="h-3 bg-gray-200 rounded w-3/4" />
        <div className="h-3 bg-gray-200 rounded w-full" />
        <div className="h-4 bg-gray-100 rounded w-1/3 mt-1" />
      </div>
    </div>
  );
}
```

The skeleton must match the real card's outer dimensions so there is no layout shift when results arrive.

---

## What Not To Do

- Do not mix inline `style` props with Tailwind classes on the same element. Pick one.
- Do not use `@apply` in CSS files — it defeats the purpose of utility-first styling and creates specificity conflicts.
- Do not install additional Tailwind plugins (forms, typography) unless the feature genuinely requires it.
- Do not use arbitrary values for standard spacing or colours — find the closest Tailwind scale value instead.

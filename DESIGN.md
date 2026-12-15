# WatchList design system – "Marquee"

A dark, warm, editorial look for a film site: an ink-black canvas, layered
warm-grey surfaces, **one marigold accent** used sparingly, an editorial serif
for titles and a compact grotesk for everything you read and press.

Everything lives in [`src/app/globals.css`](src/app/globals.css): the tokens in
`@theme`, the component classes in `@layer components` (so a utility on the same
element always wins: `btn btn-primary w-full`), and a few utilities.

## Principles

1. **Content first.** Posters and backdrops carry the colour; the interface is
   quiet around them. No decorative gradients on chrome, no rainbow badges.
2. **One accent.** Marigold (`accent`) marks the primary action on a screen, the
   current page, ratings and "saved". If everything is accent, nothing is.
3. **Depth by layers, not borders.** `canvas` → `surface` → `surface-2` →
   `surface-3`, with hairline `line` borders and soft shadows. Frosted `glass`
   only over pictures or the page (header, popovers, toasts, tab bar).
4. **Editorial type.** Big titles in the display serif (`font-display` /
   `heading-display` / `section-title`), everything else in the sans.
5. **Generous rhythm.** Sections breathe: `space-y-16 sm:space-y-20` between
   page sections, `mb-5 sm:mb-6` under a section heading.
6. **Motion with purpose.** Short, eased (`--ease-out-expo`), and switched off
   under `prefers-reduced-motion` (handled globally).

## Tokens

Always write the semantic token, never a raw palette step (`gray-800`,
`blue-600`, `red-500`, `yellow-400` …).

| Token | Use |
| --- | --- |
| `bg-canvas` | the page |
| `bg-surface` | cards, panels, sections on the canvas |
| `bg-surface-2` | raised: inputs, hovered rows, skeletons, poster placeholders |
| `bg-surface-3` | most raised: active segments, scroll thumbs |
| `border-line` / `border-line-strong` | hairlines / hover and emphasis |
| `text-fg` | primary text, headings |
| `text-fg-muted` | body copy, secondary text |
| `text-fg-subtle` | captions, meta, placeholders, icons at rest – the quietest text; at least 4.5:1 on every surface, `surface-3` included (4.8:1) |
| `bg-accent` + `text-accent-ink` | primary action; `text-accent` for accent text/icons |
| `bg-accent-soft` | tinted backgrounds for selected / highlighted things |
| `success` / `danger` / `warning` / `info` (+ `-soft`) | states only: watched, errors, warnings, notes |
| `bg-white/[0.06]`…`/[0.14]` | neutral translucent fills over pictures and surfaces |

Opacity modifiers work on every token: `bg-canvas/80`, `ring-accent/40`.

Fonts: `font-sans` (Instrument Sans) is the default; `font-display`
(Instrument Serif, has an italic) for display headings. Use `tabular` on
numbers that line up or tick (ratings, counters, stats).

Radii: posters `rounded-xl`; cards and panels `rounded-2xl`/`panel`
(1.25rem); inputs `rounded-xl`; buttons, chips, pills `rounded-full`.

## Component classes

| Class | What |
| --- | --- |
| `page-container` | the page column (max 92rem, responsive side padding). Replaces `container mx-auto px-*`. |
| `btn` + `btn-primary` / `btn-secondary` / `btn-ghost` / `btn-light` / `btn-danger` | buttons and button-like links. `btn-light` is the white "Play" over a picture. |
| `btn-xs` / `btn-sm` / `btn-lg`, `btn-icon` | sizes (default 44px high); `btn-icon` makes it square. |
| `panel` | a surface card with hairline border and 1.25rem radius. Add padding: `panel p-6`. |
| `glass` | frosted translucent layer with hairline border. |
| `popover` | floating menu / dropdown / dialog surface with shadow. |
| `chip` | pill filter / toggle. Selected state comes from `aria-pressed="true"`, `aria-current="page"`, `aria-selected`, `aria-checked` or `.chip-active`. |
| `tag` | small static label (genre, status, count). |
| `field`, `field-label` | inputs, selects (chevron included), textareas. |
| `eyebrow` | small uppercase accent line above a heading. |
| `heading-display` | serif display heading – pair with a size (`text-5xl sm:text-6xl`). |
| `section-title` | serif section heading (h2) at the standard size. |
| `link` | inline text link in accent with underline. |
| `kbd` | keyboard key. |
| `skeleton` | shimmering placeholder block – give it a size and radius. |
| `grain` | film grain over a backdrop (on the backdrop's absolute container). |
| `poster-zoom` | slow zoom of a poster or still (`<Image>`) when its `group` card is hovered. |
| `pill` | small rounded label with a hairline ring, e.g. a language. |

**Keep repeated markup short.** The site is a static export of thousands of
pages, and `scripts/postbuild.mjs` fails the build when `out/` passes 900 MB
(GitHub Pages allows 1 GB). A run of utilities on something that repeats
dozens of times per page – every card, every header and footer link – costs
megabytes in total. So those pieces wear one class from globals.css instead:
`nav-link`, `menu-link` + `menu-tile`, `tab-link` + `tab-pill` and
`footer-link` (the current page comes from `aria-current`), `toggle-btn` +
`toggle-btn-idle` (the round save and seen buttons), and `card-poster`,
`card-badge`, `card-title`, `card-meta`, `card-layer`, `card-wash`,
`card-quick`, `card-play` (MediaCard). For the same reason, the icons that
repeat – star, bookmark, eye, check, play – come from
`components/icons.tsx`, not lucide-react; their fill is a class
(`fill-accent`), not a `fill` prop. Elsewhere, utilities and lucide are fine.

Utilities: `scrollbar-hide`, `mask-fade-x`, `tabular`, `safe-bottom`, and the
animations `animate-fade-up`, `animate-fade-in`, `animate-scale-in`,
`animate-slide-up`, `animate-pop`, `animate-hero-zoom`.

## Patterns

**Section heading** (inside a page):

```tsx
<div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
  <div>
    <p className="eyebrow mb-2">Optional kicker</p>
    <h2 className="section-title">Cast</h2>
  </div>
  <Link href="…" className="btn btn-ghost btn-sm -mr-2">See all <ArrowRight className="size-4" /></Link>
</div>
```

**Page header** without a picture: `page-container pt-10 sm:pt-14` →
`eyebrow` → `<h1 className="heading-display text-5xl sm:text-6xl">` →
`<p className="mt-4 max-w-2xl text-lg text-fg-muted">`.

**Full-bleed backdrop banner** (home hero, listing banners, title pages): the
header is fixed and see-through at the top, so a banner pulls itself up under
it with `-mt-16` and pads its content with `pt-28`. Backdrop in an
`absolute inset-0 grain` container, then three gradients: left
(`bg-linear-to-r from-canvas via-canvas/70 to-canvas/0`), bottom into the page
(`bg-linear-to-t from-canvas …`), and a top wash for the header. See
`HeroSection.tsx` and `PageHero.tsx`.

**Empty state:** centred, an icon tile (`grid size-14 place-items-center
rounded-2xl bg-surface-2 text-fg-subtle`), a `text-xl font-semibold` title, a
`text-fg-muted` line, one `btn btn-primary` action.

**Error / failure:** `LoadFailureNotice`; inline errors use
`rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger`.

**Lists of rows:** `divide-y divide-line` inside a `panel`, rows
`px-4 py-3.5 hover:bg-white/[0.03]`.

**Tabs / segmented control:** a `inline-flex rounded-full bg-white/[0.05] p-1
ring-1 ring-inset ring-line` track; each option `h-9 rounded-full px-4
text-sm font-medium text-fg-muted`, selected `bg-surface-3 text-fg shadow`.

**Progress:** track `h-1.5 rounded-full bg-white/10`, fill `bg-accent`
(`bg-success` when complete).

**Icons:** lucide-react, `size-4` inline with text, `size-[18px]` in
buttons, `size-5` in 40px+ controls. Watchlist is always a **bookmark**
(`BookmarkIcon`, saved `BookmarkCheckIcon`); watched is `EyeIcon` /
`CheckIcon` in `success`; a rating is `StarIcon` with
`fill-accent text-accent` – all from `components/icons.tsx`.

**Focus:** a 2px accent outline comes from the global `:focus-visible` rule –
don't add `focus:ring-*` classes, and don't remove outlines without
replacing them.

**Meta line** (year · runtime · rating): don't put dot elements between the
facts – on a phone the line wraps and leaves a dot hanging at a line's end.
Give each fact a `before:` dot and pull the row left inside an
`overflow-hidden` wrapper, so the dot that starts each line is clipped. See
`META_ROW` in `MovieContent.tsx`.

**Motion:** Tailwind 4 moves and scales with the separate `translate` and
`scale` properties, not `transform`. A hand-written transition list must name
those (`transition-[translate,box-shadow]`), or the lift snaps instead of
easing; `transition-transform` already covers them.

**Contrast:** text that must be read is never quieter than `text-fg-subtle`;
a translucent `text-fg-subtle/60` is for decoration only (separators,
breadcrumb chevrons, placeholder initials). An outline icon that *is* the control (an empty
rating star) keeps 3:1 against its surface: `text-fg-subtle/70` is the floor
(3.7:1 on `surface`). A bar fixed over scrolling content is measured against a
white poster beneath it, the worst it will meet: `glass` alone (72%) leaves
`fg-subtle` at 2.7:1 there, so `MobileTabBar` adds `bg-canvas/88` (4.9:1).

**Hover reveals:** something that waits for a hover is hidden only under
`@media (hover: hover)` (as `.card-quick` and `CollectionsManager` do), never
by a JavaScript "is this a phone" check: a tablet or a phone on its side is a
touch screen too, and has no hover to bring it back.

**Phones:** a row of large buttons that must stay on one line drops to the
default button size below `sm` (`max-sm:h-11 max-sm:px-[1.125rem]`), as the
home hero does. Hints that only make sense with a mouse (drag and drop,
keyboard shortcuts) hide with `pointer-coarse:hidden`.

## Shared building blocks

- `Navigation` – fixed header, frosted once scrolled; search sheet; menu sheet
  below `xl`.
- `MobileTabBar` – the bottom bar on phones (`md:hidden`); the page reserves
  room for it, toasts sit above it.
- `Logo` / `LogoMark` – the mark and wordmark.
- `MediaCard` – poster (2:3, `rounded-xl`) with a caption below (title, year
  · type). Hover reveals genres, trailer and platforms on desktop; a tap on a
  phone goes straight to the title. Quick save/seen buttons top-left, always
  shown on a touch screen.
- `MediaCarousel` – heading row with arrows, snap-scrolling row that bleeds to
  the page edge. It has **no outer margin**: stack rows with `space-y-*`.
- `MediaGrid`, `LoadMoreButton`, `LoadFailureNotice`, `LoadingSpinner`,
  `PageHero`, `Breadcrumbs`, `Toast`, `WatchlistButton`, `WatchedButton`,
  `GenreTags`, `WatchProviders`.

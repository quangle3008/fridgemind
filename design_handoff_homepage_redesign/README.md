# Handoff: Homepage Redesign — Fridge Mind AI

## Overview

A redesign of the main user-facing screen of **Fridge Mind AI** (the "Cook-What-You-Have" recommender). The current `/demo` page works but reads like a hackathon admin tool: a small heading, a centred input card, results below. This redesign turns it into a real consumer product:

- The **app name "Fridge Mind AI" is the focal point** — visible both as a giant hero treatment and as a sticky header that follows the user while scrolling.
- A **Google-style search bar** in the center: ingredient input + `Thêm` (add to chip list) + `Tìm món` (search) — three explicit affordances instead of one input.
- A **mode toggle** below the bar: `Thịnh hành` ↔ `Kết quả`. **Trending is the default empty state** so the page is never blank — the user always sees recipes.
- A **paginated feed** (4 cards initially, "Xem thêm" expands by +4, scroll-as-you-go like Facebook).

All Vietnamese copy. Three tones (formal / casual / playful) — the design files toggle between them via a Tweaks panel; in production you can pick one or expose it as a user preference.

The visual direction is **gen-Z chunky-bento**: hard borders, offset shadows, a sticker-style "AI" badge tilted -2.5°, oversize display type (Bricolage Grotesque). Built on top of the existing brand palette already in `globals.css` — no new color tokens needed.

---

## About the Design Files

The files in `design_reference/` are **HTML/JSX prototypes**, not production code. They render the same DOM as React (via Babel-in-the-browser) so they look final, but they're not wired to MongoDB, the recommender, or the existing shadcn components — that's your job.

**Implement these designs in the existing Next.js codebase** using:

- Next.js 15 App Router
- TypeScript
- Tailwind CSS v4 + the design tokens already defined in `src/app/globals.css`
- shadcn/ui primitives (already installed: button, badge, input, tabs, etc.)
- `lucide-react` icons (already a dep)
- `next/font/google` for any new font (Bricolage Grotesque, Plus Jakarta Sans, JetBrains Mono — see § Design Tokens)

**Do not** ship the prototype HTML directly; recreate it as proper React components.

---

## Fidelity

**High-fidelity.** All colors, spacing, type sizes, shadows, border widths, and copy are intentional and should be reproduced faithfully. Use the existing CSS variables (`--brand`, `--secondary`, `--page`, `--border`, etc. — already in `globals.css`) wherever possible so the design participates in any future theme changes.

Mock recipe images in the prototype are placeholder cream-colored blocks with a dashed circle and the dish name. In production, use `recipe.imageUrl` (already on the `Recipe` type) and fall back to a colored block keyed off `recipe.cuisine[0]` or a hash of `recipe._id` — never a stock chef-hat icon.

---

## Implementation Plan — where things go

Recommended file layout (paths relative to `src/`):

```
src/
  app/
    (dashboard)/
      demo/
        page.tsx                      ← REWRITE: thin shell that wires hooks to <FridgeMindHome>
    api/
      trending/
        route.ts                      ← NEW: GET /api/trending — popular recipes for empty state
  components/
    fridgemind/
      FridgeMindHome.tsx              ← NEW: top-level layout (Hero + SearchBar + ModeToggle + Feed)
      Hero.tsx                        ← NEW: giant logo + tagline
      BrandMark.tsx                   ← NEW: the chef-hat-meets-fridge SVG icon (reused in nav)
      SearchBar.tsx                   ← NEW: Google-style pill with input + Thêm + Tìm món
      ModeToggle.tsx                  ← NEW: segmented Thịnh hành / Kết quả
      Feed.tsx                        ← NEW: grid + "Xem thêm" pagination
      RecipeCard.tsx                  ← REWORK: new visual; clickable → opens modal. Action row REMOVED from card.
      RecipeModal.tsx                 ← NEW: centered overlay popup with full recipe details
      IngredientInput.tsx             ← KEEP, but read note below
    layout/
      AppHeader.tsx                   ← NEW: sticky brand-forward header (replaces top of (dashboard)/layout.tsx)
  hooks/
    useIngredients.ts                 ← NEW: extracted from inline state in demo/page.tsx
  lib/
    copy.ts                           ← NEW: Vietnamese copy by tone (formal/casual/playful)
```

The existing `(dashboard)/layout.tsx` has a small `FridgeMind` logo + tab nav (`Fridge` / `Analytics`). Replace that header with `AppHeader.tsx` (see § AppHeader below). Keep `Analytics` accessible via a smaller nav link.

The existing `IngredientInput` component still works but in the new design the input + chips live **inside the search-bar pill, not in a separate card**. You have two choices:
1. **Refactor `IngredientInput`** to render only the chip strip + suggestion row, expose a `renderInput` slot so `SearchBar` can place the `<input>` itself inside the pill. (Preferred — keeps Backspace-removes-last-chip logic in one place.)
2. **Inline the input + chip logic** inside `SearchBar` using the new `useIngredients` hook, and delete `IngredientInput.tsx`. (Simpler, less reuse.)

---

## Screens / Views

| Screen | Trigger | Purpose |
|---|---|---|
| Home (the only screen in this redesign) | — | search + feed |
| Recipe modal | Click a recipe card | full recipe details — image, ingredients, steps, nutrition |

Route: `/demo` (rename to `/` later if you want; current `src/app/page.tsx` redirects there)

**Purpose:** Let the user type ingredients they have, get a feed of recipes — either matched to their input (search mode) or by global popularity (trending mode, the default).

**Above-the-fold layout (in vertical order):**

| Region | Approx height | Content |
|---|---|---|
| Sticky header | 64px | brand mark + "Fridge Mind AI" + nav links (Lịch sử / Yêu thích / Analytics) + auth button. Translucent + blur when scrolled past 80px. |
| Hero | ~440px | Decorative bg shapes · pill tagline · GIANT "Fridge Mind AI" headline · subtitle |
| Search bar | ~120px | Pill with search icon · input · Thêm button · Tìm món button · then chip strip · then quick-add row |
| Mode toggle | ~60px | Centered segmented control |
| Feed section header | ~120px | Eyebrow pill · h2 title · subtitle · "hiển thị N / 16 món" counter |
| Feed grid | grows | 3-column responsive grid of `RecipeCard`s |
| Pagination | ~80px | "Xem thêm +4" button (or "Lên đầu ↑" when exhausted) |
| Footer | ~80px | Small brand mark + dataset credits |

Total page width caps at **1200px** centred; outer padding is **32px** horizontal.

---

## Components — detailed specs

For each component below, the **prototype file** to crib from is named. Open `design_reference/app.jsx` and search for the function name to see exact styles.

### `BrandMark.tsx`

- Square 48×48 SVG, `rx={11}` rounded
- Fill: `--foreground` (`#1C1917`) — the dark warm near-black
- Inner: vertical "fridge door split" hairline at 50% width, `--page` color, 25% opacity
- Chef hat shape in the middle, filled with `accent` color (default `--brand` = `#EA580C`)
- Sparkle (4-point) in top-right corner, same accent — signifies "AI"
- Props: `size` (default 40), `accent` (default `var(--brand)`)
- Used in: sticky header (size 36), hero (not used — the wordmark is the hero), footer (size 28)

### `AppHeader.tsx`

- `position: sticky; top: 0; z-index: 50`
- Two states based on scroll position:
  - **At top (scrollY ≤ 80):** transparent background, no border
  - **Scrolled (scrollY > 80):** `bg-white/88` + `backdrop-blur-md backdrop-saturate-150` + `border-b border-border-soft`
  - Transition both `background` and `border-color` on 250ms
- Inner container: `max-w-[1200px] mx-auto px-8 py-3.5 flex items-center justify-between`
- Left cluster: `BrandMark size={36}` + a 2-line stack:
  - Line 1: `Fridge Mind` (Bricolage Grotesque, 18px, 800 weight, `-0.02em`, color `--foreground`) + `AI` (same, but `color: var(--brand)`)
  - Line 2: `COOK · WHAT · YOU · HAVE` (JetBrains Mono, 9px, `letter-spacing: 0.15em`, `text-transform: uppercase`, color `--muted-foreground`, `margin-top: 3px`)
- Right cluster: nav links `Lịch sử`, `Yêu thích`, then `Đăng nhập` button:
  - Links: Plus Jakarta Sans 14px, weight 500, color `--foreground`
  - Button: `bg-foreground text-page font-semibold text-[13px] px-4 py-2 rounded-full`
- **Add to this header**: a small `Analytics` link before `Đăng nhập` so the existing analytics page stays reachable.

### `Hero.tsx`

- Wrapper `section`: `relative px-8 pt-8 overflow-hidden` (overflow because of decorative shapes)
- **Decorative scatter** (absolute-positioned, behind content):
  - Large soft yellow circle: 240×240, `border-radius: 50%`, `background: var(--secondary)`, `opacity: 0.55`, `filter: blur(2px)`, positioned top 50px right 6%
  - Small orange rounded square: 70×70, `border-radius: 20px`, `background: var(--brand)`, `opacity: 0.12`, `transform: rotate(-14deg)`, top 220px left 4%
  - A `★` glyph in Bricolage Grotesque 22px, color `--brand`, opacity 0.25, rotated -8°, top 60px left 38%
- Inner container: `max-w-[1200px] mx-auto text-center pt-6 pb-8`
- **Eyebrow pill** (above the headline):
  - `inline-flex items-center gap-2 bg-white border border-border rounded-full px-3.5 py-1.5 mb-5`
  - JetBrains Mono 11px, `letter-spacing: 0.12em`, uppercase, color `--foreground`
  - Tiny 6×6 green dot (`#16A34A`) prefix
  - Content from copy tone: e.g. casual = `Tủ lạnh có gì, AI nấu được đó`
  - Shadow: `0 1px 0 rgba(0,0,0,.02), 0 2px 6px rgba(124,45,18,.06)`
  - **Must have `white-space: nowrap`** (Vietnamese diacritics + tracking wrap aggressively otherwise)
- **The giant headline** (`<h1>`):
  - Bricolage Grotesque, weight 800, `letter-spacing: -0.045em`, `line-height: 0.88`
  - `font-size: clamp(72px, 11vw, 168px)`
  - `fontVariationSettings: '"wdth" 108'` (slightly extended)
  - Color `--foreground`
  - Text: `Fridge Mind ` + a separate inline-block sticker for `AI`:
    - Background `var(--brand)`, color `#fff`, `padding: 0 26px 8px`, `border-radius: 24px`
    - `transform: rotate(-2.5deg)`, `box-shadow: 8px 8px 0 var(--foreground)`
    - `margin-left: 4px`
    - A `✦` star absolutely positioned top -22px, right -18px, Bricolage 36px, `var(--foreground)`, rotate 18°, weight 900
- **Subtitle**: `max-w-[640px] mx-auto mt-6` Plus Jakarta Sans 18px, line-height 1.55, color `--muted-foreground`, weight 500. Content from copy tone.

### `SearchBar.tsx`

Container: `max-w-[880px] mx-auto px-8`

**The pill** (the search bar itself):
- White background, `border: 2px solid var(--foreground)`, `border-radius: 999px`
- Padding: `8px 8px 8px 22px`
- Shadow: `0 1px 0 rgba(0,0,0,.02), 0 16px 40px rgba(124,45,18,.10)`
- `display: flex; align-items: center; gap: 8px`
- Children left-to-right:
  1. **Search icon** (lucide `Search`, 22px, stroke `var(--muted-foreground)`, `flex-shrink: 0`)
  2. **`<input>`**: `flex: 1; font: 18px/1 Plus Jakarta Sans; font-weight: 500; bg-transparent; border: none; outline: none; padding: 12px 4px`
  3. **`Thêm` button** (secondary): `bg-cream` (`#FFF7E8`) `text-foreground border border-border rounded-full px-4 py-2.5 inline-flex items-center gap-1.5 font-bold text-[14px]` with a lucide `Plus` icon (16px, strokeWidth 2.5)
  4. **`Tìm món` button** (primary): `bg-brand text-white rounded-full px-5 py-3 inline-flex items-center gap-1.5 font-bold text-[15px] font-display` (Bricolage Grotesque). Icon: lucide `ArrowRight` (16px). Shadow: `0 4px 12px rgba(234, 88, 12, 0.4)`.

**Below the pill** (in this order, with `margin-top: 14px`):

**Chip strip** (only if `ingredients.length > 0`):
- `flex items-center gap-2 flex-wrap justify-center`
- Leading label: JetBrains Mono 10px, uppercase, `letter-spacing: 0.15em`, color `--muted-foreground`, content: `{chipsLabel} · {N}` (whitespace-nowrap!)
- Each chip: `inline-flex items-center gap-1.5 bg-white text-foreground border-[1.5px] border-foreground rounded-full pl-3 pr-2.5 py-1 text-[13px] font-semibold` + 2px-offset solid shadow `2px 2px 0 var(--foreground)` (chunky-sticker look). Clicking removes.
- `<X>` icon from lucide, 11px

**Quick-add row** (always shown, `margin-top: 12px`):
- Same flex layout
- Leading label: same mono style, content: `Thêm nhanh:` / `Tiện tay thêm:` per tone
- Each suggestion: dashed-border ghost pill `bg-transparent text-muted-foreground border border-dashed border-border rounded-full px-2.5 py-0.5 text-[12px]` with a `+ ` prefix. Pool: `tỏi, gừng, nấm, cải thảo, tôm, dưa leo, ớt chuông, thịt heo` — show first 8 not already in chips.

**Button behaviour:**
- `Thêm` → if input is empty, no-op. Otherwise add the trimmed lowercase value to chips and clear input.
- `Tìm món` → if input has uncommitted text, commit it first. Then call `recommend()` with the full ingredient list. Switch mode to `'results'`. Set `hasSearched = true`.
- Keyboard: `Enter` or `,` in input → same as clicking `Thêm`. `Backspace` on empty input with chips → remove last chip.

### `ModeToggle.tsx`

Centered segmented control. Props: `mode: 'trending' | 'results'`, `onChange`, `hasSearched: boolean`.

- Outer pill: `inline-flex gap-1 p-1 bg-white border-[1.5px] border-border rounded-full` + shadow `0 2px 8px rgba(124,45,18,.06)`
- Two options:
  - `Thịnh hành` — always enabled, default. Icon: lucide `Flame`, filled with `var(--brand)` when active.
  - `Kết quả` — disabled (cursor + opacity) until `hasSearched` is true. Icon: lucide `List`. Copy varies by tone (`Kết quả của bạn` / `Kết quả` / `Menu của bạn`).
- Active option style: `bg-foreground text-page` 
- Inactive: `bg-transparent text-foreground` (or `text-border-soft` when disabled)
- Each option button: `font-semibold text-[14px] px-4.5 py-2 rounded-full inline-flex items-center gap-1.5 transition-all duration-200`
- `margin-top: 28px` from search section

### `RecipeCard.tsx` — REWORK existing

Keep the existing prop shape (`result: RecommendResult`, `rank`, `userId`, `onInteraction`). Add a new prop `onClick?: (recipe) => void`. The internal markup changes substantially. **The action row (Thích/Lưu/Đã nấu) is removed from the card** — those buttons now live on the modal hero. The card body simply shows: image plate, title, meta, ingredient pills, expandable "Vì sao gợi món này" block. The whole card is clickable to open the modal.

**Card shell:**
- `bg-card border-[1.5px] border-border rounded-[20px] overflow-hidden flex flex-col`
- Shadow: `0 1px 0 rgba(0,0,0,.02), 0 8px 24px rgba(124,45,18,.06)`
- On hover: `transform: translateY(-2px)`, shadow grows to `0 1px 0 rgba(0,0,0,.02), 0 14px 32px rgba(124,45,18,.12)`. Transition both 150ms.

**Image plate** (top, 180px tall):
- Background color from a small palette keyed off `recipe.cuisine[0]` or `recipe.tags[0]` (don't compute from `recipe.color` — that's only in the mock data):

```ts
const PLATE_COLORS: Record<string, { block: string; label: string }> = {
  tomato:  { block: '#FFE5D6', label: '#7C2D12' },
  spring:  { block: '#D9F0C1', label: '#365314' },
  sun:     { block: '#FEF3C7', label: '#78350F' },
  ocean:   { block: '#D9EBFA', label: '#1E40AF' },
  rust:    { block: '#FAD7C2', label: '#7C2D12' },
};
// fall through to PLATE_COLORS.tomato if no key matches
```

- If `recipe.imageUrl` exists, render an `<Image>` filling the plate; otherwise render the placeholder: a 96×96 white circle, `border: 2px dashed {label}`, with `[ ảnh\n{first 2 words of title} ]` inside in JetBrains Mono 10px.
- **Rank badge**, top-left: 32×32 black circle (`bg-foreground text-page`), Bricolage 700 14px, with `0 2px 6px rgba(0,0,0,.18)` shadow.
- **Match-score badge**, top-right: `bg-{accent} text-white px-3 py-1 rounded-full` font Bricolage 700 13px, content `{Math.round(finalScore * 100)}` + small `%`. Shadow: `0 2px 6px rgba(124,45,18,.25)`.
- **Tag pill**, bottom-left of plate: white with `border-border`, `text-[11px] font-semibold` (Plus Jakarta Sans), padding `3px 9px`, `border-radius: 999px`. Whitespace-nowrap. Content: `recipe.cuisine[0]` or a normalized tag like "Bữa chính" / "Canh" / "Khai vị".

**Card body** (`padding: 16px 18px 14px; gap: 8px; flex: 1`):

1. **Title block**:
   - `<h3>` Bricolage Grotesque 20px / 1.1, weight 700, `letter-spacing: -0.01em`. Vietnamese title.
   - Below in JetBrains Mono 10px, color `--muted-foreground`: English subtitle (e.g. `Tomato omelette`).

2. **Meta row** — `flex flex-wrap gap-3 text-[12px] text-[#57534E] font-medium`. Each cell is a `<span inline-flex items-center gap-1 whitespace-nowrap>`:
   - Clock icon (lucide, 13px, `strokeWidth: 2`) + `{totalTime} phút`
   - Star icon (lucide `Star` filled `#F59E0B`) + `{rating.avg.toFixed(1)}` + ` ({rating.count.toLocaleString('vi-VN')})` (count in muted color)
   - `· {recipe.difficulty}` — color `--muted-foreground`, whitespace-nowrap (`Dễ` / `Trung bình` / `Khó`). If you don't have difficulty on the type, infer from `totalTime` (≤15 Dễ, ≤45 Trung bình, else Khó) — or add it to the schema.

3. **Ingredient pills row** — wrap `flex flex-wrap gap-1.5`:
   - For each `explanation.matchedIngredients` (slice 4): green pill — `bg-[#ECFDF5] text-[#166534] border border-[#BBF7D0] text-[11px] font-semibold px-2 py-0.5 rounded-md inline-flex items-center gap-1 whitespace-nowrap` with a 10px lucide `Check` icon (strokeWidth 3).
   - If `missingIngredients.length > 0`: yellow pill `bg-[#FEF3C7] text-[#78350F] border border-[#FDE68A] text-[11px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap` content: `Thiếu {N}`.

4. **"Vì sao gợi món này" toggle** — a button `inline-flex items-center gap-1 bg-transparent border-none p-0 self-start mt-0.5 cursor-pointer text-[12px] font-semibold` colored with the current accent. Prefix `▾` when expanded else `▸`.

5. **Expanded explanation block** (when `expanded`):
   - `bg-page border border-border-soft rounded-[10px] p-3 text-[12px] text-[#44403C] leading-[1.5]`
   - First line: `{recipe.why}.` (or `explanation.popularityNote` from existing data)
   - Three score bars: `Khớp nguyên liệu` (green `#16A34A`, value `ingredientMatch * 100`), `Hợp khẩu vị (CF)` (blue `#2563EB`, `collaborative * 100`), `Độ phổ biến` (purple `#A855F7`, `popularity * 100`). Each row: 110px-wide label · `flex-1` 5px-tall track (`bg-[#F5F0E8] rounded-full overflow-hidden`) · 32px-wide value. Value in JetBrains Mono 11px right-aligned.

6. ~~Action row~~ — **REMOVED from card.** Like/Save/Cook actions now live on the modal hero overlay (see `RecipeModal.tsx` below). The card's footer is just an end-of-body padding now. Make the whole card clickable: wire the `<article>` `onClick` to call `props.onClick(recipe)`. Inside it, **every nested button (`▸ Vì sao gợi món này`, etc.) must call `e.stopPropagation()` so the modal doesn't open when toggling the explanation**.

### `RecipeModal.tsx` — NEW

A centered overlay popup, **roughly half the viewport width** (capped 900px), max 88vh tall, with internal scrolling. Opens when the user clicks any `RecipeCard`. Closes on backdrop click, Esc key, or X button.

**Props:**
```ts
type RecipeModalProps = {
  recipe: RecommendResult | null;   // when null, render nothing
  onClose: () => void;
  onInteraction?: (recipeId: string, action: 'like' | 'save' | 'cook') => void;
  accent?: string;                  // brand accent for score badge + active button state
};
```

**Backdrop (overlay):**
- `position: fixed; inset: 0; z-index: 100`
- `background: rgba(28,25,23,0.55)`
- `backdrop-filter: blur(6px)` + `-webkit-backdrop-filter: blur(6px)`
- `display: flex; align-items: center; justify-content: center; padding: 24px`
- Fade-in animation 180ms
- Click → calls `onClose`

**Modal shell** (clicks inside should `stopPropagation`):
- `width: min(900px, 92vw)` — naturally ~50% on big monitors, fills nearly full width on tablet
- `max-height: 88vh`, `overflow: hidden`, internal scroll inside body
- `background: var(--page)` (#FFFBF5)
- `border-radius: 24px`, `border: 1.5px solid var(--border)`
- Shadow: `0 1px 0 rgba(0,0,0,.04), 0 24px 80px rgba(28,25,23,.32)`
- Pop-in animation 220ms (`opacity: 0; transform: translateY(12px) scale(.97)` → `none`)
- A11y: `role="dialog"`, `aria-modal="true"`, `aria-labelledby="fm-modal-title"`

**Behavior:**
- Lock body scroll on mount: `document.body.style.overflow = 'hidden'`, restore on unmount.
- Esc key handler attached to `window` on mount, removed on unmount.
- When `recipe?.id` changes (modal reopens for a different recipe), reset `imageBroken` and `activeAction` state.

**Section 1 — Hero image strip** (top of modal, `height: 280px`, `flex-shrink: 0`):
- Background: a pastel block colored by `recipe.cuisine[0]` (use the same `PLATE_COLORS` map as RecipeCard).
- If `recipe.imageUrl` exists and loads successfully: `<Image>` (`object-fit: cover`, full width/height).
- Otherwise show the dashed-circle placeholder (140×140 white circle with `2px dashed {label color}`, dish name inside in JetBrains Mono 11px) and a small `PLACEHOLDER` caption beneath.
- Use `onError` on the `<img>` to flip `imageBroken=true` and fall back to the placeholder.
- Bottom-gradient overlay for legibility: `linear-gradient(to bottom, rgba(0,0,0,.05) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,.45) 100%)`, `pointer-events: none`.

**Hero overlay elements** (all `position: absolute` over the image):

1. **Tag chip** top-left (16px from edges):
   - Background `rgba(255,255,255,.95)` + `backdrop-blur(6px)`, color `--foreground`
   - `padding: 5px 12px; border-radius: 999px`
   - Plus Jakarta 600 12px, `white-space: nowrap`
   - Content: `recipe.cuisine[0]` or `Bữa chính` fallback

2. **Match score pill** top-right at `right: 64px` (leaves room for close button):
   - Only render if `recipe.scores?.finalScore != null` (i.e. this is a search/trending result, not a directly-loaded recipe)
   - `bg-{accent} text-white px-3.5 py-1.5 rounded-full`
   - Bricolage Grotesque 700 14px
   - Content: `{Math.round(finalScore * 100)}%`
   - Shadow: `0 4px 12px rgba(124,45,18,.3)`

3. **Close button** top-right (16px from edges):
   - 36×36 circle, `bg-white/95` + `backdrop-blur(6px)`
   - Lucide `X` icon, 16px, strokeWidth 2.5
   - `cursor: pointer`, on hover: `transform: rotate(90deg)` (150ms transition)
   - `aria-label="Đóng"`
   - Shadow: `0 2px 8px rgba(0,0,0,.18)`

4. **Title + action buttons row** at the bottom of the image (`left: 24px; right: 24px; bottom: 18px`):
   - `display: flex; align-items: flex-end; justify-content: space-between; gap: 16px`
   - **Left side** (`flex: 1; min-width: 0`):
     - `<h2 id="fm-modal-title">` with the dish name. Bricolage 800, `clamp(28px, 4vw, 38px)`, `line-height: 1.05`, `letter-spacing: -0.02em`, color white, `text-shadow: 0 2px 12px rgba(0,0,0,.45)`, `text-wrap: balance`
     - Below it: English name in JetBrains Mono 11px, opacity 0.85, `text-shadow: 0 1px 6px rgba(0,0,0,.55)`
   - **Right side** (`flex-shrink: 0`, `display: flex; gap: 8px`): three action pills (see below)

**Action buttons on hero overlay** (Like / Save / Cook):

These replace the card's old action row. Three frosted-white pills sitting over the image, right-aligned:

```ts
const ACTIONS = [
  { id: 'like', label: 'Thích',  color: '#DC2626' /* heart */ },
  { id: 'save', label: 'Lưu',    color: '#2563EB' /* bookmark */ },
  { id: 'cook', label: 'Đã nấu', color: '#16A34A' /* check */ },
];
```

Each pill (inactive state):
- `display: inline-flex; align-items: center; gap: 6px`
- `background: rgba(255,255,255,.92)` + `backdrop-blur(8px)`
- `color: var(--foreground)`
- `border: 1.5px solid rgba(255,255,255,.6)`
- `padding: 8px 14px; border-radius: 999px`
- Plus Jakarta 700 13px, `white-space: nowrap`
- Shadow: `0 2px 8px rgba(0,0,0,.2)`
- Lucide icon 14px, strokeWidth 2.2

Each pill (active state — after click, for 1400ms):
- `background: {color}` (e.g. `#DC2626` for Like)
- `color: white`
- `border-color: {color}`
- Heart/bookmark icons fill solid; check icon stays outlined (it's a checkmark in a circle, never filled)
- Shadow grows: `0 4px 12px {color}55`

On click: call `e.stopPropagation()` (defensive), call `onInteraction?.(recipe._id, action.id)`, set local `activeAction` for 1400ms then clear.

**Section 2 — Body** (everything below the image, in a `<div>` with `overflow-y: auto; flex: 1`):

**2a. Meta row** (`bg-white; padding: 20px 28px 16px; border-bottom: 1px solid --border-soft; display: flex; flex-wrap: wrap; gap: 18px`):

Four meta cells. Each cell is `flex: 1 1 180px; min-width: 0; display: flex; align-items: center; gap: 12px`:

| Cell | Icon | Label (Mono kicker) | Value (Bricolage 700 18px) | Sub (Plus Jakarta 11px muted) |
|---|---|---|---|---|
| Time | clock | TỔNG THỜI GIAN | `{totalTime} phút` | `Sơ chế {prepTime}' · Nấu {cookTime}'` |
| Rating | star (filled `#F59E0B`) | ĐÁNH GIÁ | `{rating.avg}★` | `{rating.count} lượt` |
| Servings | users | KHẨU PHẦN | `{servings}` | `{yield}` |
| Difficulty | bar-chart-2 | ĐỘ KHÓ | `{difficulty}` | `{cuisine[0]}` |

Each icon sits in a 38×38 cream-bg rounded box (`bg-page; border: 1px solid --border-soft; border-radius: 10px`).

If `recipe.difficulty` doesn't exist on your type, derive from `totalTime`: ≤15 → `Dễ`, ≤45 → `Trung bình`, else `Khó`.

**2b. Cuisine strip** (`bg-white; padding: 14px 28px; border-bottom: 1px solid --border-soft; display: flex; flex-wrap: wrap; gap: 6px; align-items: center`):

- Mono 10px label `PHÂN LOẠI` (color muted)
- Each `cuisine[]` entry as a pill: `bg-[#FFF7E8] text-[#78350F] border border-[#FDE68A] px-2.5 py-0.5 rounded-full font-semibold text-[11px] whitespace-nowrap`

**2c. Two-column section** — Ingredients (left) + Instructions (right):

- Wrapper: `display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); background: white`
- On mobile (< 640px), collapse to single column (1fr).

**Left column — Ingredients** (`bg-page; padding: 24px 28px; border-right: 1px solid --border-soft`):

- Header row: h3 `Nguyên liệu` (Bricolage 800 22px) + count chip on the right (Mono 10px `{N} món`)
- Each ingredient as a `<li>`:
  - `display: flex; align-items: flex-start; gap: 10px; padding: 8px 10px; border-radius: 10px; border: 1px solid --border-soft`
  - If the user has this ingredient in their fridge (intersect with current `ingredients` state from the home page): green-tinted state — `bg-[#ECFDF5]; border-color: #BBF7D0` with a filled green circle (✓ inside)
  - Otherwise: white bg, hollow circle (outline only)
  - Right of circle: ingredient `name` (Plus Jakarta 600 14px) on first line, `quantity` (JetBrains Mono 11px muted) on second line if present

How to know if user "has" an ingredient: the modal needs access to the home page's current `ingredients` state. Easiest path is to lift this into a context, or pass it explicitly through Feed → RecipeCard → onClick handler. Since `FridgeMindHome` already owns ingredients state, just pass it as a prop to `RecipeModal` along with `recipe`.

**Right column — Instructions** (`bg-white; padding: 24px 28px`):

- Header row: h3 `Cách làm` (Bricolage 800 22px) + count chip on the right (Mono 10px `{N} bước`)
- Each instruction as a `<li>`:
  - `display: flex; gap: 14px`
  - Step number: 28×28 circle `bg-{accent} text-white`, Bricolage 800 14px, shadow `0 2px 6px {accent}55`
  - Body: Plus Jakarta 14.5px, `line-height: 1.6`, `padding-top: 4px` to align with the step number

If `recipe.instructions` is a single string (not yet an array — depends on your data quality), split on `". "` as a fallback.

**2d. Nutrition section** (`bg-page; padding: 20px 28px; border-top: 1px solid --border-soft`):

- Header row: h4 `Dinh dưỡng (mỗi khẩu phần)` (Bricolage 700 16px) + Mono 10px `ƯỚC TÍNH` label on right
- Grid: `grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px`
- Each entry: `bg-white; border: 1px solid --border-soft; border-radius: 10px; padding: 10px 12px`
  - Mono 10px label (translated: `calories` → `Calo`, `protein` → `Đạm`, `totalCarb` → `Carb`, `sodium` → `Natri`, `dietaryFiber` → `Chất xơ`, `calcium` → `Canxi`, `potassium` → `Kali`)
  - Bricolage 700 17px value
- Only render this whole section if `recipe.nutrition` exists and has any non-empty values.

**There is NO footer.** The modal ends with the nutrition section. Actions (Like/Save/Cook) live on the hero overlay, not at the bottom.

---

### Screen 2 — Recipe modal (overlay, not a separate route)

Modal renders inside `FridgeMindHome` as a portal/conditional. State: `const [activeRecipe, setActiveRecipe] = useState<RecommendResult | null>(null);`. Pass `setActiveRecipe` down to `Feed` → `RecipeCard.onClick`. Render `<RecipeModal recipe={activeRecipe} ingredients={ingredients} onClose={() => setActiveRecipe(null)} onInteraction={...} accent={accent} />` at the root of `FridgeMindHome`.

No URL state for the modal in v1. If you want a shareable URL later, add `/demo?recipe={id}` and have an effect sync `searchParams` ↔ `activeRecipe`. Out of scope for this redesign.

### `Feed.tsx`

- Wrapper `section`: `max-w-[1200px] mx-auto px-8 pt-11 pb-16`
- **Header row** (`flex items-end justify-between flex-wrap gap-4 mb-6`):
  - Left column:
    - Eyebrow pill: `inline-flex items-center gap-2 bg-{accent or foreground} text-white px-3 py-1 rounded-full text-[11px] font-semibold uppercase letter-spacing-[0.1em] mb-3 whitespace-nowrap`. For trending mode use `🔥 Live · cập nhật mỗi 5 phút` with accent background. For results mode use `🍽 Khớp với {N} nguyên liệu` with foreground background.
    - h2: Bricolage 800 48px, `line-height: 1`, `letter-spacing: -0.03em`. Text-wrap balance. Content: trending = `Đang hot hôm nay` / `Món thịnh hành tối nay` / `🔥 Đang trend tối nay`. Results: `Gợi ý cho bạn` / `Tối nay quẩy mấy món này`.
    - Subtitle: Plus Jakarta Sans 15px, color `--muted-foreground`, weight 500, `margin-top: 2`. Per tone.
  - Right column (text-right): JetBrains Mono 11px `--muted-foreground` `letter-spacing: 0.05em`:
    - `hiển thị` then `<b>` Bricolage 16px `--foreground` of the visible count
    - newline + `trên {total} món`

- **Grid**: `display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px`. Each cell is a `RecipeCard`.

- **"Xem thêm" button** (only when more items remain): centered, `margin-top: 36px`:
  - `bg-white text-foreground border-2 border-foreground rounded-full px-8 py-3.5 font-display font-bold text-[16px]` + chunky shadow `4px 4px 0 var(--foreground)`
  - Inside: `Xem thêm` + a pill child `bg-{accent} text-white rounded-full px-2 py-0.5 font-mono text-[12px] font-bold` showing `+{min(4, remaining)}`
  - On hover: `transform: translate(-2px, -2px)`; shadow grows to `6px 6px 0 var(--foreground)`. 150ms transition.
  - On click: `setShown(s => Math.min(s + 4, total))`.
- When all shown, replace the button with a small line: `Đã hiện hết {N} món · ` + a `Lên đầu ↑` text button (color = accent) that scrolls to top smoothly.

- **Pagination reset rule**: when ingredients or mode change, reset shown to 4. Implement with `useEffect` comparing a fingerprint string like `${mode}|${ingredients.join(',')}`.

### `AppFooter.tsx`

- `border-t border-border-soft px-8 py-6` inside the `max-w-[1200px]` wrapper
- `flex items-center justify-between flex-wrap gap-4`
- Left: `BrandMark size={28}` + a 2-line stack:
  - `Fridge Mind AI` Bricolage 700 15px `--foreground`
  - `© 2026 · Cook-What-You-Have` Plus Jakarta 11px `--muted-foreground`
- Right cluster (Plus Jakarta 12px `--muted-foreground`, gap 6):
  - `700K rating thật · Food.com (Kaggle)`
  - `231K công thức · MongoDB Vector Search`
  - `< 200ms · top-k retrieval`

---

## Interactions & Behavior

| Action | Effect |
|---|---|
| Type in search input + press Enter | Add chip; clear input. |
| Type + click `Thêm` | Same as Enter. |
| Type `,` | Add chip (use the value before the comma). |
| Click chip | Remove that ingredient from list. |
| Backspace on empty input | Remove last chip. |
| Click quick-add suggestion | Add chip; input untouched. |
| Click `Tìm món` | Commit any pending input. Call recommend API. Set `hasSearched=true`. Switch mode to `'results'`. |
| Click `Thịnh hành` in toggle | Switch mode; feed re-sorts by popularity. Pagination resets to 4. |
| Click `Kết quả` in toggle | Switch mode; feed shows search results. Disabled until first search. |
| Click `Xem thêm +4` | `shown += 4`. If `shown >= total`, button morphs to "Lên đầu ↑". |
| Scroll past 80px | Sticky header gains backdrop blur + bottom border, 250ms transition. |
| **Click anywhere on a recipe card** | **Opens the recipe modal**. The card's nested "Vì sao gợi món này" toggle must `stopPropagation`. |
| **Click modal backdrop** | **Closes modal.** |
| **Press Esc while modal open** | **Closes modal.** |
| **Click X button in modal** | **Closes modal.** (X also has a 90° rotate-on-hover transition.) |
| **Click action pill in modal hero (Thích/Lưu/Đã nấu)** | Optimistic UI: pill fills with action color for 1400ms. POST to `/api/interactions`. |
| Resize below ~640px wide | Grid collapses to 1 column; nav links may need a kebab on smallest sizes. Modal two-column body also collapses to 1 column. |

**Empty state for trending mode** must never be empty — call `/api/trending` on mount and always show at least 4 recipes. If the API is slow, show skeleton cards (180px-tall cream blocks with `animate-pulse`).

**Loading state for results mode**: same skeleton grid, but keep the header showing "Đang tìm…" or "Searching…" (per tone).

**Error state**: a single cream-bg card row spanning the grid width with `bg-red-50 border border-red-200 text-red-700` and a friendly message + Retry button.

---

## State Management

A single client component `FridgeMindHome` owns:

```ts
const [ingredients, setIngredients] = useState<string[]>([]);
const [inputText, setInputText] = useState('');
const [results, setResults] = useState<RecommendResult[]>([]);
const [trending, setTrending] = useState<RecommendResult[]>([]);
const [mode, setMode] = useState<'trending' | 'results'>('trending');
const [hasSearched, setHasSearched] = useState(false);
const [shown, setShown] = useState(4);
const [isPending, startTransition] = useTransition();
const [error, setError] = useState<string | null>(null);
```

Derived:

```ts
const feed = mode === 'trending' ? trending : results;
const visible = feed.slice(0, shown);
const remaining = feed.length - shown;
```

Extract ingredient logic into `useIngredients()` hook so `SearchBar` can stay dumb:

```ts
function useIngredients() {
  const [items, setItems] = useState<string[]>([]);
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const t = raw.trim().toLowerCase();
    if (!t || items.includes(t)) { setText(''); return; }
    setItems([...items, t]);
    setText('');
  };
  const remove = (x: string) => setItems(items.filter(i => i !== x));
  const onKey: KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text.replace(/,$/, ''));
    } else if (e.key === 'Backspace' && !text && items.length) {
      setItems(items.slice(0, -1));
    }
  };
  return { items, setItems, text, setText, add, remove, onKey };
}
```

---

## API Wiring

You already have `POST /api/recommend` and `POST /api/interactions`. Add one new endpoint:

### `GET /api/trending` (new)

`src/app/api/trending/route.ts`:

```ts
import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';

export async function GET() {
  const client = await clientPromise;
  const db = client.db('fridgemind');
  // Top 16 by rolling popularity. Sort by recent interaction count if you
  // have it, else fall back to recipe.popularity.
  const recipes = await db.collection('recipes')
    .find({}, { projection: { embedding: 0 } })
    .sort({ popularity: -1, 'rating.avg': -1 })
    .limit(16)
    .toArray();

  // Shape as RecommendResult so RecipeCard's existing API works.
  const results = recipes.map((recipe, i) => ({
    recipe,
    finalScore: Math.max(0.6, 1 - i * 0.025),  // monotonically decreasing
    scores: { vector: 0, ingredientMatch: 0, collaborative: 0, popularity: recipe.popularity / 100 },
    explanation: {
      matchedIngredients: [],
      missingIngredients: [],
      matchRatio: '',
      cfSignal: null,
      popularityNote: `${(recipe.rating?.count ?? 0).toLocaleString('vi-VN')} người đã đánh giá · ${recipe.rating?.avg?.toFixed(1) ?? '—'}★`,
    },
  }));

  return NextResponse.json({ results, total: results.length });
}
```

### Calls from `FridgeMindHome`

```ts
useEffect(() => {
  fetch('/api/trending').then(r => r.json()).then(d => setTrending(d.results ?? []));
}, []);

const handleSearch = () => {
  if (inputText.trim()) addIngredient(inputText);  // commit pending
  if (ingredients.length === 0) return;
  setError(null);
  setHasSearched(true);
  setMode('results');
  startTransition(async () => {
    const res = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ingredients, userId: undefined /* hook up later */ }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error ?? 'Failed'); setResults([]); return; }
    setResults(data.results ?? []);
  });
};
```

Keep `onInteraction` as in the existing demo page — just pass it down through `Feed` → `RecipeCard`.

---

## Design Tokens

**All of these already exist in `src/app/globals.css`** under `:root` — use the CSS variables, don't hard-code:

| Token | Value | Where it shows up |
|---|---|---|
| `--page` | `#FFFBF5` | Page background, button text on dark btns |
| `--card` | `#FFFFFF` | Recipe card bg, search bar bg |
| `--foreground` | `#1C1917` | Body text, dark border (search-bar 2px border), sticker shadow |
| `--muted-foreground` | `#A8A29E` | Meta text, eyebrows, labels |
| `--brand` (primary) | `#EA580C` | Accent: AI sticker, primary buttons, match badge, trending eyebrow |
| `--secondary` | `#FEF3C7` | Hero decorative circle, "Thiếu N" pill bg |
| `--accent` | `#FEF3C7` | (same as secondary) |
| `--border` | `#E7E0D8` | All card/pill borders, suggestion dashed border |
| `--border-soft` | `#F0EAE0` | Footer/sticky-header bottom border, card-internal divider |
| `--input` | `#E7E0D8` | Input border (none — input is borderless inside pill) |
| `--ring` | `#EA580C` | Focus ring (use sparingly; the search-bar already has prominent border) |
| custom (not in tokens) | `#FFF7E8` | "cream" — secondary button bg in search bar. Add as `--cream` if you want. |
| custom | `#16A34A` / `#166534` / `#ECFDF5` / `#BBF7D0` | Green ingredient-match pill (you may already have `--status-success`) |
| custom | `#78350F` / `#FEF3C7` / `#FDE68A` | Yellow "Thiếu" pill |
| custom | `#DC2626`, `#2563EB`, `#16A34A` | Action button active colors (Like/Save/Cook) |

### Typography

Add to `src/app/layout.tsx`:

```ts
import { Roboto, Bricolage_Grotesque, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';

const roboto = Roboto({ /* existing */ });

const bricolage = Bricolage_Grotesque({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-display',
  axes: ['wdth', 'opsz'],          // Bricolage is variable
  display: 'swap',
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-sans-pro',
  display: 'swap',
});
const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

// in <html className=...>
className={`${roboto.variable} ${bricolage.variable} ${jakarta.variable} ${mono.variable} h-full antialiased`}
```

In `globals.css`'s `@theme inline` block, add:

```css
--font-display: var(--font-display);
--font-mono: var(--font-mono);
```

Then in Tailwind, `font-display`, `font-sans`, `font-mono` resolve correctly.

**Type scale used (after font is bound):**

| Role | Family | Size | Weight | Line | Tracking |
|---|---|---|---|---|---|
| Giant headline | Bricolage Grotesque | `clamp(72px, 11vw, 168px)` | 800 | 0.88 | -0.045em |
| Section h2 | Bricolage | 48px | 800 | 1 | -0.03em |
| Card title (h3) | Bricolage | 20px | 700 | 1.1 | -0.01em |
| Logo wordmark | Bricolage | 18px | 800 | 1 | -0.02em |
| Body | Plus Jakarta Sans | 14–18px | 400–600 | 1.5–1.55 | — |
| Eyebrow / meta | JetBrains Mono | 10–11px | 400–600 | 1 | 0.10–0.20em |
| Card meta | Plus Jakarta | 12px | 500 | — | — |

### Border-radius

Use the existing scale (`--radius: 0.75rem` etc.) where possible. New explicit values:

- Recipe card: `20px`
- Search-bar pill, chip pills, eyebrow pills, all buttons: `9999px`
- Mode toggle outer pill: `9999px`
- Explanation block (inside expanded card): `10px`
- Sticker "AI" badge: `24px`

### Shadows

- Search bar: `0 1px 0 rgba(0,0,0,.02), 0 16px 40px rgba(124,45,18,.10)`
- Cards (rest): `0 1px 0 rgba(0,0,0,.02), 0 8px 24px rgba(124,45,18,.06)`
- Cards (hover): `0 1px 0 rgba(0,0,0,.02), 0 14px 32px rgba(124,45,18,.12)`
- Chip pill (chunky offset): `2px 2px 0 var(--foreground)`
- "Xem thêm" button: `4px 4px 0 var(--foreground)` (hover: `6px 6px 0 var(--foreground)`)
- "AI" sticker in hero: `8px 8px 0 var(--foreground)`
- Rank badge & match pill on card image: `0 2px 6px rgba(0,0,0,.18)` and `0 2px 6px rgba(124,45,18,.25)`
- Primary `Tìm món` button: `0 4px 12px rgba(234,88,12,.4)`

---

## Vietnamese Copy — three tones

Centralize in `src/lib/copy.ts` so future variants (English, A/B copy tests) are easy. The full table is in the prototype: `design_reference/shared.jsx`, see the `COPY` object. Suggested first version uses **casual** tone; expose a `tone` env var or `searchParams.tone` if you want to test the others.

Key strings (casual default):

| Key | Casual |
|---|---|
| tagline | `Tủ lạnh có gì, AI nấu được đó` |
| heroSub | `Gõ vài nguyên liệu, tụi mình lo phần còn lại — ưu tiên món bạn (và người giống bạn) sẽ thích.` |
| placeholder | `cà chua, trứng, hành lá…` |
| addBtn | `Thêm` |
| searchBtn | `Tìm món` |
| trendingBtn | `Thịnh hành` |
| resultsBtn | `Kết quả` |
| chipsLabel | `Đang có trong tủ` |
| quickAdd | `Thêm nhanh` |
| feedTrendingTitle | `Đang hot hôm nay` |
| feedTrendingSub | `Mấy món được nấu nhiều nhất 24h qua.` |
| feedResultsTitle | `Gợi ý cho bạn` |
| feedResultsSub | `Đã lọc theo gu của bạn và nguyên liệu đang có.` |
| seeMore | `Xem thêm` |
| backToTop | `Lên đầu` |
| missing | `Thiếu` |
| why | `Vì sao gợi món này` |

---

## Assets

No image assets needed. All decorative elements are CSS shapes or inline SVG (the `BrandMark`, lucide icons). Recipe images come from MongoDB.

If you want a favicon/OG image with the new logo, generate one from the `BrandMark` SVG at 512×512 against the `--brand` background; export to PNG.

---

## Files

The design reference lives in `design_reference/`:

| File | What it is |
|---|---|
| `Fridge Mind AI.html` | The runnable prototype. Open in a browser to interact. Click any recipe card to see the modal. |
| `app.jsx` | All custom React components (`BrandMark`, `StickyHeader`, `Hero`, `SearchBar`, `ModeToggle`, `Feed`, `AppFooter`, `FridgeMindApp`) inline. Style values are inline `style={{}}` — copy verbatim into your Tailwind classes (e.g. `letterSpacing: '-.045em'` → `tracking-[-0.045em]`). |
| `recipe-card.jsx` | The new `RecipeCard` layout. **Note: the old in-card action row has been removed** — actions now live in `recipe-modal.jsx`. Key thing to lift: image plate + match badge + ingredient pills + expanded score bars. The whole card is clickable; the "Vì sao" toggle stops propagation. |
| `recipe-modal.jsx` | **NEW.** The centered popup. Cover-image hero with title + 3 action pills overlay, then meta row, cuisine strip, two-column ingredients + instructions, nutrition grid. Backdrop blur + Esc/click-outside to close. |
| `shared.jsx` | Mock dataset (16 Vietnamese dishes), `useIngredients` hook (port to TS), full `COPY` table for all three tones, plus `RECIPE_DETAILS` keyed by id giving production-shape data (ingredients with quantity, instructions array, nutrition, etc.) — **prototype-only**; production reads these fields directly from MongoDB. |
| `tweaks-panel.jsx` | The in-prototype tweaks panel — **prototype-only**, do not port. It's how the designer toggled tones and accent colors during review. |
| `favicon.ico` | Generated favicon based on `BrandMark` (chef-hat-and-fridge mark, dark warm bg, orange accent). Three sizes embedded (16/32/48). Drop this into `src/app/favicon.ico` and Next.js auto-picks it up. |
| `favicon-preview.png` | 256×256 PNG of the same icon — use as Apple touch icon / OG image base. |

---

## Notes for the implementer

- **Don't bring Bricolage Grotesque if Roboto is already loaded for nav** — load it specifically with `next/font/google` so it's subset-trimmed. Vietnamese subset is essential (the diacritics are part of the brand).
- **`white-space: nowrap` is non-negotiable** on every pill/chip/button label. Vietnamese diacritic-stacked text wraps inside small containers very aggressively in Chrome/Safari. The prototype hit this bug — see commits in the design files where it was fixed.
- **The "AI" sticker is the brand moment**. Don't make it smaller or straighter than the spec (`rotate(-2.5deg)`, `8px 8px 0` shadow). It's intentionally chunky/loud.
- **Sticky header rule**: state change at scrollY > 80, not 0 — gives the hero a moment to breathe before the chrome appears.
- **The Tweaks panel and any `EDITMODE-BEGIN` / `EDITMODE-END` markers in the design files are prototype-only** — do not copy.
- The mock recipe data (16 dishes) is for reference of the **kind of content** the feed will hold — title length, mix of cuisines, distribution of difficulty/time. Don't seed it as production data; you already have your own seeded recipes via `scripts/seed-recipes.mjs`.
- Existing `IngredientInput.tsx` uses English-only `SUGGESTIONS`. Update to Vietnamese pool (see `shared.jsx`'s `SUGGEST_POOL`).
- The existing `(dashboard)/layout.tsx` has a radial-gradient background. The redesign uses a flat `--page` color + the hero's own decorative shapes — remove that layout-level gradient so the hero shapes read cleanly.

If anything in this README contradicts the design files, the **design files win** — re-open `Fridge Mind AI.html` in a browser and trust your eyes.

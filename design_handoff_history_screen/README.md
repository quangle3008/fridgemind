# Handoff: Màn hình Lịch sử & Trạng thái tương tác (Thích / Lưu / Đã nấu)

## Tổng quan (Overview)

Bundle này gồm:
1. **Màn hình "Lịch sử"** mới — người dùng bấm "Lịch sử" trên header để xem toàn bộ món họ đã thích / lưu / đánh dấu đã nấu, sắp theo timeline.
2. **Trạng thái tương tác có thật và đồng bộ** giữa 3 nơi:
   - Card món ở feed (Thịnh hành / Kết quả)
   - Modal chi tiết món
   - Màn hình Lịch sử

Các nút Thích / Lưu trở thành **toggle thực sự** — đang bật thì nút sáng lên (đỏ/xanh), bấm lại để tắt. Nút "Đã nấu" thì append-only (mỗi lần bấm thêm một entry "đã nấu" mới vào lịch sử, hiển thị tổng số lần như "Đã nấu·3").

## Về các file design (About the design files)

**Các file `.jsx` và `.html` trong `design_reference/` là design references**, được viết bằng React + Babel inline JSX để chạy nguyên-trang trong trình duyệt. **Không nên copy nguyên xi vào production.** Hãy:

- Tái tạo cùng look & behavior trong codebase thực của bạn (React + TS, Next.js, Vue, SwiftUI, native — tuỳ stack).
- Dùng design tokens, component library, và state-management pattern hiện có của codebase.
- Nếu chưa có stack, chọn framework phù hợp với target app rồi triển khai theo design tokens dưới đây.

## Fidelity

**High-fidelity (hifi).** Mockup đã pixel-perfect: màu hex, typography, spacing, animation/transition đều có giá trị cụ thể trong code. Dev nên tái dựng đúng tỉ lệ và visual rhythm trong codebase đích.

## Các màn hình & view (Screens / Views)

### 1. Màn hình "Lịch sử của bạn" (HistoryScreen)

- **Name**: `HistoryScreen`
- **Trigger**: Bấm link "Lịch sử" trên sticky header → view chuyển từ `home` sang `history`. Nút "Quay lại" trong màn → về `home`.
- **Purpose**: Người dùng xem lại mọi món đã tương tác, lọc theo loại, tìm kiếm, sắp xếp; có thể "Nấu lại" (ghi nhận thêm 1 lần nấu) hoặc mở chi tiết món để bỏ thích/lưu.

#### Layout (top → bottom)

| Vùng | Nội dung | Spacing |
|---|---|---|
| Top bar | Nút "Quay lại" (pill, viền `#E7E0D8`) + breadcrumb monospace `/ lịch sử tương tác` | `margin-bottom: 22px` |
| Hero | Title `Lịch sử của bạn` (font Bricolage Grotesque 800, `clamp(48px, 7vw, 84px)`, line-height .92, letter-spacing -.035em). Mô tả phụ + bên phải có thẻ "Món bạn nấu nhiều nhất" | `margin-bottom: 24px` |
| 4 thẻ thống kê / filter | Tất cả · Đã thích · Đã lưu · Đã nấu. Mỗi thẻ = filter button. Active = nền màu (đỏ/xanh dương/xanh lá/đen), shadow đậm hơn. | `display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 24px` |
| Hint banner | "Mở một món rồi bấm lại nút ♥ Thích hoặc 🔖 Lưu để bỏ khỏi lịch sử…" — nền `#FFF7E8`, icon tròn accent | `margin-bottom: 14px` |
| Toolbar | Ô search "Tìm trong lịch sử…" + segmented control sort (Mới nhất / Cũ nhất / Đánh giá) | `margin-bottom: 18px` |
| Timeline | Nhóm theo bucket thời gian (Hôm nay / Hôm qua / Tuần này / Tháng này / Trước đó). Mỗi nhóm có heading 22px + count. Mỗi entry = 1 HistoryRow. | `gap: 28px` giữa nhóm, `gap: 8px` giữa rows |
| Empty state | "Chưa có … nào" + nút "Khám phá món ngon" | padding `60px 20px`, viền dashed |
| Container | `max-width: 1200px; margin: 0 auto; padding: 32px 32px 64px` |

#### Stat card (4 thẻ filter)

- Width: `flex: 1; min-width: 180px-200px`
- Padding: `18px 20px`
- Border-radius: `18px`
- Border: `1.5px solid #E7E0D8` (inactive) / `1.5px solid <activeColor>` (active)
- Inactive shadow: `0 1px 0 rgba(0,0,0,.02), 0 6px 18px rgba(124,45,18,.05)`
- Active shadow: `0 8px 22px <activeColor>40` (40 = 25% alpha)
- Icon block: `48×48`, radius `14px`, bg `<actionBg>` (e.g. `#FEF2F2` cho like) hoặc `rgba(255,255,255,.18)` khi active
- Label monospace 10px uppercase letter-spacing `.15em`
- Số đếm: Bricolage Grotesque 800, 36px, line-height 1, letter-spacing `-.03em`

#### HistoryRow (mỗi entry)

- Layout: `display: grid; grid-template-columns: 76px 1fr auto; gap: 16px; align-items: center`
- Padding: `14px 16px`
- Background: `#fff` (default), `#FFFBF5` (hover)
- Border: `1px solid #F0EAE0` (default) → `#E7E0D8` (hover)
- Border-radius: `14px`

**Cột 1 — Thumbnail 76×76:**
- Border-radius `12px`, nền theo `recipe.color` (xem palette dưới)
- Bên trong có vòng tròn placeholder `48×48` dashed (giả ảnh)
- Badge action ở góc dưới-phải: `26×26`, tròn, viền trắng 2px, nền theo màu hành động (đỏ/xanh/xanh lá), chứa icon

**Cột 2 — Nội dung:**
- Tên món `<h4>`: Bricolage Grotesque 700, 18px, letter-spacing `-.01em`
- Chip hành động bên cạnh tên: `padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600` — nền + viền theo màu hành động
- Meta row: thời gian, độ khó, rating sao, time-ago + giờ — `font-size: 12px; color: #78716C; gap: 12px`
- Ghi chú (nếu có): nền `#FFF7E8`, italic, viền `#F0EAE0`, padding `3px 10px`, radius `8px`

**Cột 3 — Actions:**
- Nút "Nấu lại" (chỉ hiện khi `entry.action === 'cook'`): icon refresh, `34×34`, radius 10. Khi vừa bấm, nút phóng to 1.1× + đổi xanh lá `#16A34A` + icon check trong 1.1s.
- Nút "Xem công thức" (mở modal): icon mũi tên phải, `34×34`.
- *(Đã loại bỏ nút "Xoá khỏi lịch sử" — bỏ thích/lưu bằng cách mở modal & bấm lại nút)*

### 2. Sticky header — link "Lịch sử"

Đặt active state khi `view === 'history'`: chữ đổi sang color accent, font-weight 700. Có icon đồng hồ nhỏ trước chữ.

### 3. RecipeCard (feed) — actions đồng bộ

Card hiện ở Thịnh hành / Kết quả. Phần dưới có 3 nút Thích / Lưu / Đã nấu.

**Hành vi mới:**
- Đọc `hist.isLiked(recipe)`, `hist.isSaved(recipe)`, `hist.cookCount(recipe)` để xác định active state.
- Active style:
  - Background: `<color>18` (alpha ~9%)
  - Color (text + icon): `<color>` (đỏ/xanh dương/xanh lá đặc)
  - Border: `1.5px solid <color>88`
  - Shadow: `0 0 0 3px <color>1F` (glow ring)
  - Icon `fill` = `<color>` (cho like + save; cook giữ stroke-only)
- Label đổi theo state:
  - Like: "Thích" → "Đã thích"
  - Save: "Lưu" → "Đã lưu"
  - Cook: "Đã nấu" → "Đã nấu·<N>" (chữ N là `cookCount`)
- Bấm cook ⇒ thêm cook entry + pulse scale(1.08) trong 0.9s

### 4. RecipeModal — actions đồng bộ

Phần overlay buttons ở góc dưới-phải của ảnh hero. Cùng logic như card nhưng:
- Active background = solid color (`#DC2626` / `#2563EB` / `#16A34A`), color trắng
- Glow: `box-shadow: 0 4px 16px <color>80, 0 0 0 4px <color>22`
- Title attr: "Bỏ đã thích" khi đang active, "Thích" khi chưa
- Transition: chỉ trên `transform` (`transform .18s`), KHÔNG `transition: all` vì gây lỗi stuck-transition với `backdrop-filter`

## Interactions & Behavior

### View routing (single-page)

```
view: 'home' | 'history'
navigate(v): setView(v) + window.scrollTo({top:0, behavior:'smooth'})
```

Click "Lịch sử" → `navigate('history')`. Click "Quay lại" → `navigate('home')`.

### Hook `useHistory()` — single source of truth

State:
- `history: Array<{uid, recipe, action, note, time}>`

Action shape:
- `action: 'like' | 'save' | 'cook'`
- `note: string | null`
- `time: Date`

Functions:
- `isLiked(recipe)` → boolean
- `isSaved(recipe)` → boolean
- `cookCount(recipe)` → number
- `toggleLike(recipe)` — nếu đã có entry like cho recipe thì xoá, không thì thêm mới với `time = new Date()`. Like/save **một entry duy nhất** mỗi recipe.
- `toggleSave(recipe)` — tương tự
- `addCook(recipe, note?)` — luôn append entry mới. Note mặc định = `"Nấu lại lần thứ N"` với N = số lần cook trước đó + 1.

**Quan trọng:** Hook này được khởi tạo MỘT lần ở component top-level (`FridgeMindApp`) rồi truyền xuống Feed → RecipeCard, HistoryScreen, và RecipeModal qua prop `hist`. KHÔNG khởi tạo trong từng component con — sẽ tạo nhiều bản state riêng biệt.

### Filter & sort logic

```
filter: 'all' | 'like' | 'save' | 'cook'
sort:   'recent' | 'oldest' | 'rating'
query:  string  (search trên recipe.name + recipe.en, lowercase)
```

Group by date bucket — chỉ khi `sort` là `recent`/`oldest`. Nếu `sort === 'rating'`, gom thành 1 nhóm "Sắp theo đánh giá".

Date bucket logic (so sánh với `now = new Date('2026-05-27T19:30:00')` cho demo; production = `new Date()`):
- `diffDays === 0` → "Hôm nay"
- `diffDays === 1` → "Hôm qua"
- `< 7` → "Tuần này"
- `< 30` → "Tháng này"
- ngược lại → "Trước đó"

### Quick-log "Nấu lại"

Bấm nút refresh trên row đã nấu → `addCook(recipe)` → toast hiện ở top-center (sticky, fixed):
- Background `#16A34A`, padding `16px 22px 16px 18px`, radius `16px`
- Box-shadow `0 18px 40px rgba(22,163,74,.35), 0 4px 12px rgba(0,0,0,.15)`
- Border `2px solid rgba(255,255,255,.3)`
- Animation `toastIn .4s cubic-bezier(.34,1.56,.64,1)` (bounce-in)
- Z-index 1000
- Tự ẩn sau 2600ms

Đồng thời nút refresh đó pulse: `transform: scale(1.1)` + đổi xanh lá + icon check, kéo dài 1.1s.

### Empty state

Khi `filtered.length === 0`:
- Box dashed `1.5px #E7E0D8`, radius 20px
- Heading "Chưa có <label> nào"
- Mô tả
- Nút accent "Khám phá món ngon" → `onBack()` (về home)

## State management

State chính cần lift up top-level:
- `history` (qua `useHistory`)
- `view: 'home' | 'history'`
- `activeRecipe: Recipe | null` (modal đang mở)

Pass `hist` xuống các con. Modal nhận thêm `recipe` + `onClose`.

## Design tokens

### Colors

```
/* Brand */
--page         : #FFFBF5
--card         : #FFFFFF
--ink          : #1C1917
--muted        : #78716C
--border       : #E7E0D8
--border-soft  : #F0EAE0
--cream        : #FFF7E8

/* Action colors */
--like  : #DC2626   /* đỏ */
--save  : #2563EB   /* xanh dương */
--cook  : #16A34A   /* xanh lá */

/* Action backgrounds (soft) */
--like-bg     : #FEF2F2
--like-border : #FECACA
--save-bg     : #EFF6FF
--save-border : #BFDBFE
--cook-bg     : #F0FDF4
--cook-border : #BBF7D0

/* Recipe color palette (thumbnail) */
tomato: { block:#FFE5D6, label:#7C2D12 }
spring: { block:#D9F0C1, label:#365314 }
sun:    { block:#FEF3C7, label:#78350F }
ocean:  { block:#D9EBFA, label:#1E40AF }
rust:   { block:#FAD7C2, label:#7C2D12 }
```

Active button glow (soft ring):
- Card: `box-shadow: 0 0 0 3px <color>1F` (alpha ~12%)
- Modal: `box-shadow: 0 4px 16px <color>80, 0 0 0 4px <color>22`

### Typography

```
--font-display : "Bricolage Grotesque", system-ui, sans-serif   /* headings */
--font-sans    : "Plus Jakarta Sans", system-ui, sans-serif      /* body */
--font-mono    : "JetBrains Mono", ui-monospace, monospace       /* labels */
```

Sizes:
- Hero h1: `clamp(48px, 7vw, 84px)`, weight 800, line-height .92, letter-spacing -.035em
- Section heading: 22px, weight 700, letter-spacing -.02em
- Row title (h4): 18px, weight 700
- Body: 14-15px
- Meta: 12px
- Mono label: 10-11px, letter-spacing .12-.15em, uppercase

### Spacing scale

Most paddings/gaps use: `4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 44, 64` px.

### Border-radius

- `8px` (small chip)
- `10-14px` (rows, buttons)
- `18-20px` (stat cards, large containers)
- `999px` (pill buttons)
- `50%` (avatar/icon circles)

### Shadows

- Card resting: `0 1px 0 rgba(0,0,0,.02), 0 6px 18px rgba(124,45,18,.05)`
- Card hover: `0 1px 0 rgba(0,0,0,.02), 0 14px 32px rgba(124,45,18,.12)`
- Active stat: `0 8px 22px <color>40`
- Toast: `0 18px 40px <color>35, 0 4px 12px rgba(0,0,0,.15)`

### Animations

- Hover transition: 150ms ease
- Pulse on cook: `transform: scale(1.08)` for 900-1100ms
- Toast entry: `0.4s cubic-bezier(.34,1.56,.64,1)`
- Active button glow: 180ms transform only (KHÔNG transition `all` để tránh transition-stuck với `backdrop-filter`)

## Backend / Data shape

Mock đang dùng tại `shared.jsx`. Ở production, mỗi entry tương ứng 1 document trong collection `user_interactions`:

```typescript
interface Interaction {
  _id: ObjectId;
  userId: ObjectId;
  recipeId: number;          // ref to recipes collection
  action: 'like' | 'save' | 'cook';
  note?: string;             // user-typed or auto-generated
  createdAt: Date;
}
```

Indexes nên có:
- `{ userId: 1, createdAt: -1 }` — list timeline
- `{ userId: 1, recipeId: 1, action: 1 }` — toggle check / cook count
- `{ recipeId: 1, action: 1 }` — analytics

API endpoints gợi ý:
- `GET    /api/history`                          → tất cả của user, paginate by `createdAt`
- `POST   /api/history/like`     `{ recipeId }` → toggle (return new state)
- `POST   /api/history/save`     `{ recipeId }` → toggle
- `POST   /api/history/cook`     `{ recipeId, note? }` → append
- `DELETE /api/history/:uid` *(optional — hiện không dùng vì đã bỏ nút xoá)*

## Assets

- Fonts: Google Fonts (`Bricolage Grotesque`, `Plus Jakarta Sans`, `JetBrains Mono`) — load qua `<link>` ở `<head>`.
- Icons: tất cả là inline SVG nhỏ (16-24px viewBox 0 0 24 24), feather-icons-style. Có thể thay bằng `lucide-react` / `phosphor-icons` trong codebase.
- Recipe thumbnails: hiện là placeholder hình tròn dashed. Production: dùng `recipe.imageUrl` (đã có chỗ trong `RECIPE_DETAILS`).

## Files

Tất cả nằm trong `design_reference/`:

| File | Vai trò |
|---|---|
| `Fridge Mind AI.html` | Shell: load fonts + React + Babel, mount `<FridgeMindApp>` + `<TweaksPanel>` |
| `app.jsx` | `FridgeMindApp` (top-level), `StickyHeader`, `Hero`, `SearchBar`, `ModeToggle`, `Feed`, `AppFooter`. Quản lý view routing & gọi `useHistory()` |
| `shared.jsx` | Tone copy, recipe dataset, `useIngredients`, `rankByMatch`, `rankByTrending`, **`useHistory`** (hook chính cho lịch sử), `buildInitialHistory` (seed) |
| `recipe-card.jsx` | `RecipeCard` (feed item) — đã update để dùng `hist` props |
| `recipe-modal.jsx` | `RecipeModal` (chi tiết món) — đã update để dùng `hist` props |
| **`history-screen.jsx`** | `HistoryScreen` mới + `HistoryRow`, `StatCard`, `EmptyState`, helpers `timeAgo` `timeOfDay` `dateGroup` |
| `tweaks-panel.jsx` | Tweaks panel (không liên quan tính năng lịch sử, có thể bỏ qua) |

## Acceptance criteria

- [ ] Bấm "Lịch sử" trên header chuyển sang view Lịch sử; "Quay lại" về home
- [ ] 4 thẻ thống kê hiện đúng count + filter list khi bấm
- [ ] Search trong lịch sử (theo tên VN + EN) hoạt động
- [ ] Sort 3 chế độ hoạt động; group date chỉ bật khi sort theo thời gian
- [ ] Bấm "Nấu lại" trên row "đã nấu" ⇒ thêm entry "Hôm nay" + toast top-center xanh lá + nút pulse 1.1s
- [ ] Mở 1 món bất kỳ → trong modal, nút Thích/Lưu sáng lên nếu đang ở trạng thái đó
- [ ] Bấm nút sáng = bỏ trạng thái; lịch sử cập nhật ngay
- [ ] Nút "Đã nấu" trong modal/card luôn append (không toggle), kèm số đếm "Đã nấu·N"
- [ ] Trạng thái đồng bộ giữa: card feed, modal, history screen
- [ ] Empty state hiện khi filter không có kết quả
- [ ] Responsive: stat cards + toolbar + rows wrap đẹp dưới 600px

## Notes & gotchas

1. **Không dùng `transition: all`** trên các nút có `backdrop-filter` — gây stuck transition (CSSTransition không bao giờ hoàn thành). Đã chỉ transition `transform`.
2. **`useHistory` phải khởi tạo 1 lần** ở top-level, KHÔNG trong từng component. Nếu mỗi component gọi `useHistory()` riêng, mỗi component sẽ có state riêng = không đồng bộ.
3. Recipe ID = `number` (1-16 trong mock); production nên dùng UUID hoặc ObjectId.
4. **Localization**: hiện copy đang Vietnamese. Các string user-facing tập trung trong `shared.jsx` (`COPY` object). Tách `HistoryScreen` strings ra cùng pattern khi i18n.
5. Demo dùng `now = new Date('2026-05-27T19:30:00')` để timestamp seed ổn định. Production: `new Date()` everywhere.

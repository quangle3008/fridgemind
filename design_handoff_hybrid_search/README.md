# Handoff: Hybrid Search — thêm thanh Full-text bên cạnh Vector

## Overview

Hiện trang chủ **Fridge Mind AI** chỉ có **một** thanh search: người dùng nhập nguyên liệu (thịt bò, hành tây…) và backend chạy **vector search** (`$vectorSearch` trên `recipe_vector_index`) để gợi món theo độ tương đồng ngữ nghĩa của nguyên liệu.

Tính năng này thêm **thanh search thứ hai — full-text** ngay bên dưới thanh nguyên liệu, để người dùng gõ thêm **tên / kiểu món** (ví dụ `món việt`, `canh chua`, `nhanh gọn`). Khi bấm **Tìm món**, hệ thống **kết hợp cả hai tín hiệu**:

- **VECTOR** — nguyên liệu (giữ nguyên `$vectorSearch` hiện có)
- **FULL-TEXT** — từ khóa, chạy qua **MongoDB Atlas Search** (`$search`, full-text index Lucene) trên `title` / `cuisine` / `tags` / `ingredients.name`

…rồi **fuse** hai tập kết quả lại thành một bảng xếp hạng duy nhất. Một bên rỗng thì hành vi suy biến hợp lý (chỉ nguyên liệu → như hiện tại; chỉ từ khóa → full-text thuần).

Về mặt UI, hai thanh được gộp trong **một khối card duy nhất**, mỗi hàng có một **field-type badge** ghi rõ `VECTOR` / `FULL-TEXT` và một dấu `+` nối ở giữa — để khái niệm "tìm kiếm kết hợp" hiện rõ ngay trên giao diện. Toàn bộ copy tiếng Việt, 3 tông (formal / casual / playful) như các màn hình khác.

> **Đây là feature delta nhỏ, gọn.** Phần lớn trang chủ giữ nguyên (Hero, ModeToggle, Feed, RecipeCard, RecipeModal). Chỉ **2 vùng** thay đổi: (1) component `SearchBar` ở frontend, (2) pipeline `recommend()` + route `/api/recommend` ở backend. Phần còn lại của README mô tả chính xác hai vùng đó.

---

## About the Design Files

Các file trong `design_reference/` là **prototype HTML/JSX** (React chạy qua Babel-in-browser), **không phải production code**. Chúng render đúng DOM như React nên nhìn final, nhưng chưa nối với MongoDB / `recommender.ts` / shadcn — đó là việc cần làm.

**Hãy tái hiện thiết kế này trong codebase Next.js hiện có**, dùng đúng các pattern đã có:

- Next.js 15 App Router + TypeScript
- Tailwind CSS v4 + design tokens trong `src/app/globals.css` (`--brand`, `--foreground`, `--border`, `--cream`…)
- shadcn/ui primitives đã cài (button, input, badge…)
- `lucide-react` cho icon
- Font đã bind qua `next/font/google`: `--font-display` (Bricolage Grotesque), `--font-sans-pro` (Plus Jakarta Sans), `--font-mono` (JetBrains Mono)

**Không** ship HTML prototype trực tiếp. Tái dựng thành React component thật, sửa đúng các file đã tồn tại bên dưới.

---

## Fidelity

**High-fidelity.** Mọi màu, spacing, type-size, shadow, border, copy đều có chủ đích và cần tái hiện trung thực. Dùng CSS variables đã có trong `globals.css`, không hard-code.

Mở `design_reference/Fridge Mind AI.html` trong trình duyệt, bật **Tweaks** để xem 3 tông copy và đổi màu accent. Nếu README mâu thuẫn với file thiết kế, **file thiết kế thắng** — tin vào mắt bạn khi mở prototype.

---

## Files touched (delta)

```
src/
  components/
    fridgemind/
      SearchBar.tsx           ← REWRITE: 1 thanh → 2 thanh (vector + full-text) trong 1 card
      FieldTypeBadge.tsx      ← NEW (nhỏ): badge VECTOR / FULL-TEXT ở đầu mỗi hàng
      FridgeMindHome.tsx      ← EDIT: thêm state `query`, truyền xuống SearchBar + handleSearch + Feed
      Feed.tsx                ← EDIT NHẸ: badge kết quả mô tả cả "N nguyên liệu + từ khóa", empty-state khi 0 món
  hooks/
    useTextQuery.ts           ← NEW (optional): hook nhỏ giữ state full-text (hoặc useState thẳng trong Home)
  lib/
    copy.ts                   ← EDIT: thêm key ingFieldLabel / ftFieldLabel / ftPlaceholder / combineHint
    recommender.ts            ← EDIT: nhận `query`, thêm tín hiệu text + fuse vector⨯text
  app/
    api/recommend/route.ts    ← EDIT: nhận & validate `query` trong body
  types/
    index.ts                  ← EDIT: thêm `text` vào RecommendScores + ScoringWeights (xem §Backend)
```

Cộng thêm: tạo **MongoDB Atlas Search index** `recipe_text_index` (xem §Backend §B).

---

## Frontend — `SearchBar.tsx` (REWRITE)

Đây là phần thiết kế chính. Crib từ `design_reference/app.jsx`, tìm hàm `SearchBar` và `FieldTypeBadge`.

### Cấu trúc tổng thể

Container giữ nguyên: `max-w-[880px] mx-auto px-8`.

Thay vì một pill `border-radius: 999px`, giờ là **một card chữ nhật bo góc** chứa **hai hàng field** xếp dọc, ngăn bởi một divider có glyph `+`:

```
┌──────────────────────────────────────────────────────────┐
│ [⠿] VECTOR        cà chua, trứng, hành lá…      [ + Thêm ] │   ← hàng 1
│     Đang có trong tủ                                       │
│ ─────────────⊕──────────────────────────────────────────  │   ← divider + glyph
│ [T] FULL-TEXT     món việt, canh chua…    [🔍 Tìm món]     │   ← hàng 2
│     Tên / kiểu món                                         │
└──────────────────────────────────────────────────────────┘
            Vector ＋ Full-text · Gộp nguyên liệu + từ khóa
```

**Card shell:**
- `background: #fff` (`--card`)
- `border: 2px solid var(--foreground)`
- `border-radius: 28px` (KHÔNG còn 999px — card vuông hơn để chứa 2 hàng)
- `box-shadow: 0 1px 0 rgba(0,0,0,.02), 0 16px 40px rgba(124,45,18,.10)` (giữ nguyên shadow cũ)
- `overflow: hidden`

**Mỗi hàng field:** `display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 18px`.

### `FieldTypeBadge.tsx` (NEW)

Badge đứng đầu mỗi hàng, `flex-shrink: 0`, `min-width: 132px`, `padding-right: 14px`, `border-right: 1.5px solid var(--border-soft)` (vạch ngăn dọc giữa badge và input).

Gồm **icon box 34×34** (`border-radius: 10px`) + **stack 2 dòng chữ**:

| | Hàng VECTOR (`kind="vector"`) | Hàng FULL-TEXT (`kind="text"`) |
|---|---|---|
| Icon box bg | `var(--foreground)` (#1C1917, đậm) | `{accent}1A` (accent 10% alpha) |
| Icon color | `var(--page)` (#FFFBF5) | `{accent}` (mặc định `--brand`) |
| Icon (lucide gợi ý) | scatter-points (vector) — prototype vẽ 5 chấm nối nét mảnh. Lucide gần nhất: `Sparkles` hoặc giữ custom SVG | `Type` (chữ T có serif) |
| Kicker (dòng 1) | `VECTOR` | `FULL-TEXT` |
| Label (dòng 2) | `copy.ingFieldLabel` | `copy.ftFieldLabel` |

- Kicker: JetBrains Mono `9px`, weight 600, `letter-spacing: 0.14em`, uppercase. Màu = `--foreground` (vector) / `accent` (full-text).
- Label: Plus Jakarta Sans `13px`, weight 600, màu `--muted-foreground`.
- Icon SVG trong prototype là custom (xem `FieldTypeBadge` trong `app.jsx`); có thể port nguyên hoặc thay bằng lucide.

### Hàng 1 — VECTOR (nguyên liệu) — giữ logic cũ

- `<FieldTypeBadge kind="vector" label={copy.ingFieldLabel} accent={accent} />`
- `<input>` nối với hook `useIngredients` y như hiện tại: `value={ing.text}`, `onChange`, `onKeyDown={ing.onKey}`, `placeholder={copy.placeholder}`. Style: `flex: 1; min-width: 0; font 17px/… Plus Jakarta; weight 500; transparent; border:none; outline:none; padding: 6px 2px`.
- **Nút `Thêm`** (secondary, giữ nguyên style cũ): `bg-cream border border-border rounded-full px-[15px] py-[9px] font-bold text-[14px]` + lucide `Plus` (15px). `onClick={() => ing.add(ing.text)}`.
- **Chip strip** (nguyên liệu đã thêm) và **quick-add row** giữ NGUYÊN như bản hiện tại, render **bên dưới card** (sau combine-hint). Không đổi.

### Divider + glyph `+`

Giữa hai hàng: một đường `height: 1px; background: var(--border-soft); margin: 0 18px`. Trên đó, **canh theo cột badge** (≈ `left: 122px`), một vòng tròn 22×22 `bg-white border-[1.5px] border-border-soft rounded-full` chứa ký tự `+` (Mono 13px, weight 700, màu `--muted-foreground`). Đây là tín hiệu thị giác "cộng hai nguồn".

### Hàng 2 — FULL-TEXT (từ khóa) — MỚI

- `<FieldTypeBadge kind="text" label={copy.ftFieldLabel} accent={accent} />`
- `<input>` nối với state full-text mới (xem §State): `value={query}`, `onChange={e => setQuery(e.target.value)}`, `placeholder={copy.ftPlaceholder}`. Cùng style với input hàng 1.
  - `onKeyDown`: nhấn **Enter** → gọi `onSearch()` (tìm luôn). Full-text **không** tách thành chip — nó là một câu truy vấn tự do.
- **Nút clear** (chỉ hiện khi `query` có chữ): nút trong suốt, lucide `X` 16px, màu `--muted-foreground`, `onClick={() => setQuery('')}`.
- **Nút `Tìm món`** (primary — chuyển từ hàng 1 cũ xuống đây vì đây là hành động "chạy tìm kiếm kết hợp"):
  - `bg-brand text-white rounded-full px-[22px] py-[11px] font-display font-bold text-[15px]`
  - Icon: lucide **`Search`** (16px, strokeWidth 2.5) — đặt **trước** chữ (prototype đổi icon từ mũi tên → kính lúp để hợp ngữ nghĩa "tìm").
  - `box-shadow: 0 4px 12px {accent}66`
  - `onClick={onSearch}`

### Combine hint (dưới card)

Căn giữa, `margin-top: 12px`, JetBrains Mono `10.5px`, `letter-spacing: 0.08em`, màu `--muted-foreground`:

> **Vector** ＋ **Full-text** · `{copy.combineHint}`

(`Vector` in đậm màu `--foreground`; `＋` và `Full-text` in đậm màu accent.)

### Props mới của SearchBar

```ts
interface SearchBarProps {
  ing: UseIngredientsReturn;       // như cũ — vector
  query: string;                   // NEW — full-text value
  onQueryChange: (v: string) => void; // NEW
  copy: CopyStrings;
  accent?: string;                 // optional, default var(--brand)
  onSearch: () => void;
}
```

---

## State & wiring — `FridgeMindHome.tsx` (EDIT)

Thêm state full-text cạnh `useIngredients`:

```ts
const ing = useIngredients();
const [query, setQuery] = useState('');   // NEW — full-text
```

Sửa `handleSearch` để gửi cả `query`:

```ts
const handleSearch = useCallback(() => {
  const pendingText = ing.text.trim();
  if (pendingText) ing.add(pendingText);

  const allIngredients = pendingText
    ? [...ing.items, pendingText.toLowerCase()]
    : ing.items;

  const q = query.trim();

  // Cho phép tìm khi CÓ ÍT NHẤT một trong hai nguồn
  if (allIngredients.length === 0 && !q) return;

  runSearch(allIngredients, q, preset);   // ← thêm tham số q
}, [ing, query, preset, runSearch]);
```

Sửa `runSearch` để đẩy `query` vào body request:

```ts
const runSearch = useCallback(
  (ingredientList: string[], q: string, activePreset: ScoringPreset) => {
    setError(null);
    setHasSearched(true);
    setMode('results');
    startTransition(async () => {
      try {
        const res = await fetch('/api/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ingredients: ingredientList,
            query: q || undefined,        // ← NEW
            userId: user?.id,
            preset: activePreset,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Failed');
        setResults(data.results ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Đã có lỗi. Vui lòng thử lại.');
        setResults([]);
      }
    });
  },
  [user?.id],
);
```

Cũng nhớ truyền `query` xuống `<Feed>` (cho badge & empty-state) và `query`/`onQueryChange` xuống `<SearchBar>`:

```tsx
<SearchBar ing={ing} query={query} onQueryChange={setQuery} copy={copy} onSearch={handleSearch} />
…
<Feed mode={mode} feed={feed} ingredients={ing.items} query={query} … />
```

`handlePresetChange` cũng cần thêm `query` khi re-run: `runSearch(ing.items, query, next)`.

> **Tùy chọn:** đóng gói full-text state thành `useTextQuery()` cho gọn, nhưng `useState('')` thẳng trong Home là đủ — nó không có logic chip/keyboard như `useIngredients`.

---

## Feed.tsx (EDIT NHẸ)

Hiện badge kết quả ghi `Khớp với {N} nguyên liệu`. Đổi để mô tả cả hai nguồn:

```ts
const parts: string[] = [];
if (ingredients.length) parts.push(`${ingredients.length} nguyên liệu`);
if (query.trim()) parts.push(`từ khóa "${query.trim()}"`);
const matchDesc = parts.length ? parts.join(' + ') : 'tất cả món';
// badge: `🍽 Khớp với ${matchDesc}`
```

Thêm **empty-state** khi `feed.length === 0` ở mode results (full-text không khớp món nào):

- Card `text-center; padding: 48px 24px; border: 1.5px dashed var(--border); border-radius: 24px; background: #fff`
- Tiêu đề (Bricolage 800 22px): `Không có món nào khớp "{query}"`
- Phụ (Plus Jakarta 14px, muted): `Thử từ khóa khác (vd "món việt", "canh", "xào") hoặc bỏ bớt nguyên liệu.`

Và **ẩn** dòng "Đã hiện hết N món" khi `feed.length === 0`.

Reset phân trang: fingerprint giờ gồm cả query → `${mode}|${ingredients.join(',')}|${query.trim()}`.

---

## Copy — `lib/copy.ts` (EDIT)

Thêm 4 key vào mỗi tông (formal / casual / playful). Bảng giá trị (lấy từ `design_reference/shared.jsx`, object `COPY`):

| Key | formal | casual (default) | playful |
|---|---|---|---|
| `ingFieldLabel` | `Nguyên liệu sẵn có` | `Đang có trong tủ` | `Quăng vô nồi` |
| `ftFieldLabel` | `Tên hoặc kiểu món` | `Tên / kiểu món` | `Thèm kiểu gì` |
| `ftPlaceholder` | `món Việt, canh chua, ăn chay…` | `món việt, canh chua, nhanh gọn…` | `món việt, cay cay, nhanh gọn…` |
| `combineHint` | `Tìm kết hợp nguyên liệu + từ khóa` | `Gộp nguyên liệu + từ khóa để tìm` | `Trộn nguyên liệu + từ khóa cho chuẩn` |

Cập nhật type `CopyStrings` thêm 4 field này.

---

## Backend — kết hợp Vector + Full-text trong `recommend()`

Đây là phần "kết hợp full text search cho MongoDB" mà bạn yêu cầu. Có **hai cách**; khuyến nghị **§B (Atlas Search thật)**, kèm **§A làm fallback không cần hạ tầng**.

### Hợp đồng API (`/api/recommend/route.ts`)

Nhận thêm `query` trong body, validate mềm (string, optional):

```ts
const { userId, ingredients, query, preset } = body as {
  userId?: string; ingredients?: string[]; query?: string; preset?: ScoringPreset;
};

const ings = Array.isArray(ingredients) ? ingredients : [];
const q = typeof query === 'string' ? query.trim() : '';

// Cho phép tìm nếu có ít nhất một nguồn
if (ings.length === 0 && !q) {
  return NextResponse.json(
    { error: 'cần ít nhất ingredients hoặc query' }, { status: 400 },
  );
}
// … truyền { ingredients: ings, query: q, userId, preset, limit } vào recommend()
```

`RecommendOptions` thêm `query?: string`.

### §B (KHUYẾN NGHỊ) — MongoDB Atlas Search `$search` + fuse với vector

**1. Tạo full-text search index** trên collection `recipes` (Atlas UI → Search → Create Index), tên `recipe_text_index`:

```json
{
  "mappings": {
    "dynamic": false,
    "fields": {
      "title":   { "type": "string", "analyzer": "lucene.standard" },
      "cuisine": { "type": "string", "analyzer": "lucene.standard" },
      "tags":    { "type": "string", "analyzer": "lucene.standard" },
      "ingredients": {
        "type": "document",
        "fields": { "name": { "type": "string", "analyzer": "lucene.standard" } }
      }
    }
  }
}
```

> Tiếng Việt: `lucene.standard` xử lý ổn cho không dấu / có dấu cơ bản. Nếu cần tốt hơn, cân nhắc custom analyzer (icu folding) — nhưng để v1 dùng standard.

**2. Retrieval hai nhánh song song, rồi fuse (Reciprocal Rank Fusion).**

Giữ nguyên nhánh vector hiện có. Thêm nhánh `$search` khi `query` không rỗng:

```ts
// nhánh full-text — chạy song song với $vectorSearch
const textHits = q
  ? await db.collection<Recipe>('recipes').aggregate([
      {
        $search: {
          index: 'recipe_text_index',
          compound: {
            should: [
              { text: { query: q, path: 'title',            score: { boost: { value: 3 } } } },
              { text: { query: q, path: 'cuisine',          score: { boost: { value: 2 } } } },
              { text: { query: q, path: 'tags',             score: { boost: { value: 2 } } } },
              { text: { query: q, path: 'ingredients.name', score: { boost: { value: 1 } } } },
            ],
            minimumShouldMatch: 1,
          },
        },
      },
      { $limit: 30 },
      { $addFields: { textScore: { $meta: 'searchScore' } } },
      { $project: { embedding: 0 } },
    ]).toArray()
  : [];
```

**3. Fuse hai danh sách candidate** bằng RRF (`score = Σ 1/(k + rank)`, k≈60). Hợp nhất theo `_id`, giữ cờ nguồn để tính sub-score:

```ts
function rrf(lists: Recipe[][], k = 60) {
  const acc = new Map<string, { recipe: Recipe; score: number }>();
  for (const list of lists) {
    list.forEach((doc, i) => {
      const id = doc._id.toString();
      const prev = acc.get(id);
      const add = 1 / (k + i + 1);
      if (prev) prev.score += add;
      else acc.set(id, { recipe: doc, score: add });
    });
  }
  return [...acc.values()].sort((a, b) => b.score - a.score);
}
// candidates = rrf([vectorHits, textHits]).slice(0, 30).map(x => x.recipe)
```

> MongoDB 8.1+ có sẵn `$rankFusion` (native) — nếu cluster đủ version, dùng thẳng thay cho hàm `rrf` thủ công. Tham khảo docs Atlas "hybrid search".

**4. Rerank giữ nguyên 5 sub-score cũ, THÊM `textScore` (chuẩn hoá 0–1).**

`vectorScore` từ `$meta.vectorSearchScore` (nhánh vector); `textScore` từ `$meta.searchScore` đã min-max normalize về [0,1] trong tập candidate. Recipe chỉ xuất hiện ở một nhánh thì điểm nhánh kia = 0.

Cập nhật weights (file `types/index.ts` → `ScoringWeights` thêm `text`; `RecommendScores` thêm `text`). Gợi ý preset (tổng ≈ 1):

| Preset | vector | text | ingredientMatch | collaborative | popularity | metadata |
|---|---|---|---|---|---|---|
| familiar | 0.25 | 0.15 | 0.20 | 0.15 | 0.10 | 0.15 |
| balanced | 0.40 | 0.20 | 0.20 | 0.08 | 0.02 | 0.10 |
| adventurous | 0.45 | 0.18 | 0.27 | 0.03 | 0.02 | 0.05 |

```ts
const finalScore =
  w.vector          * vectorScore +
  w.text            * textScore +          // ← NEW
  w.ingredientMatch * ingredientMatch +
  w.collaborative   * cfBoost +
  w.popularity      * popularityScore +
  w.metadata        * metadataScore;
```

**Suy biến (quan trọng — phải đúng):**
- `query` rỗng → bỏ nhánh `$search`, `textScore = 0` mọi món, **kết quả y hệt hiện tại** (regression-safe). Có thể tạm re-normalize bỏ trọng số `text` để không pha loãng.
- `ingredients` rỗng + có `query` → bỏ nhánh vector; candidate = `textHits`; `ingredientMatch`/`vector` = 0 → xếp hạng theo full-text (+ CF/metadata nếu đăng nhập).
- Lỗi `$search` (index chưa tạo…) → catch, fallback về vector-only, không crash request (giống cách CF đang catch).

### §A (FALLBACK, không cần Atlas index) — match từ khóa tại rerank

Nếu chưa kịp tạo Atlas Search index, tái dùng logic của prototype: build một "text blob" cho mỗi candidate và đếm tỉ lệ term khớp. Đây đúng là `rankByCombined` trong `design_reference/shared.jsx` — đọc để lấy công thức:

```ts
// blob = [title, cuisine[], tags[], ingredients.name[]].join(' ').toLowerCase()
const terms = q.toLowerCase().split(/[\s,]+/).filter(Boolean);
const textScore = terms.length
  ? terms.filter(t => blob.includes(t)).length / terms.length
  : 0;
// khi có query: lọc bỏ candidate có textScore === 0 (như text index trả 0 hit)
```

Nhược điểm: chỉ match trong 30 candidate **đã** lấy từ vector → bỏ sót món hợp từ khóa nhưng không gần vector. Vì vậy §A chỉ là tạm; §B mới đúng tinh thần "full-text search MongoDB".

---

## Interactions & Behavior (tóm tắt thay đổi)

| Hành động | Kết quả |
|---|---|
| Gõ nguyên liệu + Enter / `Thêm` | Thêm chip (như cũ). |
| Gõ ở thanh **full-text** + Enter | Chạy `onSearch()` ngay (không tạo chip). |
| Bấm nút **X** ở thanh full-text | Xoá nội dung từ khóa. |
| Bấm **Tìm món** | Commit input nguyên liệu đang gõ → gọi `/api/recommend` với `{ ingredients, query }` → mode `results`. |
| Có cả nguyên liệu + từ khóa | Backend fuse vector⨯full-text (RRF) rồi rerank. Badge: `Khớp với N nguyên liệu + từ khóa "…"`. |
| Chỉ từ khóa, 0 nguyên liệu | Full-text thuần — vẫn ra kết quả. |
| Từ khóa không khớp món nào | Hiện empty-state "Không có món nào khớp…". |
| Đổi preset sau khi đã tìm | Re-run với cùng `ingredients` + `query`. |

---

## Design Tokens (tái dùng — không thêm token mới)

Tất cả đã có trong `globals.css`. Dùng CSS vars:

| Token | Value | Dùng ở |
|---|---|---|
| `--page` | `#FFFBF5` | nền trang, màu chữ trên nút đậm |
| `--card` | `#FFFFFF` | nền card search |
| `--foreground` | `#1C1917` | chữ, border 2px của card, icon box VECTOR |
| `--muted-foreground` | `#A8A29E` | label, kicker, hint |
| `--brand` (accent default) | `#EA580C` | icon box FULL-TEXT, nút Tìm món, glyph `＋`, kicker full-text |
| `--secondary` | `#FEF3C7` | (như cũ) |
| `--border` | `#E7E0D8` | viền nút Thêm, vòng tròn glyph |
| `--border-soft` | `#F0EAE0` | divider giữa 2 hàng, vạch ngăn badge |
| `--cream` | `#FFF7E8` | nền nút `Thêm` |

**Type:** Bricolage Grotesque (`--font-display`) cho nút Tìm món; Plus Jakarta (`--font-sans-pro`) cho input + label; JetBrains Mono (`--font-mono`) cho kicker `VECTOR`/`FULL-TEXT` + combine-hint.

**Border-radius mới đáng chú ý:** card search đổi từ `999px` → **`28px`** (vuông hơn để chứa 2 hàng). Icon box badge: `10px`. Mọi nút/chip vẫn `999px`.

---

## Files

`design_reference/`:

| File | Là gì |
|---|---|
| `Fridge Mind AI.html` | Prototype chạy được. Mở trong trình duyệt → thấy 2 thanh search. Gõ từ khóa ở thanh dưới (vd `món việt`) + bấm Tìm món để xem kết hợp. |
| `app.jsx` | Chứa **`FieldTypeBadge`** và **`SearchBar`** mới (2 hàng) — phần frontend cốt lõi cần port. Cũng có `Feed` (badge `matchDesc` + empty-state) và `FridgeMindApp` (state `ftText` truyền xuống). Style là inline `style={{}}` — convert sang Tailwind/CSS vars. |
| `shared.jsx` | **`rankByCombined(items, query)`** và **`recipeText(r)`** — chính là logic fuse phía prototype, dùng để hiểu công thức §A và cách suy biến. `COPY` chứa 4 key mới. |
| `recipe-card.jsx`, `recipe-modal.jsx`, `history-screen.jsx`, `auth-modal.jsx` | Không đổi cho feature này — kèm theo để prototype chạy đủ. |
| `tweaks-panel.jsx` | **Prototype-only**, đừng port. Chỉ để designer đổi tông/accent lúc review. |

---

## Notes cho người implement

- **Regression-safe là ưu tiên số 1.** Khi `query` rỗng, đường đi phải y hệt hiện tại (chỉ vector). Test trước: gửi request không có `query` → kết quả không đổi so với production.
- **`white-space: nowrap`** trên mọi label/kicker/nút — tiếng Việt có dấu wrap rất hung trong container hẹp (badge 132px, kicker mono). Prototype đã dính bug này.
- **Thanh full-text KHÔNG tạo chip.** Nó là câu truy vấn tự do, một ô input đơn giản. Đừng tái dùng `useIngredients` cho nó.
- **Nút `Tìm món` chuyển xuống hàng full-text** và đổi icon sang kính lúp — có chủ đích (nó chạy tìm kiếm kết hợp, không chỉ riêng nguyên liệu).
- **Atlas Search index ≠ vector index.** Đây là hai index khác nhau trên cùng collection `recipes`. Tạo `recipe_text_index` (Lucene) riêng; `recipe_vector_index` giữ nguyên.
- Cân nhắc **debounce** nếu sau này muốn search-as-you-type; v1 chỉ chạy khi bấm Tìm món / Enter, không cần debounce.
- Nếu cluster ở MongoDB **8.1+**, ưu tiên `$rankFusion` native thay cho hàm `rrf` thủ công — sạch hơn và được tối ưu.

Nếu README mâu thuẫn file thiết kế, **mở `Fridge Mind AI.html` và tin vào mắt bạn.**

# Handoff: Màn hình Đăng nhập / Đăng ký (AuthModal)

## Tổng quan (Overview)

Bundle này thêm **luồng đăng nhập / đăng ký** cho Fridge Mind AI:

1. **Nút "Đăng nhập" trên sticky header** — bấm vào mở modal trung tâm màn hình.
2. **AuthModal** — hộp thoại 2 chế độ trong cùng 1 surface:
   - **Đăng nhập**: `username` + `mật khẩu` (+ "Hiện mật khẩu", "Quên mật khẩu?")
   - **Đăng ký**: `username` + `email` + `mật khẩu` + `nhập lại mật khẩu`
   - Link chuyển qua lại giữa 2 chế độ ở chân modal.
3. **Trạng thái logged-in trên header** — sau khi auth thành công, nút "Đăng nhập" được thay bằng:
   - Avatar tròn (chữ cái đầu của username, nền `accent`, viền đen 2px)
   - Username (truncate ở 120px)
   - Nút "Thoát"

State được persist trong `localStorage` (key `fm_user`) cho prototype; trong codebase thật nên dùng session/cookie thật (NextAuth / Iron Session / custom JWT).

## Về các file design (About the design files)

File `design_reference/auth-modal.jsx` là **design reference** — viết bằng React + Babel inline JSX để chạy nguyên trang trong trình duyệt. **Không copy nguyên xi vào production.**

Codebase đích là **Next.js 15 + TypeScript + Tailwind + shadcn/ui** (`src/components/ui/{button,input,label,dropdown-menu,…}.tsx` đã có sẵn). Hãy tái dựng modal trong stack đó:

- Dùng `<Dialog>` từ shadcn (cài thêm `npx shadcn@latest add dialog` nếu chưa có) — hoặc tái dựng overlay riêng nếu muốn giữ neo-brutalist shadow `10px 10px 0 #1C1917`.
- Dùng `<Input>`, `<Label>`, `<Button>` hiện có để giảm trùng lặp.
- Form validation: dùng `react-hook-form` + `zod` (đề xuất; không bắt buộc).
- Backend: tạo route `POST /api/auth/login` và `POST /api/auth/register` ghi vào collection `users` đã có (`src/app/api/users/route.ts`). Mật khẩu hash với `bcrypt`. Phát hành session cookie.

## Fidelity

**High-fidelity (hifi).** Toàn bộ giá trị màu/typography/spacing/animation đều cụ thể bên dưới và trong file `.jsx`. Tái dựng pixel-perfect.

---

## Các view (Screens / Views)

### 1. Header sticky — trạng thái logged-out (mặc định)

Đã có sẵn ở `src/components/layout/AppHeader.tsx`. Chỉ cần:
- Cho nút `Đăng nhập` (đang là `<button>` static) `onClick={() => openAuth('login')}` để mở modal.
- Optional: bọc header bằng `<AuthProvider>` (xem mục **State Management**) để header đọc được `user` và đổi UI.

### 2. AuthModal — chế độ "Đăng nhập"

**Trigger**: Bấm nút "Đăng nhập" trên header.

**Layout (top → bottom)**

| Vùng | Nội dung | Style |
|---|---|---|
| Backdrop | Full viewport, nền `rgba(28,25,23,.55)` + `backdrop-filter: blur(6px)` | `position: fixed; inset: 0; z-index: 1000` |
| Card | `width: min(440px, 100%)`; nền `#FFFBF5`; `border: 2.5px solid #1C1917`; `border-radius: 24px`; `box-shadow: 10px 10px 0 #1C1917` | Center; overflow hidden |
| Top band | Nền `#FFF7E8` (cream cho login, `#FEF3C7` secondary cho register); `border-bottom: 2px solid #1C1917`; padding `22px 26px 18px` | Chứa BrandMark tile + heading + nút close |
| Brand tile | `56×56` `border-radius: 16px`, nền `#FFFFFF`, viền `2px solid #1C1917`, shadow `3px 3px 0 #1C1917`. Chứa `<BrandMark size={36} />` | Bên trái band |
| Heading | Eyebrow mono 10px `letter-spacing: .18em` uppercase "Chào mừng quay lại" / "Tạo tài khoản mới" + title Bricolage 800 24px `-.02em` "Đăng nhập" / "Đăng ký" | Bên cạnh tile |
| Close button | Tròn `34×34`, nền trắng, viền `1.5px solid #1C1917`, icon X 18px stroke 2.5 | `position: absolute; top: 12px; right: 12px` |
| Form body | Padding `22px 26px 24px` | |
| Field × N | Xem **Field component** bên dưới | `margin-bottom: 14px` |
| Inline row | Checkbox "Hiện mật khẩu" (trái) + link "Quên mật khẩu?" (phải, chỉ ở login, color `accent`, weight 600) | Font 12.5px, color `#78716C`, `margin-top: -4px; margin-bottom: 18px` |
| Submit | Button full-width 100% — xem **Submit button** | |
| Divider | "hoặc" mono 10px `.2em` uppercase, hai gạch ngang nhạt `#E7E0D8` | `margin: 18px 0 14px` |
| Switch link | "Chưa có tài khoản? **Đăng ký ngay**" (login) hoặc "Đã có tài khoản? **Đăng nhập**" (register). Phần in đậm: `color: accent`, weight 700, underline offset 3 | Center, font 14px |
| Terms (register only) | "Bằng việc đăng ký, bạn đồng ý với **Điều khoản** và **Chính sách** của Fridge Mind AI." | `font-size: 11.5px`, color `#78716C`, `margin-top: 14px`, center |

**Field component (re-usable)**

- Label: mono 10px, weight 600, `letter-spacing: .15em`, uppercase, color `#78716C` (đỏ `#B91C1C` khi error). Margin bottom 6px.
- Wrapper: `display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-radius: 14px; background: #fff; border: 2px solid #E7E0D8`.
- Focus state: border `#1C1917`, `box-shadow: 3px 3px 0 #1C1917`.
- Error state: border `#B91C1C`, helper text bên dưới: 12px, weight 500, color `#B91C1C`.
- Icon: 16px stroke 2 (Lucide hoặc inline SVG), color `#78716C`.
- Input: `border: none; outline: none; background: transparent; font-family: 'Plus Jakarta Sans'; font-size: 15px; font-weight: 500; color: #1C1917`.

**Submit button**

- `width: 100%`, padding `14px 22px`, `border-radius: 999px`.
- Nền `#1C1917`, text `#FFFBF5`, border `2px solid #1C1917`.
- Shadow: `4px 4px 0 <accent>` (default `#EA580C`).
- Hover: `transform: translate(-2px,-2px)`, shadow `6px 6px 0 <accent>`. Transition 120ms.
- Font: Bricolage 700 16px. Có icon mũi tên phải 16px stroke 2.5.
- Label: "Đăng nhập" hoặc "Tạo tài khoản".

### 3. AuthModal — chế độ "Đăng ký"

Cùng layout với login. Khác biệt:
- Top band đổi sang `#FEF3C7` (secondary).
- Thêm field **Email** (giữa username và password) — icon mail.
- Thêm field **Nhập lại mật khẩu** (sau password) — icon lock.
- Bỏ link "Quên mật khẩu?".
- Submit label = "Tạo tài khoản".
- Có khối terms ở chân.

### 4. Header sticky — trạng thái logged-in

Thay thế block nút "Đăng nhập" bằng cluster bên phải nav:

| Element | Style |
|---|---|
| Avatar | `width: 32; height: 32; border-radius: 999; background: <accent>; color: #fff; font-family: Bricolage; font-weight: 800; font-size: 14; border: 2px solid #1C1917; flex center` — chứa chữ cái đầu username uppercase |
| Username | Font Plus Jakarta 600 13px, color `#1C1917`, `max-width: 120px; overflow: hidden; text-overflow: ellipsis` |
| Nút "Thoát" | Pill viền `1.5px solid #E7E0D8`, padding `6px 12px`, nền trong suốt, font 12px weight 600 color `#78716C`. Title `Đăng xuất`. |

Cluster: `display: inline-flex; align-items: center; gap: 8px`.

---

## Interactions & Behavior

- **Mở modal**: click "Đăng nhập" trên header → `setAuthOpen(true)`, `setAuthMode('login')`.
- **Đóng modal**:
  - Click ra ngoài card (backdrop).
  - Bấm nút X.
  - Phím `Escape`.
  - Submit thành công → đóng + đổi state header.
- **Body lock**: khi modal mở, set `document.body.style.overflow = 'hidden'`, khôi phục khi đóng.
- **Chuyển mode**: link ở chân modal `setMode('register' | 'login')`, reset `errors`. Không reset các field text (cho phép giữ username khi switch).
- **Reset khi mở lại**: khi `open` chuyển từ false → true, reset `mode` về `initialMode` và `errors` về `{}`.
- **Validation** (chạy trên submit, kết quả gộp vào `errors` object):
  - `username`: required, ≥ 3 ký tự.
  - `password`: required, ≥ 6 ký tự.
  - Chỉ ở register:
    - `email`: required, match `^[^\s@]+@[^\s@]+\.[^\s@]+$`.
    - `confirm`: phải bằng `password`.
  - Nếu `errors` rỗng → gọi `onAuth({ mode, username, email, password })` rồi đóng modal.
- **Show password**: checkbox toggle `type` của cả 2 password field giữa `password` ↔ `text`. Accent của checkbox = màu `accent`.
- **Animations**:
  - Backdrop fade-in: `@keyframes fmAuthFadeIn` opacity 0→1, 200ms ease-out.
  - Card pop: `@keyframes fmAuthPop` `translateY(12px) scale(.97); opacity: 0` → identity, 250ms `cubic-bezier(.2,.9,.3,1.1)`.
  - Hover submit: transform/shadow shift 120ms.
- **Submit (production)**: thay `onAuth` bằng fetch tới `/api/auth/login` / `/api/auth/register`; xử lý lỗi backend (username đã tồn tại, sai mật khẩu) bằng cách set `errors.username` hoặc `errors.password` từ response.

## State Management

Prototype lưu user vào `localStorage` (key `fm_user`). Trong production:

1. Tạo `AuthContext` (giống pattern `HistoryContext` trong `src/contexts/HistoryContext.tsx`):
   ```ts
   type User = { id: string; username: string; email?: string };
   type AuthCtx = {
     user: User | null;
     login: (u: { username: string; password: string }) => Promise<void>;
     register: (u: { username: string; email: string; password: string }) => Promise<void>;
     logout: () => Promise<void>;
   };
   ```
2. Wrap app trong `<AuthProvider>` (ở `src/app/(dashboard)/layout.tsx` hoặc cao hơn).
3. `AppHeader` đọc `useAuth()`, render avatar/username/Thoát hoặc nút Đăng nhập tương ứng.
4. State chuyển đổi:
   - `null` → submit login/register → server set cookie → context fetch `/api/auth/me` → `user` set.
   - `user` → logout → server clear cookie → `user = null`.

## Backend (đề xuất)

Codebase đã có MongoDB (`src/lib/mongodb.ts`) và collection `users` (qua `scripts/seed-users-interactions.mjs`). Mở rộng:

- `POST /api/auth/register` — body `{ username, email, password }`. Kiểm tra unique username/email, hash bằng `bcrypt` (cost 10), insert vào `users`, set cookie `fm_session` (JWT hoặc opaque token).
- `POST /api/auth/login` — body `{ username, password }`. Lookup user, `bcrypt.compare`, set cookie.
- `POST /api/auth/logout` — clear cookie.
- `GET /api/auth/me` — đọc cookie, trả `{ user }` hoặc 401.

Cookie: `httpOnly; sameSite=lax; secure (prod)`. TTL 7-30 ngày.

Hợp nhất với `userId` đang dùng trong `useHistory` để mọi thao tác like/save/cook gắn với user thật thay vì id hardcoded.

## Design Tokens

Khớp với tokens hiện có trong `src/app/globals.css` (`--foreground`, `--brand`, `--page`, …). Giá trị tuyệt đối:

**Colors**

| Token | Value | Dùng cho |
|---|---|---|
| `page` | `#FFFBF5` | Card background, body |
| `card` | `#FFFFFF` | Inputs, brand tile |
| `ink` | `#1C1917` | Foreground, borders, shadows, primary button |
| `muted` | `#78716C` | Labels, helper text |
| `border` | `#E7E0D8` | Input border (resting) |
| `border-soft` | `#F0EAE0` | Divider |
| `accent` (primary) | `#EA580C` | Avatar bg, accent shadow on submit, switch link |
| `cream` | `#FFF7E8` | Top band — login mode |
| `secondary` | `#FEF3C7` | Top band — register mode |
| `secondary-fg` | `#78350F` | (chưa dùng trong auth) |
| `danger` | `#B91C1C` | Error border + helper text |

Accent có 5 lựa chọn ở tweaks: `#EA580C`, `#16A34A`, `#DB2777`, `#2563EB`, `#7C3AED`.

**Typography**

- Display: `"Bricolage Grotesque", system-ui, sans-serif`. Weights 400-800.
- Sans: `"Plus Jakarta Sans", system-ui, sans-serif`. Weights 400-800.
- Mono: `"JetBrains Mono", ui-monospace, monospace`. Weights 400-600.

Khung dùng:

| Vai trò | Font | Size | Weight | Letter-spacing |
|---|---|---|---|---|
| Title modal | Display | 24px | 800 | -0.02em |
| Eyebrow / labels | Mono | 10px | 600 | 0.15em – 0.18em, uppercase |
| Field input | Sans | 15px | 500 | — |
| Field error | Sans | 12px | 500 | — |
| Submit | Display | 16px | 700 | — |
| Switch / inline body | Sans | 13–14px | 500–700 | — |
| Terms | Sans | 11.5px | 400 | — |
| Header username | Sans | 13px | 600 | — |
| Avatar letter | Display | 14px | 800 | — |

**Spacing & radius**

- Modal card radius: `24px`. Brand tile radius: `16px`. Field radius: `14px`. Pills (submit, "Thoát"): `999px` (full).
- Modal padding: top band `22px 26px 18px`, form `22px 26px 24px`.
- Field padding: `12px 14px`. Gap field-icon: 10px. Gap field-stack: 14px.
- Header user cluster gap: 8px.

**Shadows**

- Card: `10px 10px 0 #1C1917`.
- Brand tile: `3px 3px 0 #1C1917`.
- Field focus: `3px 3px 0 #1C1917`.
- Submit resting: `4px 4px 0 <accent>`. Hover: `6px 6px 0 <accent>` + `translate(-2px,-2px)`.

**Animation**

- Backdrop fade-in: 200ms ease-out, opacity 0 → 1.
- Card pop: 250ms cubic-bezier(.2,.9,.3,1.1), `translateY(12px) scale(.97)` + opacity 0 → identity.
- Hover transitions: 120ms.

## Assets

Không có asset bên ngoài. Mọi icon đều inline SVG stroke-based (16-18px, stroke-width 2-2.5). Có thể thay bằng `lucide-react` (đã hợp với shadcn): `User`, `Lock`, `Mail`, `X`, `ArrowRight`.

`BrandMark` tái dùng từ `src/components/fridgemind/BrandMark.tsx` (đã có sẵn trong codebase).

## Files

Bundle này:
- `design_reference/auth-modal.jsx` — modal component (React inline JSX).
- `design_reference/app.snippet.jsx` — diff phần header + render `<AuthModal>` (tham khảo).
- `design_reference/Fridge Mind AI.html` — entrypoint chạy prototype trong browser.

Codebase đích — file cần đụng vào:
- `src/components/layout/AppHeader.tsx` — thêm `onLogin`, render cluster logged-in.
- `src/components/auth/AuthModal.tsx` *(mới)* — port từ `design_reference/auth-modal.jsx`, dùng shadcn `Dialog/Input/Label/Button`.
- `src/contexts/AuthContext.tsx` *(mới)* — context + provider, gọi API.
- `src/app/api/auth/{login,register,logout,me}/route.ts` *(mới)* — Next.js Route Handlers.
- `src/lib/auth.ts` *(mới)* — helper hash password, sign/verify session cookie.
- `src/app/layout.tsx` — wrap `<AuthProvider>`.

## Acceptance checklist

- [ ] Click "Đăng nhập" trên header mở modal ở chế độ login (`accent` shadow trên submit khớp tweak hiện tại).
- [ ] Click backdrop / X / phím Esc đóng modal; body scroll lock đúng.
- [ ] Form login validate: username < 3 hoặc password < 6 hiện lỗi inline (mono label đỏ + helper text đỏ).
- [ ] Link "Đăng ký ngay" chuyển modal sang register; top band đổi sang `#FEF3C7`; xuất hiện thêm field email + confirm.
- [ ] Form register validate: email regex sai → lỗi; confirm ≠ password → lỗi.
- [ ] Submit thành công đóng modal; header render avatar (chữ cái đầu, nền accent, viền đen) + username (truncate 120px) + nút Thoát.
- [ ] Click "Thoát" trở lại trạng thái logged-out.
- [ ] Reload trang giữ nguyên trạng thái đăng nhập (cookie/session — KHÔNG `localStorage` trong production).
- [ ] Checkbox "Hiện mật khẩu" toggle cả 2 password field ở register.
- [ ] Animation card pop 250ms khi mở; hover submit dịch -2px shadow tăng lên.

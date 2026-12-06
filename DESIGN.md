# DESIGN.md — Sảnh Giao Dịch Hoàng Gia (Dual-Surface Gaming Commerce)

> Hệ thống thiết kế độc bản cho **Shop Tiến Gaming** (`https://shoptiengaming.com` & Android APK WebView), xây dựng theo kiến trúc **Hai Bề Mặt Thích Ứng (Adaptive Dual-Surface)**: bề mặt giao dịch sáng chuẩn xác cho cửa hàng mua bán/thuê nick, cày thuê, nạp tiền và quản trị; kết hợp bề mặt tối đấu trường cho sân khấu Hero, Footer, Boss Game Hub, Vòng Quay May Mắn, Sự Kiện Phù Thủy và Mộng Thiên Cửu.

---

## 1. Tài Liệu & Nguồn Tham Chiếu Thiết Kế (GitHub Verified)

Hệ thống chuẩn mực giao diện kế thừa trực tiếp từ các repository/skill chuẩn mực cao:
1. **`anthropics/skills` (`frontend-design`)**: Thoát khỏi bố cục AI mặc định (gradient tím-xanh, eyebrow ALL-CAPS phía trên heading, thẻ SaaS đồng loạt); gắn chặt nhận diện với thị trường mua bán acc & nạp game Việt Nam.
2. **`nextlevelbuilder/ui-ux-pro-max-skill`**: Tương phản WCAG AA (`>= 4.5:1`), vùng chạm tối thiểu `44×44px` trên mobile, thanh điều hướng đáy `<= 5` mục, icon SVG nhất quán (`lucide-react`), không tràn ngang từ `360px`/`390px`.
3. **`Leonxlnx/taste-skill` (`design-taste-frontend`)**: Canh mép đối xứng tuyệt đối (bỏ hack lệch `lg:pr-24`), một hệ thống thẻ/bo góc thống nhất, ảnh sắc nét không chú thích thừa.
4. **`pbakaus/impeccable`**: Tách rõ chế độ **Persuade** (Hero/Showcase giàu cá tính) vs **Operate** (Catalog/Nạp tiền/Lịch sử/Admin gọn gàng, tốc độ quét cao); cấm eyebrow ALL-CAPS trên heading và cấm dải gradient trang trí.
5. **`emilkowalski/skills` (`emil-design-eng`) & `emilkowalski/sonner`**: Easing `cubic-bezier(0.23, 1, 0.32, 1)`, phản hồi `scale(0.96)`, cấm `transition: all`, modal mở từ `scale(0.96)`, và **Non-blocking Floating Toast** ở góc trên phải thay cho overlay khóa màn hình.
6. **`vercel-labs/agent-skills` (`web-design-guidelines`)**: Ngữ nghĩa HTML đầy đủ, `tabular-nums` trên toàn bộ giá tiền/đồng hồ/mã `#CODE`, kiểm soát tràn chữ tiếng Việt có dấu.
7. **`Dammyjay93/interface-design` & `jakubkrehel/make-interfaces-feel-better`**: Phân tầng độ sáng bề mặt thay cho viền dày, input lún nhẹ, bo góc đồng tâm (`outerRadius = innerRadius + padding`), `img-outline-light`/`dark`, `text-wrap: balance/pretty`.
8. **`cyxzdev/Uncodixfy`, `shadcn-ui/ui`, `radix-ui/primitives`, `magicuidesign/magicui`**: Giữ bề mặt giao dịch trung thực, sắc nét, không `backdrop-blur` trang trí tràn lan; tập trung hiệu ứng sân khấu đúng vùng trưng bày game.

---

## 2. Kiến Trúc Hai Bề Mặt Thích Ứng (Adaptive Dual-Surface)

### A. Bề mặt Sáng Thương Mại (`Alabaster Commerce`)
Áp dụng cho: `dashboard` (Kho Acc & Dịch Vụ), `caythue`, `naptien`, `lichsu`, `donate`, `security`, `vip_info`, `admin`, `login`, `register`, `forgot-password`.

| Token | CSS Variable | Tailwind Token | Hex / Value | Vai trò sử dụng |
|---|---|---|---|---|
| **Commerce Canvas** | `--commerce-canvas` | `commerce-canvas` | `#F6F7F9` | Nền chính khu vực Storefront, Cày thuê, Nạp tiền, Lịch sử, Admin |
| **Commerce Surface** | `--commerce-surface` | `commerce-surface` | `#FFFFFF` | Card tài khoản, form nạp, bảng dữ liệu, modal sáng |
| **Commerce Well** | `--commerce-well` | `commerce-well` | `#EEF1F5` | Ô giá bên trong thẻ, vùng lún phụ, chip lọc chưa chọn |
| **Commerce Border** | `--commerce-border` | `commerce-border` | `#E2E6ED` | Vách ngăn mảnh vượt *squint test* |
| **Commerce Ink** | `--commerce-ink` | `commerce-ink` | `#0D1117` | Tiêu đề, tên acc, nội dung chính |
| **Ink Secondary** | `--commerce-ink-secondary` | `commerce-ink-secondary` | `#4B5563` | Mô tả phụ, nhãn điều hướng, tóm tắt thông số |
| **Ink Muted** | `--commerce-ink-muted` | `commerce-ink-muted` | `#6B7280` | Meta phụ, timestamp, placeholder |

### B. Bề mặt Tối Đấu Trường (`Cinema Obsidian`)
Áp dụng cho: **Hero Stage Trang Chủ**, **Footer Finale**, `bossgame` (Nạp Game Mộng Thiên Huyễn), `vongquay`, `wizard`, `mongthiencuu`.

| Token | CSS Variable | Tailwind Token | Hex / Value | Vai trò sử dụng |
|---|---|---|---|---|
| **Cinema Canvas** | `--cinema-canvas` | `cinema-canvas` | `#0B0D11` | Nền gốc sân khấu Hero, Footer, Boss Hub, Vòng Quay, Showcase |
| **Cinema Surface** | `--cinema-surface` | `cinema-surface` | `#131720` | Card gói nạp, bảng điều khiển, modal tối |
| **Cinema Elevated** | `--cinema-elevated` | `cinema-elevated` | `#1B202C` | Trạng thái hover, pill nổi, dropdown tối |
| **Cinema Border** | `--cinema-border` | `cinema-border` | `rgba(255, 255, 255, 0.09)` | Viền sắc nét giữa các lớp tối |
| **Cinema Ink** | `--cinema-ink` | `cinema-ink` | `#F8FAFC` | Tiêu đề poster, tên sự kiện, con số nổi bật |
| **Cinema Secondary** | `--cinema-ink-secondary` | `cinema-ink-secondary` | `#CBD5E1` | Mô tả phụ trên Hero, Footer, Showcase |
| **Cinema Muted** | `--cinema-ink-muted` | `cinema-ink-muted` | `#94A3B8` | Meta, nhãn phụ, chú thích trên nền tối |

### C. Màu Nhấn Có Chủ Đích (~10% diện tích, WCAG AA)
- **Royal Cobalt (`royal` — `#0A58CA`, hover `#0847A6`, soft `#EFF6FF`)**: CTA xác nhận chính, link kích hoạt, tab đang chọn, giá `Thuê / giờ`.
- **Vermilion Ember (`ember` — `#C83717`, hover `#A62C12`, soft `#FEF2F0`)**: Giá `Mua đứt`, hành động thanh toán trực tiếp, badge giảm giá `-XX%`.
- **Burnished Amber (`amber` — `#D9820B`, dark `#F5A623`, ink `#8A4B00`, soft `#FEF6E6`)**: VIP, Thẻ may mắn, Nhẫn/Bảo vật huyền thoại, thanh tiến trình bảo hiểm.
- **Emerald Mint (`emerald` — `#0D8A5E`, dark `#10B981`, ink `#065F46`, soft `#EAF8F2`)**: Số dư ví, trạng thái `Thành công` / `Đang trực tuyến` / `Kho`.
- **Crimson Alert (`crimson` — `#C81B3A`, hover `#E11D48`)**: Cảnh báo, xóa, ngừng thuê, đăng xuất.

---

## 3. Adaptive Dual-Chapter Navbar, Button System & Inputs

### A. Adaptive Dual-Chapter Navbar
`renderNavbar()` tự động nhận diện `isCinemaView = ['bossgame', 'vongquay', 'wizard', 'mongthiencuu'].includes(currentView)`:
- **Alabaster Light Bar** (`!isCinemaView`): `bg-white/95 border-b border-[#E2E6ED] text-[#0D1117]`, đồng bộ nút ví (`#EAF8F2` / `#065F46`), lượt quay (`#FEF6E6` / `#8A4B00`), nút menu mobile (`#EEF1F5`), dropdown sáng.
- **Cinema Obsidian Bar** (`isCinemaView`): `bg-[#0B0D11]/95 border-b border-white/[0.09] text-[#F8FAFC]`, đồng bộ toàn bộ link điều hướng (`#CBD5E1` -> `#FFFFFF`), badge ví (`bg-[#10B981]/15 text-[#34D399]`), lượt quay (`bg-[#F5A623]/15 text-[#F5A623]`), nút menu mobile (`bg-[#1B202C] text-[#F8FAFC]`) và nút tài khoản/đăng nhập — loại bỏ hoàn toàn đường cắt trắng-đen chỏi mắt và lỗi chữ tối chìm trên nền tối.

### B. Button System (`src/index.css`)
Mọi nút dùng `Be Vietnam Pro` (`600`/`700`), vùng chạm tối thiểu `40px` (`44px` với CTA chính), transition tường minh (`150ms var(--ease-out)`) và `active:scale(0.96)`:

| Role | Class chính thức | Default -> Hover | Ink | Alias tương thích |
|---|---|---|---|---|
| **Primary CTA** | `.btn-royal-primary` | `#0A58CA` -> `#0847A6` | `#FFFFFF` | `.btn-ps-primary` |
| **Commerce CTA** | `.btn-ember-commerce` | `#C83717` -> `#A62C12` | `#FFFFFF` | `.btn-ps-commerce` |
| **Gold CTA** | `.btn-amber-gold` | `#F5A623` -> `#EE8E00` | `#0D1117` | `.btn-ps-gold` |
| **Success CTA** | `.btn-mint-success` | `#0D8A5E` -> `#059669` | `#FFFFFF` | `.btn-store-emerald` |
| **Secondary (Light)** | `.btn-surface-secondary` | `#FFFFFF` -> `#EEF1F5` | `#0D1117` | `.btn-ps-secondary-light` |
| **Secondary (Dark)** | `.btn-cinema-secondary` | `rgba(255,255,255,0.08)` -> `0.16` | `#F8FAFC` | `.btn-ps-secondary-dark` |
| **Danger CTA** | `.btn-crimson-danger` | `#C81B3A` -> `#E11D48` | `#FFFFFF` | `.btn-ps-danger` |

### C. Inputs & Concentric Craft
- **`.input-light`**: Nền `#FFFFFF`, viền `1px solid rgba(13, 17, 23, 0.14)`, focus `#0A58CA` kèm halo `0 0 0 3px rgba(10, 88, 202, 0.14)`.
- **`.input-dark`**: Nền `#0B0D11`, viền `1px solid rgba(255, 255, 255, 0.14)`, focus `#0A58CA` kèm halo `0 0 0 3px rgba(10, 88, 202, 0.22)`.
- **`.img-outline-light` / `.img-outline-dark`**: `1px solid rgba(0,0,0,0.08)` / `rgba(255,255,255,0.1)`, `outline-offset: -1px`.
- **Concentric Border Radius**: `outerRadius = innerRadius + padding` (vỏ card `rounded-2xl` / `16px` + `p-2.5` -> thumbnail `rounded-xl` / `12px`).

---

## 4. Typography (`Be Vietnam Pro` + `tabular-nums`)

- **Họ chữ duy nhất**: `'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', 'Roboto', sans-serif` (weights `400, 500, 600, 700`).
- **Cấm tuyệt đối**: `JetBrains Mono`, `Chakra Petch`, hoặc `font-mono` trên chữ tiếng Việt, giá tiền, badge hay tiêu đề (chỉ dùng `font-mono` cho ô nhập/hiển thị mã kỹ thuật không dấu như OTP, serial, TK/MK sao chép).
- **Bắt buộc `tabular-nums`**: Toàn bộ giá tiền (`đ`, `Xu`), số dư ví, bộ đếm ngược, mã `#CODE`, số lượng tồn kho và cột bảng.
- `text-wrap: balance` cho `h1`/`h2`; `text-wrap: pretty` cho đoạn mô tả.

---

## 5. Public Visibility Guard & Danh Sách Cấm

- **`heroSlides` & Navigation**: Tuyệt đối không hardcode sự kiện đang ẩn (`Vòng Quay`, `Phù Thủy`, `Mộng Thiên Cửu`). Dựng động theo `hasActiveWheelRewards && isWheelEventPublicOpen`, `isWizardEventOpen`, `isMtcGameOpen` (`mtcGameConfig?.status === 'public'`). Admin vẫn thấy kèm nhãn `Ẩn` / `Admin` trong Navbar & Mobile Drawer.
- **Danh sách CẤM TUYỆT ĐỐI**:
  1. Không `transition-all` / `transition: all`.
  2. Không `animate-pulse` / `animate-ping` trang trí trên badge/thẻ tĩnh.
  3. Không `lg:pr-24` hack lệch mép (dùng padding đối xứng `px-4 sm:px-6 lg:px-8` kết hợp `FloatingContact` thu gọn).
  4. Không dải gạch ngang gradient lặp đầu thẻ (`h-[2px] bg-gradient-to-r ...`) hay pill eyebrow ALL-CAPS giãn chữ trên heading.
  5. Không `backdrop-blur-sm` trang trí trên thẻ hoặc overlay không cần thiết; không `window.confirm(...)` trong UI game.
  6. Không emoji rác trong badge UI (dùng icon `lucide-react` hoặc chữ sạch).
  7. Không `JetBrains Mono` / `Chakra Petch`.

---

## 6. Ràng Buộc Kỹ Thuật Bất Biến

- Bảo toàn 100% logic nghiệp vụ, routes, state, tên trường `name="..."`, Cloudflare Turnstile, Supabase/R2 Free Tier (tối đa 2 kênh Realtime, lọc `users` theo `id=eq.<id>`, ping `last_active` 5 phút, không lưu base64 `data:image/` vào DB).
- Giữ nguyên 100% keyframes & class animation của Vòng Quay May Mắn, Xưởng Rèn Long Tộc, NPC 3D và 3D Card Flip ở phần cuối `src/index.css`.
- Chỉ sửa trong `shop-acc/`; triển khai qua nhánh `main` Cloudflare Pages, tuyệt đối không chạy `npm run deploy` lên `gh-pages`.

# 🍜 Ăn Xin Online (`anxin.online`)

Website tĩnh thuần HTML/CSS/JS theo phong cách *"Buy Me a Phở"*:
- **Lưu sẵn cấu hình MoMo từ file `.env`** (không cần sửa code JS; hỗ trợ cả `.env` local lẫn Environment Variables trên Cloudflare Pages / Vercel / Netlify).
- **Số tiền chuyển khoản tính tự động 100% theo lựa chọn món ăn** (chọn món + chọn loại/size + số lượng, hoặc ghép nhiều món vào mâm combo) rồi sinh mã **QR MoMo có sẵn số tiền & lời nhắn**.

---

## ⚙️ 1. Cấu hình tài khoản MoMo qua file `.env`

Mở file `.env` ở thư mục gốc (hoặc sao chép từ `.env.example`) và điền thông tin ví MoMo của bạn:

```env
MOMO_PHONE=09xxxxxxxx
MOMO_ACCOUNT_NAME=TEN CUA BAN
MOMO_ME_LINK=
MOMO_VIETQR_BASE=
MOMO_DEFAULT_MODE=auto
MOMO_MESSAGE_PREFIX=AnXin
MOMO_STRIP_DIACRITICS=false
SITE_OWNER_NAME=NGUYEN VAN A
SITE_CONTACT_EMAIL=your-email@example.com
SITE_TAGLINE=Trang ủng hộ cá nhân vui vẻ · Không bán hàng, không từ thiện
```

- **Chỉ điền `MOMO_PHONE` + `MOMO_ACCOUNT_NAME`**: website tự tạo **QR MoMo cá nhân (`2|99|...|transfer_myqr`)** — quét bằng app MoMo sẽ điền sẵn đúng số tiền & lời nhắn.
- **Điền thêm `MOMO_VIETQR_BASE` (khuyên dùng)**: mở công cụ local `/setup.html` → thả ảnh chụp màn hình **Mã QR Nhận tiền** từ app MoMo để lấy chuỗi `000201...` dán vào `.env`. Khi đó website tự động chèn động số tiền (`Tag 54`) + lời nhắn (`Tag 62.08`) + tính lại `CRC16` (`Tag 63`) mà vẫn giữ nguyên thông tin định tuyến MoMo (`MOMOW2W`, `Tag 80`) → **quét được bằng cả MoMo lẫn mọi app Ngân hàng**!

---

## 💻 2. Chạy thử trên máy & Build tĩnh (0 cài đặt npm!)

Dự án không cần cài `node_modules` — chỉ cần có Node.js sẵn trên máy:

```bash
# Chạy server local (tự động đọc lại `.env` mỗi lần F5 trình duyệt!)
npm run dev

# Hoặc build file `env-config.js` từ `.env` để upload tĩnh bất kỳ đâu
npm run build
```

Mở trình duyệt tại `http://127.0.0.1:4173`.
*(Ghi chú: File `.env` đã được server dev chặn truy cập trực tiếp qua HTTP và được liệt kê trong `.gitignore`.)*

---

## 🍜 3. Chỉnh danh sách món ăn & các option giá

Mở `config.js` và sửa mảng `foods`. Mỗi món có thể có nhiều `options` (ví dụ: *Tô tái chín 60k*, *Tô đặc biệt 75k*):
- Click trực tiếp vào món → mở ngay popup QR MoMo, cho chọn loại/size + số phần → **số tiền tự động khóa đúng theo món đã chọn**.
- Click **`+ Ghép mâm`** → cộng dồn nhiều món ăn khác nhau thành 1 mã QR duy nhất với tổng tiền & lời nhắn liệt kê đầy đủ các món.

---

## 🚀 4. Deploy lên domain `anxin.online`

### VPS với Docker + NPMplus (khuyên dùng khi tự host)
1. Kéo dự án về VPS (ví dụ `/opt/anxin-online`). Nếu muốn tùy chỉnh biến môi trường, tạo file `.env` (theo `.env.example`) rồi chạy:
   ```bash
   # Nếu VPS có Node.js:
   npm run build
   # Hoặc dùng Docker (không cần cài Node.js):
   docker run --rm -v "$PWD:/app" -w /app node:22-alpine npm run build
   ```
2. Khởi chạy container Nginx siêu nhẹ (chỉ mount đúng các file public, không lộ `.env` hay `setup.html`):
   ```bash
   docker compose up -d
   ```
3. Trên giao diện quản trị **NPMplus → Proxy Hosts → Add Proxy Host**:
   - **Domain Names:** `anxin.online`
   - **Scheme:** `http` · **Forward Hostname / IP:** `127.0.0.1` · **Forward Port:** `18088` *(khi NPMplus dùng `network_mode: host`; có thể đổi cổng qua `ANXIN_PORT`)*
   - **SSL:** Request a new SSL Certificate (Let's Encrypt) → bật **Force SSL**, **HTTP/2 Support**, **HSTS Enabled**.
4. **CI/CD tự động qua GitHub Actions (`.github/workflows/deploy.yml`):**
   - Vào **GitHub Repo → Settings → Secrets and variables → Actions → New repository secret**, thêm:
     - `VPS_HOST`: IP VPS (ví dụ `213.35.121.0`)
     - `VPS_SSH_KEY`: Private Key SSH của user `anxin`
     - *(Tùy chọn)* `VPS_USER` (mặc định `anxin`) và `VPS_PORT` (mặc định `22`)
   - Mỗi lần push lên nhánh `main` (hoặc bấm **Run workflow** thủ công), Actions sẽ kiểm tra cú pháp JS rồi SSH deploy và health check `http://127.0.0.1:18088`.

### Cloudflare Pages (miễn phí, siêu nhanh tại Việt Nam)
1. Push dự án lên GitHub (file `.env` đã nằm trong `.gitignore`, không bị lộ).
2. Vào **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Cấu hình build:
   - **Build command:** `npm run build`
   - **Build output directory:** `.` (thư mục gốc)
4. Vào **Settings → Environment variables**, thêm các biến `MOMO_PHONE`, `MOMO_ACCOUNT_NAME`, `MOMO_VIETQR_BASE`, `SITE_OWNER_NAME`, `SITE_CONTACT_EMAIL`... (y hệt trong `.env.example`).
5. Gắn Custom Domain `anxin.online`.
*(Ghi chú: Dự án hiện giữ tracking `env-config.js` để hỗ trợ deploy tĩnh trực tiếp như GitHub Pages không cần bước build; nếu bạn deploy qua Cloudflare Pages / Vercel có chạy `npm run build`, có thể tự bỏ tracking `env-config.js` nếu muốn.)*

### Upload tĩnh trực tiếp (không cần Git/CI)
1. Điền thông tin vào `.env` trên máy bạn.
2. Chạy `npm run build` để tạo file `env-config.js`.
3. Upload toàn bộ thư mục dự án (trừ file `.env`) lên hosting tĩnh bất kỳ.

---

## 📁 Cấu trúc thư mục

```text
AnXinOnline/
├── .env                  # Cấu hình MoMo của bạn (bị gitignore)
├── .env.example          # Mẫu biến môi trường
├── env-config.js         # Sinh tự động từ `.env` qua `npm run build`
├── package.json          # Scripts `npm run dev` & `npm run build` (0 dependencies)
├── index.html            # Trang chủ anxin.online
├── setup.html            # Công cụ local giải mã ảnh QR MoMo -> xuất cấu hình `.env`
├── config.js             # Đọc biến từ `env-config.js` + cấu hình thực đơn & options
├── compose.yaml          # Chạy container nginx:alpine tối giản cho VPS + NPMplus
├── nginx.conf            # Cấu hình Nginx production (cache + security headers + chặn file nội bộ)
├── THIRD-PARTY-LICENSES.txt # Thông tin bản quyền & giấy phép thư viện mã nguồn mở (jsQR, qrcode-generator)
├── CNAME                 # anxin.online
├── scripts/
│   ├── build-env.js      # Đọc `.env` + `process.env` -> xuất `env-config.js`
│   └── dev.js            # Server local tự nạp lại `.env` mỗi lần F5
├── css/styles.css
├── js/
│   ├── qr-engine.js      # Bộ sinh QR MoMo (2|99|) & EMVCo/VietQR động + CRC16-CCITT
│   ├── app.js            # Logic thực đơn, chọn option, ghép mâm, QR live & pháo giấy
│   ├── setup.js
│   └── vendor/           # qrcode.min.js & jsQR.min.js đóng gói cục bộ
└── assets/
    ├── favicon.svg
    └── foods/            # 12 ảnh món ăn Việt Nam đã kiểm chứng
```

---

## ⚖️ 5. Lưu ý pháp lý & vận hành tại Việt Nam

- **Thông báo sử dụng tên miền quốc tế:** Theo Nghị định 147/2024/NĐ-CP, chủ trang cần thực hiện thông báo việc sử dụng tên miền quốc tế `anxin.online` tại Cổng thông tin quản lý tên miền quốc tế của Bộ TT&TT (`https://thongbaotenmien.vn`) trước khi vận hành chính thức.
- **Bản quyền hình ảnh:** Trước khi đưa vào vận hành công khai, chủ trang cần xác minh nguồn gốc và quyền sử dụng hợp pháp đối với toàn bộ 12 ảnh món ăn trong thư mục `assets/foods/` (hoặc thay bằng ảnh tự chụp / ảnh có giấy phép thương mại miễn phí rõ ràng).


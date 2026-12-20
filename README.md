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

### Cloudflare Pages (khuyên dùng — miễn phí, siêu nhanh tại Việt Nam)
1. Push dự án lên GitHub (file `.env` đã nằm trong `.gitignore`, không bị lộ).
2. Vào **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Cấu hình build:
   - **Build command:** `npm run build`
   - **Build output directory:** `.` (thư mục gốc)
4. Vào **Settings → Environment variables**, thêm các biến `MOMO_PHONE`, `MOMO_ACCOUNT_NAME`, `MOMO_VIETQR_BASE`... (y hệt trong `.env.example`).
5. Gắn Custom Domain `anxin.online`.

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

#!/usr/bin/env node
/**
 * ============================================================================
 * ANXIN.ONLINE — LOCAL DEV SERVER (Tự động nạp lại `.env` mỗi lần tải trang)
 * ============================================================================
 * Chạy: `npm run dev` hoặc `node scripts/dev.js`
 * - Đọc `.env` trực tiếp khi phục vụ `/env-config.js` (sửa `.env` xong chỉ cần F5!)
 * - Đồng bộ sẵn `env-config.js` ra đĩa khi khởi động
 * - Chặn truy cập trực tiếp vào file `/.env` qua HTTP
 */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { loadEnvMap, renderEnvConfigJs, writeEnvConfigFile } = require("./build-env");

const ROOT_DIR = path.resolve(__dirname, "..");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

// Sinh sẵn env-config.js một lần khi khởi chạy
const initial = writeEnvConfigFile();
const PORT = Number(process.env.PORT || initial.envMap.PORT || 4173);

const server = http.createServer(function (req, res) {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);

  // Bảo vệ không cho đọc file .env thô qua trình duyệt
  if (/^\/\.env(\.|$)/i.test(urlPath) || urlPath.includes("..")) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }

  // Phục vụ `/env-config.js` trực tiếp từ `.env` mới nhất (hot reload khi F5)
  if (urlPath === "/env-config.js") {
    try {
      const freshEnv = loadEnvMap();
      const jsCode = renderEnvConfigJs(freshEnv);
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store"
      });
      return res.end(jsCode);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Error reading .env: " + err.message);
    }
  }

  const safeRel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const fullPath = path.join(ROOT_DIR, safeRel);

  if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not found");
  }

  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" || ext === ".js" || ext === ".css" ? "no-cache" : "public, max-age=3600"
  });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, "127.0.0.1", function () {
  console.log("[anxin.online] Đang chạy tại http://127.0.0.1:" + PORT);
  console.log("[anxin.online] Cấu hình MoMo đang nạp tự động từ file .env (sửa .env rồi F5 là nhận ngay!)");
});

#!/usr/bin/env node
/**
 * ============================================================================
 * ANXIN.ONLINE — .ENV LOADER & STATIC ENV CONFIG BUILDER (0 dependencies)
 * ============================================================================
 * Đọc file `.env` cục bộ (nếu có) + biến môi trường hệ thống (`process.env`,
 * ưu tiên cao hơn để tương thích Cloudflare Pages / Vercel / Netlify / CI),
 * rồi xuất ra file `env-config.js` chỉ chứa danh sách biến công khai được phép.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT_DIR, ".env");
const OUTPUT_PATH = path.join(ROOT_DIR, "env-config.js");

const PUBLIC_KEYS = [
  "MOMO_PHONE",
  "MOMO_ACCOUNT_NAME",
  "MOMO_ME_LINK",
  "MOMO_VIETQR_BASE",
  "MOMO_DEFAULT_MODE",
  "MOMO_MESSAGE_PREFIX",
  "MOMO_STRIP_DIACRITICS",
  "SITE_DOMAIN",
  "SITE_BRAND_NAME",
  "SITE_TAGLINE",
  "SITE_STATUS_BADGE",
  "SITE_HEADLINE",
  "SITE_BIO",
  "SITE_OWNER_AVATAR",
  "SITE_OWNER_NAME",
  "SITE_OWNER_ROLE",
  "SITE_CONTACT_EMAIL"
];

function parseDotEnv(content) {
  const result = {};
  const lines = String(content || "").split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;

    let key = line.slice(0, eqIdx).trim();
    if (key.startsWith("export ")) {
      key = key.slice(7).trim();
    }

    let val = line.slice(eqIdx + 1).trim();

    // Hỗ trợ chuỗi bọc bởi dấu ngoặc kép "..." hoặc ngoặc đơn '...'
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      const quote = val[0];
      val = val.slice(1, -1);
      if (quote === '"') {
        val = val
          .replace(/\\n/g, "\n")
          .replace(/\\r/g, "\r")
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, "\\");
      }
    } else {
      // Cắt comment nội dòng (chỉ khi có khoảng trắng trước #)
      const hashIdx = val.indexOf(" #");
      if (hashIdx !== -1) {
        val = val.slice(0, hashIdx).trim();
      }
    }

    result[key] = val;
  }

  return result;
}

function loadEnvMap(envFilePath) {
  const target = envFilePath || ENV_PATH;
  let fileVars = {};
  if (fs.existsSync(target)) {
    fileVars = parseDotEnv(fs.readFileSync(target, "utf8"));
  }

  // Biến môi trường thực tế (Cloudflare Pages / Vercel / Shell) ghi đè .env
  const merged = Object.assign({}, fileVars);
  for (const key of PUBLIC_KEYS.concat(["PORT"])) {
    if (process.env[key] !== undefined && process.env[key] !== "") {
      merged[key] = process.env[key];
    }
  }
  return merged;
}

function buildPublicEnvObject(envMap) {
  const out = {};
  for (const key of PUBLIC_KEYS) {
    if (envMap[key] !== undefined) {
      out[key] = envMap[key];
    }
  }
  return out;
}

function renderEnvConfigJs(envMap) {
  const publicEnv = buildPublicEnvObject(envMap);
  return (
    "// TỰ ĐỘNG SINH TỪ FILE .env — KHÔNG CẦN SỬA TAY FILE NÀY\n" +
    "// Chạy `npm run build` sau khi chỉnh sửa `.env`.\n" +
    "window.ANXIN_ENV = " +
    JSON.stringify(publicEnv, null, 2) +
    ";\n"
  );
}

function writeEnvConfigFile() {
  const envMap = loadEnvMap(ENV_PATH);
  const code = renderEnvConfigJs(envMap);
  fs.writeFileSync(OUTPUT_PATH, code, "utf8");
  return { envMap, outputPath: OUTPUT_PATH };
}

if (require.main === module) {
  const { envMap, outputPath } = writeEnvConfigFile();
  const hasVietQr = Boolean((envMap.MOMO_VIETQR_BASE || "").trim());
  console.log(
    "[anxin.online] Đã tạo " +
      path.relative(ROOT_DIR, outputPath) +
      " từ .env (MOMO_PHONE=" +
      (envMap.MOMO_PHONE || "(trống)") +
      ", QR Đa năng=" +
      (hasVietQr ? "BẬT" : "TẮT") +
      ")"
  );
}

module.exports = {
  PUBLIC_KEYS,
  parseDotEnv,
  loadEnvMap,
  buildPublicEnvObject,
  renderEnvConfigJs,
  writeEnvConfigFile
};

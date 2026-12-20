/**
 * ============================================================================
 * ANXIN.ONLINE — MOMO & VIETQR (EMVCo) QR PAYLOAD ENGINE
 * ============================================================================
 * Hỗ trợ đầy đủ 2 chuẩn tạo mã QR động (điền sẵn số tiền & lời nhắn):
 *   1. MoMo Native Personal QR:
 *        2|99|<phone>|<name>||0|0|<amount>|<message>|transfer_myqr
 *   2. MoMo QR Đa năng / VietQR chuẩn EMVCo (NAPAS 247):
 *        Parse bất kỳ chuỗi 000201... gốc nào từ app MoMo hoặc ngân hàng,
 *        giữ nguyên toàn bộ trường đặc thù của MoMo (Tag 38, Tag 62.05 MOMOW2W..., Tag 80...),
 *        chèn động Tag 01=12, Tag 54=<amount>, Tag 62.08=<message> và tính lại Tag 63 (CRC16-CCITT).
 */

(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. CHUẨN HÓA CHUỖI & BỎ DẤU TIẾNG VIỆT
  // --------------------------------------------------------------------------
  function stripVietnameseDiacritics(input) {
    if (!input) return "";
    return String(input)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D");
  }

  function sanitizePhone(phone) {
    if (!phone) return "";
    let digits = String(phone).replace(/[^0-9]/g, "");
    // Chuyển 84xxxxxxxxx -> 0xxxxxxxxx cho chuẩn MoMo Việt Nam
    if (digits.startsWith("84") && digits.length === 11) {
      digits = "0" + digits.slice(2);
    }
    return digits;
  }

  function sanitizeMessage(message, options) {
    const opts = Object.assign({ asciiOnly: false, maxLength: 60 }, options);
    let text = String(message || "").trim();
    // Tuyệt đối loại bỏ dấu '|' để không làm hỏng định dạng 2|99|... của MoMo
    text = text.replace(/\|/g, " ");
    text = text.replace(/[\r\n\t]+/g, " ");
    if (opts.asciiOnly) {
      text = stripVietnameseDiacritics(text);
      text = text.replace(/[:;,/\\]+/g, " ");
      // Chỉ giữ ký tự ASCII đơn giản để 100% app ngân hàng Việt Nam & MoMo đều đọc tốt Tag 62.08
      text = text.replace(/[^A-Za-z0-9 .\-]/g, "");
    }
    text = text.replace(/\s+/g, " ").trim();
    if (opts.maxLength && text.length > opts.maxLength) {
      text = text.slice(0, opts.maxLength).trim();
    }
    return text;
  }

  function normalizeAmount(amount) {
    const num = Math.round(Number(amount) || 0);
    return num > 0 ? String(num) : "";
  }

  // --------------------------------------------------------------------------
  // 2. CRC-16/CCITT-FALSE (CHUẨN EMVCo / VIETQR — POLY 0x1021, INIT 0xFFFF)
  // --------------------------------------------------------------------------
  function crc16Ccitt(str) {
    let crc = 0xffff;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i) & 0xff;
      crc ^= code << 8;
      for (let bit = 0; bit < 8; bit++) {
        if ((crc & 0x8000) !== 0) {
          crc = ((crc << 1) ^ 0x1021) & 0xffff;
        } else {
          crc = (crc << 1) & 0xffff;
        }
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  // --------------------------------------------------------------------------
  // 3. PARSE & SERIALIZE EMVCo TLV (TAG - LENGTH - VALUE)
  // --------------------------------------------------------------------------
  function formatTlv(id, value) {
    if (value === undefined || value === null || value === "") return "";
    const strVal = String(value);
    const len = String(strVal.length).padStart(2, "0");
    return id + len + strVal;
  }

  function parseTlv(raw) {
    const tags = [];
    let idx = 0;
    const str = String(raw || "").trim();
    while (idx + 4 <= str.length) {
      const id = str.slice(idx, idx + 2);
      const lenStr = str.slice(idx + 2, idx + 4);
      if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(lenStr)) {
        return null;
      }
      const len = parseInt(lenStr, 10);
      const valStart = idx + 4;
      const valEnd = valStart + len;
      if (valEnd > str.length) {
        return null;
      }
      tags.push({ id: id, value: str.slice(valStart, valEnd) });
      idx = valEnd;
    }
    if (idx !== str.length || tags.length === 0) {
      return null;
    }
    return tags;
  }

  function validateEmvQr(raw) {
    const str = String(raw || "").trim();
    if (!str.startsWith("000201") || str.length < 20) {
      return { valid: false, reason: "Không bắt đầu bằng 000201 (EMVCo)" };
    }
    const crcIdx = str.lastIndexOf("6304");
    if (crcIdx === -1 || crcIdx + 8 !== str.length) {
      return { valid: false, reason: "Thiếu khối kiểm tra CRC (6304XXXX)" };
    }
    const bodyWithCrcHeader = str.slice(0, crcIdx + 4);
    const providedCrc = str.slice(crcIdx + 4).toUpperCase();
    const expectedCrc = crc16Ccitt(bodyWithCrcHeader);
    if (providedCrc !== expectedCrc) {
      return {
        valid: false,
        reason: "Sai mã kiểm tra CRC (kỳ vọng " + expectedCrc + ", nhận " + providedCrc + ")"
      };
    }
    const parsed = parseTlv(str);
    if (!parsed) {
      return { valid: false, reason: "Cấu trúc TLV không hợp lệ" };
    }
    return { valid: true, tags: parsed, crc: providedCrc };
  }

  // --------------------------------------------------------------------------
  // 4. TẠO CHUỖI QR MOMO CÁ NHÂN THEO SĐT (2|99|...|transfer_myqr)
  // --------------------------------------------------------------------------
  function buildMomoNativePayload(params) {
    const phone = sanitizePhone(params.phone);
    if (!phone) {
      throw new Error("Thiếu số điện thoại MoMo");
    }
    const name = sanitizeMessage(params.name || "", {
      asciiOnly: Boolean(params.stripDiacritics),
      maxLength: 50
    });
    const amount = normalizeAmount(params.amount);
    const message = sanitizeMessage(params.message || "", {
      asciiOnly: Boolean(params.stripDiacritics),
      maxLength: 80
    });

    // Cấu trúc chuẩn MoMo personal transfer QR:
    // 2|99|[SĐT]|[Họ tên]|[Email trống]|0|0|[Số tiền]|[Lời nhắn]|transfer_myqr
    return [
      "2",
      "99",
      phone,
      name,
      "",
      "0",
      "0",
      amount,
      message,
      "transfer_myqr"
    ].join("|");
  }

  // --------------------------------------------------------------------------
  // 5. TẠO CHUỖI QR ĐA NĂNG MOMO / VIETQR ĐỘNG TỪ CHUỖI GỐC 000201...
  // --------------------------------------------------------------------------
  function buildEmvDynamicPayload(params) {
    const baseQr = String(params.baseQr || "").trim();
    const check = validateEmvQr(baseQr);
    if (!check.valid) {
      throw new Error("Chuỗi QR Đa năng MoMo / VietQR không hợp lệ: " + check.reason);
    }

    const amount = normalizeAmount(params.amount);
    // Chuẩn VietQR ngân hàng khuyến nghị lời nhắn ASCII không dấu, tối đa 50 ký tự
    const message = sanitizeMessage(params.message || "", {
      asciiOnly: true,
      maxLength: 50
    });

    // Dùng Map theo Tag ID (loại bỏ Tag 63 CRC cũ để tính mới ở cuối)
    const tagMap = new Map();
    for (const tag of check.tags) {
      if (tag.id !== "63") {
        tagMap.set(tag.id, tag.value);
      }
    }

    // Tag 01: 12 = QR động (có số tiền cố định), 11 = QR tĩnh
    tagMap.set("01", amount ? "12" : "11");

    // Tag 53: Tiền tệ VND (704)
    if (!tagMap.has("53")) {
      tagMap.set("53", "704");
    }

    // Tag 54: Số tiền giao dịch
    if (amount) {
      tagMap.set("54", amount);
    } else {
      tagMap.delete("54");
    }

    // Tag 58: Quốc gia VN
    if (!tagMap.has("58")) {
      tagMap.set("58", "VN");
    }

    // Tag 62: Additional Data Field Template
    // CỰC KỲ QUAN TRỌNG: Bảo toàn sub-tag gốc (ví dụ sub-tag 05 = MOMOW2W... của MoMo!)
    // và cập nhật sub-tag 08 (Purpose of Transaction = lời nhắn chuyển khoản).
    const existing62 = tagMap.get("62");
    const subTagMap = new Map();
    if (existing62) {
      const parsed62 = parseTlv(existing62);
      if (parsed62) {
        for (const sub of parsed62) {
          subTagMap.set(sub.id, sub.value);
        }
      }
    }

    if (message) {
      subTagMap.set("08", message);
    } else {
      subTagMap.delete("08");
    }

    if (subTagMap.size > 0) {
      const sortedSubIds = Array.from(subTagMap.keys()).sort();
      const serialized62 = sortedSubIds
        .map(function (id) {
          return formatTlv(id, subTagMap.get(id));
        })
        .join("");
      tagMap.set("62", serialized62);
    } else {
      tagMap.delete("62");
    }

    // Sắp xếp lại các Tag theo thứ tự tăng dần chuẩn EMVCo (00, 01, ..., 38, 53, 54, 58, 62, 80...)
    const sortedIds = Array.from(tagMap.keys()).sort();
    const payloadWithoutCrc =
      sortedIds
        .map(function (id) {
          return formatTlv(id, tagMap.get(id));
        })
        .join("") + "6304";

    return payloadWithoutCrc + crc16Ccitt(payloadWithoutCrc);
  }

  // --------------------------------------------------------------------------
  // 6. PHÂN TÍCH MỘT CHUỖI QR BẤT KỲ (DÙNG CHO TRANG SETUP.HTML & DEBUG)
  // --------------------------------------------------------------------------
  function inspectRawQr(raw) {
    const str = String(raw || "").trim();
    if (!str) {
      return { type: "empty", valid: false, summary: "Chưa có dữ liệu QR" };
    }

    // Case 1: MoMo Native 2|99|...
    if (str.startsWith("2|99|")) {
      const parts = str.split("|");
      return {
        type: "momo_native",
        valid: parts.length >= 4 && Boolean(sanitizePhone(parts[2])),
        phone: sanitizePhone(parts[2]),
        accountName: parts[3] || "",
        amount: parts[7] || "",
        message: parts[8] || "",
        raw: str,
        summary: "Mã QR nội bộ ví MoMo (2|99|)"
      };
    }

    // Case 2: EMVCo / VietQR / MoMo Đa năng (000201...)
    if (str.startsWith("000201")) {
      const check = validateEmvQr(str);
      if (!check.valid) {
        return {
          type: "emv_invalid",
          valid: false,
          reason: check.reason,
          raw: str,
          summary: "Chuỗi EMVCo bị lỗi: " + check.reason
        };
      }

      const tagMap = new Map(check.tags.map(function (t) { return [t.id, t.value]; }));
      let bankBin = "";
      let accountNumber = "";
      let momoRef = "";
      let purpose = "";

      // Giải mã Tag 38 (NAPAS VietQR Merchant Account Info)
      const tag38 = tagMap.get("38");
      if (tag38) {
        const sub38 = parseTlv(tag38) || [];
        const benefNode = sub38.find(function (t) { return t.id === "01"; });
        if (benefNode) {
          const benefSub = parseTlv(benefNode.value) || [];
          const binNode = benefSub.find(function (t) { return t.id === "00"; });
          const accNode = benefSub.find(function (t) { return t.id === "01"; });
          if (binNode) bankBin = binNode.value;
          if (accNode) accountNumber = accNode.value;
        }
      }

      // Giải mã Tag 62
      const tag62 = tagMap.get("62");
      if (tag62) {
        const sub62 = parseTlv(tag62) || [];
        const refNode = sub62.find(function (t) { return t.id === "05"; });
        const purpNode = sub62.find(function (t) { return t.id === "08"; });
        if (refNode) momoRef = refNode.value;
        if (purpNode) purpose = purpNode.value;
      }

      const isMomoUniversal =
        /MOMO/i.test(str) ||
        /^99MM/i.test(accountNumber) ||
        /^PSP/i.test(accountNumber) ||
        Boolean(momoRef && /MOMO/i.test(momoRef));

      return {
        type: isMomoUniversal ? "emv_momo" : "emv_vietqr",
        valid: true,
        isMomoUniversal: isMomoUniversal,
        bankBin: bankBin,
        accountNumber: accountNumber,
        momoRef: momoRef,
        amount: tagMap.get("54") || "",
        message: purpose,
        hasTag80: tagMap.has("80"),
        raw: str,
        summary: isMomoUniversal
          ? "Mã QR Đa năng MoMo (chuẩn VietQR — quét được cả MoMo & mọi app Ngân hàng!)"
          : "Mã VietQR Ngân hàng (BIN " + (bankBin || "?") + " — quét được cả MoMo & mọi app Ngân hàng!)"
      };
    }

    // Case 3: Link nhận tiền MoMo
    if (/^https?:\/\/(me|nhantien)\.momo\.vn\//i.test(str)) {
      return {
        type: "momo_url",
        valid: true,
        url: str,
        raw: str,
        summary: "Link nhận tiền MoMo (" + str + ")"
      };
    }

    return {
      type: "unknown",
      valid: false,
      raw: str,
      summary: "Định dạng QR chưa nhận diện được (hãy dùng ảnh QR Nhận tiền trong app MoMo)"
    };
  }

  // --------------------------------------------------------------------------
  // 7. TẠO LINK MỞ NHANH APP MOMO TRÊN ĐIỆN THOẠI
  // --------------------------------------------------------------------------
  function buildMomoDeepLink(params) {
    const customLink = String(params.momoMeLink || "").trim();
    const amount = normalizeAmount(params.amount);
    if (customLink) {
      const cleanBase = customLink.replace(/\/+$/, "");
      return amount ? cleanBase + "/" + amount : cleanBase;
    }
    const phone = sanitizePhone(params.phone);
    if (!phone) return "https://momo.vn";
    return amount
      ? "https://nhantien.momo.vn/" + phone + "/" + amount
      : "https://nhantien.momo.vn/" + phone;
  }

  // --------------------------------------------------------------------------
  // 8. VẼ MÃ QR SIÊU SẮC NÉT LÊN CANVAS (HỖ TRỢ UTF-8 TIẾNG VIỆT)
  // --------------------------------------------------------------------------
  function makeQrMatrix(text, eccLevel) {
    if (typeof global.qrcode !== "function") {
      throw new Error("Thư viện qrcode chưa được nạp.");
    }
    // BẬT CHẾ ĐỘ UTF-8 để tiếng Việt trong QR MoMo 2|99| mã hóa chính xác 100%!
    if (
      global.qrcode.stringToBytesFuncs &&
      global.qrcode.stringToBytesFuncs["UTF-8"]
    ) {
      global.qrcode.stringToBytes = global.qrcode.stringToBytesFuncs["UTF-8"];
    }
    const qr = global.qrcode(0, eccLevel || "M");
    qr.addData(String(text), "Byte");
    qr.make();
    return qr;
  }

  function renderQrToCanvas(canvas, text, options) {
    const opts = Object.assign(
      {
        size: 320,
        quietZone: 4,
        fgColor: "#1F1713",
        bgColor: "#FFFFFF",
        accentColor: "#A50064",
        eccLevel: "M",
        roundedFinder: true
      },
      options
    );

    const qr = makeQrMatrix(text, opts.eccLevel);
    const count = qr.getModuleCount();
    const totalModules = count + opts.quietZone * 2;

    // Dùng DPR cao + cell nguyên để mã QR không bị nhòe khi quét camera
    const dpr = Math.min(global.devicePixelRatio || 2, 3);
    const targetPx = Math.round(opts.size * dpr);
    const cell = Math.max(2, Math.floor(targetPx / totalModules));
    const finalSize = cell * totalModules;

    canvas.width = finalSize;
    canvas.height = finalSize;
    canvas.style.width = opts.size + "px";
    canvas.style.height = opts.size + "px";

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    // Nền trắng sạch chuẩn quiet-zone
    ctx.fillStyle = opts.bgColor;
    ctx.fillRect(0, 0, finalSize, finalSize);

    // Xác định 3 ô định vị (finder patterns) để tô màu hồng MoMo nổi bật mà vẫn đạt độ tương phản cực cao
    function isInFinder(r, c) {
      const topLeft = r < 7 && c < 7;
      const topRight = r < 7 && c >= count - 7;
      const bottomLeft = r >= count - 7 && c < 7;
      return topLeft || topRight || bottomLeft;
    }

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qr.isDark(r, c)) continue;
        const x = (c + opts.quietZone) * cell;
        const y = (r + opts.quietZone) * cell;
        ctx.fillStyle = isInFinder(r, c) ? opts.accentColor : opts.fgColor;
        ctx.fillRect(x, y, cell, cell);
      }
    }

    return { moduleCount: count, canvasSize: finalSize };
  }

  // --------------------------------------------------------------------------
  // 9. XUẤT ẢNH THẺ QR ĐẸP (PNG) ĐỂ NGƯỜI DÙNG LƯU VỀ MÁY & QUÉT TRONG MOMO
  // --------------------------------------------------------------------------
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const w of words) {
      const test = current ? current + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function exportStyledQrCardDataUrl(info) {
    const W = 720;
    const H = 980;
    const cardCanvas = document.createElement("canvas");
    cardCanvas.width = W;
    cardCanvas.height = H;
    const ctx = cardCanvas.getContext("2d");

    // Nền kem ấm
    ctx.fillStyle = "#FFFBF5";
    ctx.fillRect(0, 0, W, H);

    // Header gradient MoMo
    const grad = ctx.createLinearGradient(0, 0, W, 190);
    grad.addColorStop(0, "#D82D8B");
    grad.addColorStop(1, "#A50064");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 190);

    // Tiêu đề header
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = "700 32px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText(info.brandName || "Ăn Xin Online", W / 2, 66);

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "500 22px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText(info.modeLabel || "Quét bằng app MoMo", W / 2, 108);

    // Pill tên món
    const dishTitle = (info.emoji ? info.emoji + " " : "") + (info.dishName || "Mời một bữa ngon");
    ctx.font = "700 24px 'Be Vietnam Pro', system-ui, sans-serif";
    const dishWidth = Math.min(W - 100, ctx.measureText(dishTitle).width + 48);
    drawRoundedRect(ctx, (W - dishWidth) / 2, 128, dishWidth, 42, 21);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(dishTitle, W / 2, 157);

    // Khung trắng chứa QR
    const boxSize = 460;
    const boxX = (W - boxSize) / 2;
    const boxY = 222;
    ctx.save();
    ctx.shadowColor = "rgba(165, 0, 100, 0.14)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, 28);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "#F5D0E6";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, 28);
    ctx.stroke();

    // Vẽ QR sắc nét vào giữa khung trắng
    const tempQrCanvas = document.createElement("canvas");
    const qrMatrix = makeQrMatrix(info.payload, "M");
    const count = qrMatrix.getModuleCount();
    const quiet = 3;
    const total = count + quiet * 2;
    const qrDrawSize = 408;
    const cell = Math.floor(qrDrawSize / total);
    const actualQrSize = cell * total;
    tempQrCanvas.width = actualQrSize;
    tempQrCanvas.height = actualQrSize;
    const qctx = tempQrCanvas.getContext("2d");
    qctx.fillStyle = "#FFFFFF";
    qctx.fillRect(0, 0, actualQrSize, actualQrSize);

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qrMatrix.isDark(r, c)) continue;
        const isFinder =
          (r < 7 && c < 7) ||
          (r < 7 && c >= count - 7) ||
          (r >= count - 7 && c < 7);
        qctx.fillStyle = isFinder ? "#A50064" : "#1F1713";
        qctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
      }
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      tempQrCanvas,
      boxX + Math.floor((boxSize - actualQrSize) / 2),
      boxY + Math.floor((boxSize - actualQrSize) / 2)
    );

    // Số tiền lớn nổi bật
    ctx.fillStyle = "#A50064";
    ctx.font = "800 44px 'Be Vietnam Pro', system-ui, sans-serif";
    ctx.fillText(info.formattedAmount || "", W / 2, 742);

    // Thông tin người nhận
    ctx.fillStyle = "#1F1713";
    ctx.font = "700 24px 'Be Vietnam Pro', system-ui, sans-serif";
    const receiverLine = [info.receiverName, info.phone].filter(Boolean).join(" · ");
    ctx.fillText(receiverLine, W / 2, 788);

    // Hộp lời nhắn
    const msgText = info.message ? "Lời nhắn: " + info.message : "";
    if (msgText) {
      ctx.font = "500 20px 'Be Vietnam Pro', system-ui, sans-serif";
      const lines = wrapCanvasText(ctx, msgText, W - 140).slice(0, 2);
      drawRoundedRect(ctx, 56, 814, W - 112, 34 + lines.length * 28, 16);
      ctx.fillStyle = "#FDF2F8";
      ctx.fill();
      ctx.fillStyle = "#7A1C54";
      lines.forEach(function (line, i) {
        ctx.fillText(line, W / 2, 848 + i * 28);
      });
    }

    // Chân trang domain
    ctx.fillStyle = "#8C7A72";
    ctx.font = "600 18px 'JetBrains Mono', monospace";
    ctx.fillText(info.domain || "anxin.online", W / 2, 948);

    return cardCanvas.toDataURL("image/png");
  }

  // Export global namespace
  global.AnXinQR = {
    stripVietnameseDiacritics: stripVietnameseDiacritics,
    sanitizePhone: sanitizePhone,
    sanitizeMessage: sanitizeMessage,
    normalizeAmount: normalizeAmount,
    crc16Ccitt: crc16Ccitt,
    parseTlv: parseTlv,
    validateEmvQr: validateEmvQr,
    buildMomoNativePayload: buildMomoNativePayload,
    buildEmvDynamicPayload: buildEmvDynamicPayload,
    inspectRawQr: inspectRawQr,
    buildMomoDeepLink: buildMomoDeepLink,
    renderQrToCanvas: renderQrToCanvas,
    exportStyledQrCardDataUrl: exportStyledQrCardDataUrl
  };
})(window);

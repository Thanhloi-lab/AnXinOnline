/**
 * ============================================================================
 * ANXIN.ONLINE — OWNER SETUP & MOMO QR DECODER STUDIO (setup.html)
 * ============================================================================
 */

(function () {
  "use strict";

  const CFG = window.ANXIN_CONFIG;
  const QR = window.AnXinQR;
  const $ = function (id) { return document.getElementById(id); };

  const els = {
    dropzone: $("dropzone"),
    fileInput: $("qr-file-input"),
    decodeStatus: $("decode-status"),
    phone: $("setup-phone"),
    name: $("setup-name"),
    momoLink: $("setup-momo-link"),
    vietQrBase: $("setup-vietqr-base"),
    prefix: $("setup-prefix"),
    configOutput: $("config-output"),
    btnCopyConfig: $("btn-copy-config"),
    btnResetDemo: $("btn-reset-demo"),
    testModeSwitch: $("test-mode-switch"),
    testBtnVietqr: $("test-btn-vietqr"),
    testBtnMomo: $("test-btn-momo"),
    testModeNote: $("test-mode-note"),
    testQrCanvas: $("test-qr-canvas"),
    testMsgPreview: $("test-msg-preview"),
    testRawPayload: $("test-raw-payload"),
    toast: $("toast")
  };

  const isLocalHost =
    window.location.protocol === "file:" ||
    /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname || "");

  let activeTestMode = "momo_native";
  let toastTimer = null;

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("is-show");
    }, 2600);
  }

  function showDecodeStatus(ok, html) {
    els.decodeStatus.className = "status-box is-show " + (ok ? "status-box--ok" : "status-box--err");
    els.decodeStatus.innerHTML = html;
  }

  function sanitizeEnvVal(str) {
    return String(str || "").replace(/[\r\n]+/g, " ").trim();
  }

  function loadFromCurrentConfig() {
    if (!isLocalHost) {
      els.phone.value = "";
      els.name.value = "";
      els.momoLink.value = "";
      els.vietQrBase.value = "";
      els.prefix.value = "AnXin";
      activeTestMode = "momo_native";
      showDecodeStatus(
        true,
        "ℹ️ Trang đang mở ngoài môi trường local nên không tự nạp cấu hình <code>.env</code> của chủ trang. Bạn vẫn có thể thả ảnh QR của riêng mình để giải mã cục bộ ngay trên trình duyệt."
      );
      refreshAll();
      return;
    }

    const m = (CFG && CFG.momo) || {};
    els.phone.value = m.phone || "";
    els.name.value = m.accountName || "";
    els.momoLink.value = m.momoMeLink || "";
    els.vietQrBase.value = m.vietQrBase || "";
    els.prefix.value = m.messagePrefix || "AnXin";
    activeTestMode = m.vietQrBase && QR.validateEmvQr(m.vietQrBase).valid ? "vietqr" : "momo_native";
    refreshAll();
  }

  // Giải mã ảnh QR ở nhiều tỷ lệ kích thước để xử lý tốt cả ảnh chụp màn hình điện thoại độ phân giải lớn
  function decodeImageElement(img) {
    if (typeof window.jsQR !== "function") {
      throw new Error("Thiếu thư viện jsQR.min.js");
    }
    const maxDims = [1000, 1600, 640, Math.max(img.naturalWidth, img.naturalHeight)];
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    for (const maxDim of maxDims) {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const result = window.jsQR(imageData.data, w, h, {
        inversionAttempts: "attemptBoth"
      });
      if (result && result.data) {
        return result.data.trim();
      }
    }
    return null;
  }

  function handleQrFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      showDecodeStatus(false, "Vui lòng chọn một tệp hình ảnh hợp lệ (PNG, JPG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        try {
          const decoded = decodeImageElement(img);
          if (!decoded) {
            showDecodeStatus(
              false,
              "Không tìm thấy mã QR rõ nét trong ảnh này. Hãy thử cắt gọn phần mã QR hoặc tải ảnh gốc trực tiếp từ app MoMo nhé!"
            );
            return;
          }
          applyDecodedQr(decoded);
        } catch (err) {
          showDecodeStatus(false, "Lỗi giải mã ảnh: " + err.message);
        }
      };
      img.onerror = function () {
        showDecodeStatus(false, "Không thể đọc tệp ảnh này.");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function applyDecodedQr(raw) {
    const info = QR.inspectRawQr(raw);
    if (!info.valid) {
      showDecodeStatus(false, "<strong>Đã đọc được QR nhưng không hợp lệ:</strong> " + info.summary);
      return;
    }

    if (info.type === "emv_momo" || info.type === "emv_vietqr") {
      els.vietQrBase.value = info.raw;
      activeTestMode = "vietqr";
      const details = [
        "<strong>✅ Giải mã thành công:</strong> " + info.summary,
        info.bankBin ? "· Mã định tuyến (BIN): <code>" + info.bankBin + "</code>" : "",
        info.accountNumber ? "· Tài khoản nhận: <code>" + info.accountNumber + "</code>" : "",
        info.momoRef ? "· Mã tham chiếu MoMo: <code>" + info.momoRef + "</code> (đã bảo toàn nguyên vẹn!)" : ""
      ]
        .filter(Boolean)
        .join("<br/>");
      showDecodeStatus(true, details);
    } else if (info.type === "momo_native") {
      if (info.phone) els.phone.value = info.phone;
      if (info.accountName) els.name.value = info.accountName;
      activeTestMode = "momo_native";
      showDecodeStatus(
        true,
        "<strong>✅ Đã trích xuất QR MoMo cá nhân!</strong><br/>SĐT: <code>" +
          info.phone +
          "</code> · Tên: <code>" +
          (info.accountName || "(trống)") +
          "</code>"
      );
    } else if (info.type === "momo_url") {
      els.momoLink.value = info.url;
      showDecodeStatus(true, "<strong>✅ Đã nhận diện link MoMo:</strong> <code>" + info.url + "</code>");
    }

    refreshAll();
  }

  function generateConfigSnippet() {
    const phone = QR.sanitizePhone(els.phone.value);
    const name = sanitizeEnvVal(els.name.value || "CAO THANH LOI");
    const momoMeLink = sanitizeEnvVal(els.momoLink.value);
    const vietQrBase = sanitizeEnvVal(els.vietQrBase.value);
    const prefix = sanitizeEnvVal(els.prefix.value || "AnXin");

    return [
      "MOMO_PHONE=" + phone,
      "MOMO_ACCOUNT_NAME=" + name,
      "MOMO_ME_LINK=" + momoMeLink,
      "MOMO_VIETQR_BASE=" + vietQrBase,
      "MOMO_DEFAULT_MODE=" + (vietQrBase ? "vietqr" : "auto"),
      "MOMO_MESSAGE_PREFIX=" + prefix,
      "MOMO_STRIP_DIACRITICS=false"
    ].join("\n");
  }

  function refreshAll() {
    const phone = QR.sanitizePhone(els.phone.value) || "0901234567";
    const name = (els.name.value || "NGUYEN VAN A").trim();
    const vietQrBase = (els.vietQrBase.value || "").trim();
    const prefix = (els.prefix.value || "AnXin").trim();
    const vietValid = Boolean(vietQrBase && QR.validateEmvQr(vietQrBase).valid);

    // Cập nhật đoạn code config.js
    els.configOutput.textContent = generateConfigSnippet();

    // Nút chuyển mode test
    els.testBtnVietqr.disabled = !vietValid;
    els.testBtnVietqr.style.opacity = vietValid ? "1" : "0.45";
    if (activeTestMode === "vietqr" && !vietValid) {
      activeTestMode = "momo_native";
    }

    els.testBtnVietqr.classList.toggle("is-active", activeTestMode === "vietqr");
    els.testBtnMomo.classList.toggle("is-active", activeTestMode === "momo_native");

    const sampleMessage = (prefix ? prefix + ": " : "") + "Moi 1 to pho bo tai chin";
    const sampleAmount = 60000;
    let payload = "";

    try {
      if (activeTestMode === "vietqr" && vietValid) {
        payload = QR.buildEmvDynamicPayload({
          baseQr: vietQrBase,
          amount: sampleAmount,
          message: sampleMessage
        });
        els.testModeNote.textContent =
          "Đang test QR Đa năng (MoMo + mọi app Ngân hàng đều quét được!)";
      } else {
        payload = QR.buildMomoNativePayload({
          phone: phone,
          name: name,
          amount: sampleAmount,
          message: sampleMessage
        });
        els.testModeNote.textContent =
          "Đang test QR MoMo theo SĐT (2|99|... — mở app MoMo để quét thử)";
      }

      QR.renderQrToCanvas(els.testQrCanvas, payload, {
        size: 240,
        quietZone: 3,
        fgColor: "#1F1713",
        accentColor: "#A50064",
        bgColor: "#FFFFFF",
        eccLevel: "M"
      });
      els.testMsgPreview.textContent = "Lời nhắn: " + sampleMessage;
      els.testRawPayload.textContent = payload;
    } catch (err) {
      els.testRawPayload.textContent = "Lỗi: " + err.message;
    }
  }

  // Event bindings
  els.dropzone.addEventListener("click", function () { els.fileInput.click(); });
  els.dropzone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      els.fileInput.click();
    }
  });
  els.fileInput.addEventListener("change", function () {
    if (els.fileInput.files && els.fileInput.files[0]) {
      handleQrFile(els.fileInput.files[0]);
    }
  });

  ["dragenter", "dragover"].forEach(function (evName) {
    els.dropzone.addEventListener(evName, function (e) {
      e.preventDefault();
      els.dropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach(function (evName) {
    els.dropzone.addEventListener(evName, function (e) {
      e.preventDefault();
      els.dropzone.classList.remove("is-dragover");
    });
  });
  els.dropzone.addEventListener("drop", function (e) {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleQrFile(file);
  });

  [els.phone, els.name, els.momoLink, els.vietQrBase, els.prefix].forEach(function (el) {
    el.addEventListener("input", refreshAll);
  });

  els.testModeSwitch.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-mode]");
    if (!btn || btn.disabled) return;
    activeTestMode = btn.dataset.mode;
    refreshAll();
  });

  els.btnCopyConfig.addEventListener("click", async function () {
    const text = els.configOutput.textContent;
    try {
      await navigator.clipboard.writeText(text);
      showToast("📋 Đã copy cấu hình! Hãy dán vào file .env rồi chạy npm run dev / build.");
    } catch (_) {
      showToast("Hãy bôi đen khối code bên dưới và copy thủ công nhé!");
    }
  });

  els.btnResetDemo.addEventListener("click", function () {
    els.decodeStatus.className = "status-box";
    loadFromCurrentConfig();
    showToast("↺ Đã nạp lại cấu hình từ .env hiện tại");
  });

  loadFromCurrentConfig();
})();

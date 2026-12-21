/**
 * ============================================================================
 * ANXIN.ONLINE — MAIN INTERACTIVE CONTROLLER
 * ============================================================================
 * - Cấu hình MoMo nạp sẵn từ `.env` (qua `env-config.js` -> `config.js`).
 * - Số tiền chuyển khoản luôn tính cố định theo món ăn, option & số lượng khách chọn.
 * - Hỗ trợ: Click 1 món tạo QR ngay (kèm chọn option size/loại + số phần) HOẶC ghép nhiều món vào mâm.
 */

(function () {
  "use strict";

  const CFG = window.ANXIN_CONFIG;
  const QR = window.AnXinQR;

  if (!CFG || !QR) {
    console.error("Thiếu config.js hoặc js/qr-engine.js");
    return;
  }

  const vietQrInfo = CFG.momo.vietQrBase
    ? QR.inspectRawQr(CFG.momo.vietQrBase)
    : { valid: false };
  const hasValidVietQr = Boolean(
    vietQrInfo.valid && (vietQrInfo.type === "emv_momo" || vietQrInfo.type === "emv_vietqr")
  );
  const cleanMomoPhone = QR.sanitizePhone(CFG.momo.phone);
  const hasPhone = Boolean(cleanMomoPhone);
  const hasMomoDirectLink = Boolean(hasPhone || String(CFG.momo.momoMeLink || "").trim());
  const vietQrChannelLabel = "MoMo · VietQR 24/7";

  function resolveInitialMode() {
    if (CFG.momo.defaultMode === "vietqr" && hasValidVietQr) return "vietqr";
    if (CFG.momo.defaultMode === "momo_native" && hasPhone) return "momo_native";
    if (hasValidVietQr) return "vietqr";
    return "momo_native";
  }

  function getDefaultOption(food) {
    if (!food.options || food.options.length === 0) {
      return { id: "default", label: "Phần tiêu chuẩn", price: food.price, msg: food.shortName || food.name };
    }
    if (food.defaultOptionId) {
      const found = food.options.find(function (o) { return o.id === food.defaultOptionId; });
      if (found) return found;
    }
    return food.options[0];
  }

  // State ứng dụng
  const state = {
    category: "all",
    search: "",
    sort: "default",

    // Mâm ghép nhiều món: array of { foodId, optionId, qty }
    tray: [],

    // Trạng thái modal: "single" (mời 1 món) | "tray" (mời cả mâm nhiều món)
    modalMode: "single",
    activeFood: null,
    activeOptionId: null,
    qty: 1,

    senderName: "",
    customMessageTouched: false,
    message: "",
    qrMode: resolveInitialMode(),
    lastPayload: "",
    lastFormattedMessage: "",
    lastAmount: 0
  };

  const $ = function (id) { return document.getElementById(id); };

  const els = {
    headerBrandName: $("header-brand-name"),
    headerDomain: $("header-domain"),
    btnRandomDish: $("btn-random-dish"),
    btnHeaderTray: $("btn-header-tray"),
    headerTrayCount: $("header-tray-count"),

    heroStatus: $("hero-status"),
    heroHeadline: $("hero-headline"),
    heroBio: $("hero-bio"),
    heroRandomBtn: $("hero-random-btn"),
    ownerAvatar: $("owner-avatar"),
    ownerName: $("owner-name"),
    ownerRole: $("owner-role"),
    ownerMomoPreview: $("owner-momo-preview"),
    ownerVietqrPill: $("owner-vietqr-pill"),
    statDishCount: $("stat-dish-count"),
    statModeLabel: $("stat-mode-label"),
    btnCopyOwnerPhone: $("btn-copy-owner-phone"),
    footerBrand: $("footer-brand"),
    footerTagline: $("footer-tagline"),
    footerOwnerName: $("footer-owner-name"),
    footerContactEmail: $("footer-contact-email"),
    footerDisclaimerEmail: $("footer-disclaimer-email"),
    btnCopyContactEmail: $("btn-copy-contact-email"),
    qrLegalOwner: $("qr-legal-owner"),
    qrLegalEmail: $("qr-legal-email"),
    legalModalBackdrop: $("legal-modal-backdrop"),
    legalModalCloseBtn: $("legal-modal-close-btn"),
    legalOwnerName: $("legal-owner-name"),
    legalContactEmail: $("legal-contact-email"),

    categoryPills: $("category-pills"),
    searchInput: $("search-input"),
    sortSelect: $("sort-select"),
    foodGrid: $("food-grid"),

    trayBar: $("tray-bar"),
    trayCountPill: $("tray-count-pill"),
    trayItemsSummary: $("tray-items-summary"),
    trayTotalAmount: $("tray-total-amount"),
    btnClearTray: $("btn-clear-tray"),
    btnCheckoutTray: $("btn-checkout-tray"),

    modalBackdrop: $("qr-modal-backdrop"),
    modalCloseBtn: $("modal-close-btn"),
    modalThumbWrap: $("modal-thumb-wrap"),
    modalDishTitle: $("modal-dish-title"),
    modalDishSubtitle: $("modal-dish-subtitle"),

    singleDishControls: $("single-dish-controls"),
    variantField: $("variant-field"),
    variantOptions: $("variant-options"),
    unitPriceHint: $("unit-price-hint"),
    qtyMinus: $("qty-minus"),
    qtyPlus: $("qty-plus"),
    qtyValue: $("qty-value"),
    qtyChips: $("qty-chips"),

    trayItemsControls: $("tray-items-controls"),
    modalTrayList: $("modal-tray-list"),

    totalBreakdownText: $("total-breakdown-text"),
    totalLockedPrice: $("total-locked-price"),

    inputSender: $("input-sender"),
    inputMessage: $("input-message"),
    msgCharCount: $("msg-char-count"),
    modalReceiverName: $("modal-receiver-name"),
    modalReceiverAccountLabel: $("modal-receiver-account-label"),
    modalReceiverPhone: $("modal-receiver-phone"),
    btnCopyPhone: $("btn-copy-phone"),
    btnCopyMsg: $("btn-copy-msg"),

    qrModeSwitch: $("qr-mode-switch"),
    modeBtnVietqr: $("mode-btn-vietqr"),
    modeBtnMomo: $("mode-btn-momo"),
    qrModeNote: $("qr-mode-note"),
    qrCanvas: $("qr-canvas"),
    qrAmountDisplay: $("qr-amount-display"),
    qrMessageDisplay: $("qr-message-display"),
    qrRawPreview: $("qr-raw-preview"),
    thanksBox: $("thanks-box"),
    btnDownloadQr: $("btn-download-qr"),
    btnOpenMomo: $("btn-open-momo"),
    btnCelebrate: $("btn-celebrate"),

    toast: $("toast"),
    confettiCanvas: $("confetti-canvas")
  };

  // --------------------------------------------------------------------------
  // FORMATTERS & UTILITIES
  // --------------------------------------------------------------------------
  function formatVnd(num) {
    const val = Math.round(Number(num) || 0);
    return val.toLocaleString("vi-VN") + "đ";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function findFoodById(id) {
    return CFG.foods.find(function (f) { return f.id === id; });
  }

  function getOption(food, optionId) {
    if (!food) return null;
    if (food.options && food.options.length > 0) {
      const hit = food.options.find(function (o) { return o.id === optionId; });
      if (hit) return hit;
    }
    return getDefaultOption(food);
  }

  function makeFallbackSvgDataUri(emoji, title) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#FCE7F3"/><stop offset="100%" stop-color="#FFEDD5"/>' +
      "</linearGradient></defs>" +
      '<rect width="600" height="450" fill="url(#g)"/>' +
      '<text x="300" y="215" font-size="112" text-anchor="middle" dominant-baseline="middle">' +
      (emoji || "🍜") +
      "</text>" +
      '<text x="300" y="330" font-family="sans-serif" font-size="26" font-weight="700" fill="#A50064" text-anchor="middle">' +
      escapeHtml(title || "Món ngon") +
      "</text></svg>";
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("is-show");
    }, 2600);
  }

  async function copyToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast(successMsg || "Đã sao chép!");
    } catch (_) {
      showToast("Không sao chép được, bạn hãy bôi đen copy thủ công nhé!");
    }
  }

  // --------------------------------------------------------------------------
  // HYDRATE SITE BRANDING (TỪ .env -> config.js)
  // --------------------------------------------------------------------------
  function hydrateSite() {
    const s = CFG.site;
    const m = CFG.momo;

    document.title = s.brandName + " — Mời tôi một bữa qua QR MoMo | " + s.domain;
    els.headerBrandName.textContent = s.brandName;
    els.headerDomain.textContent = s.domain;
    els.heroStatus.textContent = s.statusBadge;
    els.heroHeadline.textContent = s.headline;
    els.heroBio.textContent = s.bio;
    els.ownerName.textContent = s.ownerDisplayName;
    els.ownerRole.textContent = s.ownerRole;
    els.statDishCount.textContent = String(CFG.foods.length);
    els.statModeLabel.textContent = hasValidVietQr ? "MoMo + Bank" : "MoMo QR";
    els.footerBrand.textContent = s.brandName + " (" + s.domain + ")";
    els.footerTagline.textContent = s.tagline;

    const ownerNameText = s.ownerDisplayName || "CAO THÀNH LỢI";
    const contactEmail = s.contactEmail || "cthanhloi2705@gmail.com";
    const mailtoHref = "mailto:" + contactEmail;

    if (els.footerOwnerName) els.footerOwnerName.textContent = ownerNameText;
    if (els.qrLegalOwner) els.qrLegalOwner.textContent = ownerNameText;
    if (els.legalOwnerName) els.legalOwnerName.textContent = ownerNameText;

    [els.footerContactEmail, els.footerDisclaimerEmail, els.qrLegalEmail, els.legalContactEmail].forEach(function (linkEl) {
      if (!linkEl) return;
      linkEl.textContent = contactEmail;
      linkEl.href = mailtoHref;
    });

    if (hasPhone) {
      els.ownerMomoPreview.textContent = cleanMomoPhone;
      els.btnCopyOwnerPhone.hidden = false;
      if (els.ownerVietqrPill) els.ownerVietqrPill.hidden = true;
    } else if (hasValidVietQr) {
      els.ownerMomoPreview.textContent = m.accountName || "MoMo";
      els.btnCopyOwnerPhone.hidden = true;
      if (els.ownerVietqrPill) {
        els.ownerVietqrPill.textContent = "MoMo · VietQR";
        els.ownerVietqrPill.hidden = false;
      }
    } else {
      els.ownerMomoPreview.textContent = "Chưa cấu hình";
      els.btnCopyOwnerPhone.hidden = true;
      if (els.ownerVietqrPill) els.ownerVietqrPill.hidden = true;
    }

    if (/^(https?:\/\/|assets\/|\.\/)/i.test(s.ownerAvatar || "")) {
      els.ownerAvatar.innerHTML =
        '<img src="' + escapeHtml(s.ownerAvatar) + '" alt="' + escapeHtml(s.ownerDisplayName) + '"/>';
    } else {
      els.ownerAvatar.textContent = s.ownerAvatar || "🥺";
    }

    els.modalReceiverName.textContent = m.accountName || s.ownerDisplayName || "CAO THANH LOI";
    if (hasPhone) {
      els.modalReceiverAccountLabel.textContent = "SĐT MoMo";
      els.modalReceiverPhone.textContent = cleanMomoPhone;
      els.btnCopyPhone.hidden = false;
    } else if (hasValidVietQr) {
      els.modalReceiverAccountLabel.textContent = "Kênh nhận";
      els.modalReceiverPhone.textContent = vietQrChannelLabel;
      els.btnCopyPhone.hidden = true;
    } else {
      els.modalReceiverAccountLabel.textContent = "SĐT MoMo";
      els.modalReceiverPhone.textContent = "Chưa cấu hình";
      els.btnCopyPhone.hidden = true;
    }

    // Ẩn nút "Mở app MoMo" nếu chỉ cấu hình QR Đa năng (giữ kín SĐT)
    if (!hasMomoDirectLink) {
      els.btnOpenMomo.hidden = true;
      els.btnDownloadQr.classList.add("qr-actions__full");
      els.btnDownloadQr.textContent = "⬇️ Tải ảnh QR về máy";
    } else {
      els.btnOpenMomo.hidden = false;
      els.btnDownloadQr.classList.remove("qr-actions__full");
    }
  }

  // --------------------------------------------------------------------------
  // TRAY (GHÉP NHIỀU MÓN)
  // --------------------------------------------------------------------------
  function getTrayStats() {
    let totalQty = 0;
    let totalPrice = 0;
    const labels = [];

    for (const entry of state.tray) {
      const food = findFoodById(entry.foodId);
      if (!food) continue;
      const opt = getOption(food, entry.optionId);
      totalQty += entry.qty;
      totalPrice += opt.price * entry.qty;
      labels.push(entry.qty + "× " + food.name);
    }

    return { totalQty: totalQty, totalPrice: totalPrice, labels: labels };
  }

  function addToTray(foodId, optionId) {
    const food = findFoodById(foodId);
    if (!food) return;
    const opt = optionId ? getOption(food, optionId) : getDefaultOption(food);
    const existing = state.tray.find(function (item) {
      return item.foodId === food.id && item.optionId === opt.id;
    });
    if (existing) {
      existing.qty = Math.min(99, existing.qty + 1);
    } else {
      state.tray.push({ foodId: food.id, optionId: opt.id, qty: 1 });
    }
    syncTrayUi();
    renderFoods();
    showToast("➕ Đã thêm " + food.emoji + " " + food.name + " vào mâm!");
  }

  function updateTrayItemQty(index, delta) {
    const entry = state.tray[index];
    if (!entry) return;
    entry.qty += delta;
    if (entry.qty <= 0) {
      state.tray.splice(index, 1);
    } else if (entry.qty > 99) {
      entry.qty = 99;
    }
    syncTrayUi();
    renderFoods();

    if (state.modalMode === "tray") {
      if (state.tray.length === 0) {
        closeModal();
        showToast("Đã bỏ hết món khỏi mâm.");
        return;
      }
      renderModalTrayList();
      if (!state.customMessageTouched) {
        state.message = composeDefaultMessage();
        els.inputMessage.value = state.message;
      }
      updateQrDisplay();
    }
  }

  function clearTray() {
    state.tray = [];
    syncTrayUi();
    renderFoods();
    showToast("Đã xóa mâm đang chọn.");
  }

  function syncTrayUi() {
    const stats = getTrayStats();
    const hasItems = stats.totalQty > 0;

    els.trayBar.hidden = !hasItems;
    els.btnHeaderTray.hidden = !hasItems;
    document.body.classList.toggle("has-tray-bar", hasItems);

    if (!hasItems) return;

    els.headerTrayCount.textContent = String(stats.totalQty);
    els.trayCountPill.textContent = stats.totalQty + " món";
    els.trayItemsSummary.textContent = stats.labels.slice(0, 3).join(", ") + (stats.labels.length > 3 ? "..." : "");
    els.trayTotalAmount.textContent = formatVnd(stats.totalPrice);
  }

  function getTrayQtyForFood(foodId) {
    return state.tray
      .filter(function (i) { return i.foodId === foodId; })
      .reduce(function (sum, i) { return sum + i.qty; }, 0);
  }

  // --------------------------------------------------------------------------
  // RENDER CATEGORIES & MENU GRID
  // --------------------------------------------------------------------------
  function renderCategories() {
    els.categoryPills.innerHTML = CFG.categories
      .map(function (cat) {
        const active = cat.id === state.category ? " is-active" : "";
        return (
          '<button class="pill' +
          active +
          '" type="button" role="tab" aria-selected="' +
          (cat.id === state.category ? "true" : "false") +
          '" data-category="' +
          escapeHtml(cat.id) +
          '">' +
          "<span>" +
          escapeHtml(cat.emoji) +
          "</span>" +
          "<span>" +
          escapeHtml(cat.label) +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function getFilteredFoods() {
    const query = QR.stripVietnameseDiacritics(state.search).toLowerCase().trim();
    let list = CFG.foods.filter(function (item) {
      if (state.category !== "all" && item.category !== state.category) {
        return false;
      }
      if (!query) return true;
      const haystack = QR.stripVietnameseDiacritics(
        item.name + " " + item.description + " " + (item.badge || "")
      ).toLowerCase();
      return haystack.includes(query);
    });

    if (state.sort === "price-asc") {
      list = list.slice().sort(function (a, b) { return a.price - b.price; });
    } else if (state.sort === "price-desc") {
      list = list.slice().sort(function (a, b) { return b.price - a.price; });
    }
    return list;
  }

  function renderFoods() {
    const list = getFilteredFoods();

    if (list.length === 0) {
      els.foodGrid.innerHTML =
        '<div class="empty-state">' +
        '<p style="font-size: 28px; margin: 0 0 8px;">🍽️</p>' +
        "<strong>Không tìm thấy món nào khớp từ khóa rồi!</strong>" +
        '<p style="margin: 6px 0 14px;">Thử xóa từ khóa hoặc chọn danh mục "Tất cả" để xem full thực đơn nhé.</p>' +
        '<button class="btn btn--soft btn--sm" type="button" id="empty-reset-filter">↺ Hiện tất cả món</button>' +
        "</div>";
      const resetBtn = $("empty-reset-filter");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          state.category = "all";
          state.search = "";
          els.searchInput.value = "";
          renderCategories();
          renderFoods();
        });
      }
      return;
    }

    els.foodGrid.innerHTML = list
      .map(function (food) {
        const badgeHtml = food.badge
          ? '<span class="food-card__badge">' + escapeHtml(food.badge) + "</span>"
          : "";
        const inTrayQty = getTrayQtyForFood(food.id);
        const addBtnClass = inTrayQty > 0 ? "tray-add-btn is-in-tray" : "tray-add-btn";
        const addBtnLabel = inTrayQty > 0 ? "+ Ghép (" + inTrayQty + ")" : "+ Ghép mâm";
        const optCount = food.options && food.options.length > 1
          ? '<span class="food-card__opt-hint">' + food.options.length + " lựa chọn</span>"
          : "";

        return (
          '<article class="food-card" data-food-id="' +
          escapeHtml(food.id) +
          '" tabindex="0" role="button" aria-label="Mời ' +
          escapeHtml(food.name) +
          " giá " +
          formatVnd(food.price) +
          '">' +
          '<div class="food-card__media">' +
          '<img class="food-card__img" src="' +
          escapeHtml(food.image) +
          '" alt="' +
          escapeHtml(food.name) +
          '" loading="lazy" decoding="async" />' +
          badgeHtml +
          '<span class="food-card__price">' +
          formatVnd(food.price) +
          "</span>" +
          "</div>" +
          '<div class="food-card__body">' +
          '<div class="food-card__title-row">' +
          '<h3 class="food-card__title"><span>' +
          escapeHtml(food.emoji || "🍽️") +
          "</span><span>" +
          escapeHtml(food.name) +
          "</span></h3>" +
          optCount +
          "</div>" +
          '<p class="food-card__desc">' +
          escapeHtml(food.description) +
          "</p>" +
          '<div class="food-card__cta">' +
          '<span class="food-card__cta-main">Mời món · Tạo QR →</span>' +
          '<button class="' +
          addBtnClass +
          '" type="button" data-add-tray="' +
          escapeHtml(food.id) +
          '">' +
          addBtnLabel +
          "</button>" +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    const imgs = els.foodGrid.querySelectorAll(".food-card__img");
    imgs.forEach(function (img, idx) {
      const food = list[idx];
      img.addEventListener("error", function () {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = "1";
        img.src = makeFallbackSvgDataUri(food.emoji, food.name);
      });
    });
  }

  // --------------------------------------------------------------------------
  // TÍNH SỐ TIỀN & LỜI NHẮN TỰ ĐỘNG TỪ CÁC OPTION MÓN ĂN
  // --------------------------------------------------------------------------
  function computeSelectionSummary() {
    if (state.modalMode === "tray") {
      const stats = getTrayStats();
      return {
        amount: stats.totalPrice,
        breakdownText: stats.labels.join(" + ") || "Chưa có món",
        dishTitle: "Mâm " + stats.totalQty + " món ngon",
        emoji: "🍽️",
        slug: "mam-" + stats.totalQty + "-mon"
      };
    }

    const food = state.activeFood;
    if (!food) {
      return { amount: 0, breakdownText: "", dishTitle: "", emoji: "🍜", slug: "mon" };
    }
    const opt = getOption(food, state.activeOptionId);
    const total = opt.price * state.qty;
    return {
      amount: total,
      breakdownText: state.qty + " × " + opt.label + " (" + formatVnd(opt.price) + ")",
      dishTitle: state.qty > 1 ? state.qty + "× " + food.name : food.name,
      emoji: food.emoji || "🍜",
      slug: food.id + "-" + opt.id
    };
  }

  function composeDefaultMessage() {
    const prefix = CFG.momo.messagePrefix ? CFG.momo.messagePrefix + " " : "";
    const sender = state.senderName.trim();
    const senderSuffix = sender ? " - tu " + sender : "";

    if (state.modalMode === "tray") {
      const parts = state.tray
        .map(function (entry) {
          const food = findFoodById(entry.foodId);
          if (!food) return "";
          const name = food.shortName || QR.stripVietnameseDiacritics(food.name);
          return entry.qty + " " + name;
        })
        .filter(Boolean);
      return prefix + "Moi " + parts.join(" - ") + senderSuffix;
    }

    const food = state.activeFood;
    if (!food) return prefix + "Moi mot bua ngon" + senderSuffix;

    const opt = getOption(food, state.activeOptionId);
    const optPhrase = opt && opt.msg ? opt.msg : (food.shortName || food.name);
    return prefix + "Moi " + state.qty + " " + optPhrase + senderSuffix;
  }

  function updateQrDisplay() {
    const summary = computeSelectionSummary();
    const amount = summary.amount;
    state.lastAmount = amount;

    els.totalBreakdownText.textContent = summary.breakdownText;
    els.totalLockedPrice.textContent = formatVnd(amount);

    const maxLen = state.qrMode === "vietqr" ? 50 : 80;
    const effectiveMsg = QR.sanitizeMessage(state.message.trim(), {
      asciiOnly:
        state.qrMode === "vietqr" || Boolean(CFG.momo.stripDiacriticsForMomoNative),
      maxLength: maxLen
    });

    state.lastFormattedMessage = effectiveMsg;
    els.msgCharCount.textContent = effectiveMsg.length + "/" + maxLen;

    let payload = "";
    try {
      if (state.qrMode === "vietqr" && hasValidVietQr) {
        payload = QR.buildEmvDynamicPayload({
          baseQr: CFG.momo.vietQrBase,
          amount: amount,
          message: effectiveMsg
        });
      } else {
        payload = QR.buildMomoNativePayload({
          phone: CFG.momo.phone,
          name: CFG.momo.accountName,
          amount: amount,
          message: effectiveMsg,
          stripDiacritics: CFG.momo.stripDiacriticsForMomoNative
        });
      }
    } catch (err) {
      console.error(err);
      showToast("Lỗi tạo mã QR: " + err.message);
      return;
    }

    state.lastPayload = payload;

    const canvasSize =
      window.innerWidth < 480
        ? Math.max(180, Math.min(240, window.innerWidth - 116))
        : 256;
    QR.renderQrToCanvas(els.qrCanvas, payload, {
      size: canvasSize,
      quietZone: 3,
      fgColor: "#1F1713",
      accentColor: "#A50064",
      bgColor: "#FFFFFF",
      eccLevel: "M"
    });

    els.qrAmountDisplay.textContent = formatVnd(amount);
    els.qrMessageDisplay.textContent = effectiveMsg
      ? "Lời nhắn: " + effectiveMsg
      : "(Không có lời nhắn)";
    els.qrRawPreview.textContent = payload;

    els.btnOpenMomo.href = QR.buildMomoDeepLink({
      phone: CFG.momo.phone,
      momoMeLink: CFG.momo.momoMeLink,
      amount: amount
    });

    if (hasValidVietQr && hasPhone) {
      els.qrModeSwitch.hidden = false;
      els.modeBtnVietqr.classList.toggle("is-active", state.qrMode === "vietqr");
      els.modeBtnMomo.classList.toggle("is-active", state.qrMode === "momo_native");
    } else {
      els.qrModeSwitch.hidden = true;
    }

    els.qrModeNote.textContent =
      state.qrMode === "vietqr"
        ? "QR Đa năng: Quét bằng MoMo & mọi app Ngân hàng (tự điền sẵn số tiền ủng hộ)"
        : "QR MoMo: Mở app MoMo → Quét mã (tự điền sẵn số tiền ủng hộ & lời nhắn)";

    els.qtyChips.querySelectorAll(".chip").forEach(function (btn) {
      btn.classList.toggle("is-active", Number(btn.dataset.qty) === state.qty);
    });
  }

  // --------------------------------------------------------------------------
  // RENDER MODAL CONTROLS (VARIANTS & TRAY LIST)
  // --------------------------------------------------------------------------
  function renderVariantOptions() {
    const food = state.activeFood;
    if (!food || !food.options || food.options.length <= 1) {
      els.variantField.hidden = true;
      return;
    }

    els.variantField.hidden = false;
    els.variantOptions.innerHTML = food.options
      .map(function (opt) {
        const isActive = opt.id === state.activeOptionId;
        return (
          '<button class="variant-btn' +
          (isActive ? " is-active" : "") +
          '" type="button" data-variant-id="' +
          escapeHtml(opt.id) +
          '">' +
          '<span class="variant-btn__label">' +
          escapeHtml(opt.label) +
          "</span>" +
          '<span class="variant-btn__price">' +
          formatVnd(opt.price) +
          "</span>" +
          "</button>"
        );
      })
      .join("");

    const activeOpt = getOption(food, state.activeOptionId);
    els.unitPriceHint.textContent = formatVnd(activeOpt.price) + " / phần";
  }

  function renderModalTrayList() {
    els.modalTrayList.innerHTML = state.tray
      .map(function (entry, index) {
        const food = findFoodById(entry.foodId);
        if (!food) return "";
        const opt = getOption(food, entry.optionId);
        const lineTotal = opt.price * entry.qty;
        return (
          '<div class="tray-modal-item">' +
          '<div class="tray-modal-item__info">' +
          '<div class="tray-modal-item__name">' +
          escapeHtml(food.emoji + " " + food.name) +
          "</div>" +
          '<div class="tray-modal-item__sub">' +
          escapeHtml(opt.label) +
          " · " +
          formatVnd(lineTotal) +
          "</div>" +
          "</div>" +
          '<div class="stepper stepper--sm">' +
          '<button class="stepper__btn" type="button" data-tray-delta="-1" data-tray-index="' +
          index +
          '" aria-label="Giảm">−</button>' +
          '<span class="stepper__val">' +
          entry.qty +
          "</span>" +
          '<button class="stepper__btn" type="button" data-tray-delta="1" data-tray-index="' +
          index +
          '" aria-label="Tăng">+</button>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  // --------------------------------------------------------------------------
  // OPEN / CLOSE MODAL
  // --------------------------------------------------------------------------
  function openFoodModal(food) {
    state.modalMode = "single";
    state.activeFood = food;
    const defOpt = getDefaultOption(food);
    state.activeOptionId = defOpt.id;
    state.qty = 1;
    state.customMessageTouched = false;
    state.message = composeDefaultMessage();

    els.modalThumbWrap.innerHTML =
      '<img src="' +
      escapeHtml(food.image) +
      '" alt="' +
      escapeHtml(food.name) +
      '" style="width:100%;height:100%;object-fit:cover;border-radius:11px;"/>';
    const thumbImg = els.modalThumbWrap.querySelector("img");
    if (thumbImg) {
      thumbImg.addEventListener("error", function () {
        els.modalThumbWrap.textContent = food.emoji || "🍜";
      });
    }

    els.modalDishTitle.textContent = (food.emoji ? food.emoji + " " : "") + food.name;
    els.modalDishSubtitle.textContent = food.description;

    els.singleDishControls.hidden = false;
    els.trayItemsControls.hidden = true;
    els.qtyValue.textContent = "1";
    els.inputMessage.value = state.message;
    els.thanksBox.classList.remove("is-visible");

    renderVariantOptions();
    showModal();
  }

  function openTrayModal() {
    if (state.tray.length === 0) return;
    state.modalMode = "tray";
    state.activeFood = null;
    state.customMessageTouched = false;
    state.message = composeDefaultMessage();

    els.modalThumbWrap.textContent = "🍽️";
    els.modalDishTitle.textContent = "🍽️ Mâm món ăn bạn đã chọn";
    els.modalDishSubtitle.textContent = "Mức ủng hộ tự động cộng theo các món tượng trưng trong mâm";

    els.singleDishControls.hidden = true;
    els.trayItemsControls.hidden = false;
    els.inputMessage.value = state.message;
    els.thanksBox.classList.remove("is-visible");

    renderModalTrayList();
    showModal();
  }

  function syncBodyScrollLock() {
    const qrOpen = els.modalBackdrop && els.modalBackdrop.classList.contains("is-open");
    const legalOpen = els.legalModalBackdrop && els.legalModalBackdrop.classList.contains("is-open");
    document.body.style.overflow = qrOpen || legalOpen ? "hidden" : "";
  }

  function showModal() {
    updateQrDisplay();
    els.modalBackdrop.classList.add("is-open");
    els.modalBackdrop.setAttribute("aria-hidden", "false");
    syncBodyScrollLock();
    els.modalCloseBtn.focus();
  }

  function closeModal() {
    els.modalBackdrop.classList.remove("is-open");
    els.modalBackdrop.setAttribute("aria-hidden", "true");
    syncBodyScrollLock();
  }

  function openLegalModal() {
    if (!els.legalModalBackdrop) return;
    els.legalModalBackdrop.classList.add("is-open");
    els.legalModalBackdrop.setAttribute("aria-hidden", "false");
    syncBodyScrollLock();
    if (els.legalModalCloseBtn) els.legalModalCloseBtn.focus();
  }

  function closeLegalModal() {
    if (!els.legalModalBackdrop) return;
    els.legalModalBackdrop.classList.remove("is-open");
    els.legalModalBackdrop.setAttribute("aria-hidden", "true");
    syncBodyScrollLock();
    if (els.modalBackdrop && els.modalBackdrop.classList.contains("is-open")) {
      els.modalCloseBtn.focus();
    }
  }

  // --------------------------------------------------------------------------
  // RANDOM DISH, DOWNLOAD PNG, CONFETTI
  // --------------------------------------------------------------------------
  function pickRandomDish() {
    const foods = CFG.foods;
    if (!foods || foods.length === 0) return;
    const chosen = foods[Math.floor(Math.random() * foods.length)];
    showToast("🎲 Vũ trụ chọn giúp bạn: " + chosen.emoji + " " + chosen.name + " (" + formatVnd(chosen.price) + ")!");
    openFoodModal(chosen);
  }

  function downloadStyledQr() {
    if (!state.lastPayload) return;
    const summary = computeSelectionSummary();
    const modeLabel =
      state.qrMode === "vietqr"
        ? "QR Đa năng · Quét bằng MoMo & app Ngân hàng"
        : "Quét bằng app Ví MoMo";

    const dataUrl = QR.exportStyledQrCardDataUrl({
      payload: state.lastPayload,
      brandName: CFG.site.brandName,
      domain: CFG.site.domain,
      dishName: summary.dishTitle,
      emoji: summary.emoji,
      formattedAmount: formatVnd(summary.amount),
      message: state.lastFormattedMessage,
      receiverName: CFG.momo.accountName,
      phone: hasPhone ? cleanMomoPhone : vietQrChannelLabel,
      modeLabel: modeLabel
    });

    const link = document.createElement("a");
    link.download = "anxin-momo-qr-" + summary.slug + "-" + summary.amount + ".png";
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast("⬇️ Đã tải ảnh QR! Bạn có thể chọn ảnh này trong mục Quét mã của MoMo.");
  }

  let confettiRaf = null;
  function launchConfetti() {
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#D82D8B", "#A50064", "#FF6B2C", "#FFD166", "#22C55E", "#38BDF8"];
    const pieces = Array.from({ length: 110 }, function () {
      return {
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 140,
        w: 7 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 3.5 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: colors[Math.floor(Math.random() * colors.length)]
      };
    });

    let frame = 0;
    cancelAnimationFrame(confettiRaf);

    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.rot += p.vrot;
        if (p.y < canvas.height + 40) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      frame++;
      if (alive && frame < 190) {
        confettiRaf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    tick();
  }

  function triggerCelebration() {
    launchConfetti();
    const note =
      (state.modalMode === "single" && state.activeFood && state.activeFood.thankYouNote) ||
      CFG.site.celebrationFallback;
    const senderGreet = state.senderName.trim()
      ? "Cảm ơn " + state.senderName.trim() + "! "
      : "";
    els.thanksBox.textContent = senderGreet + note;
    els.thanksBox.classList.add("is-visible");
    showToast("❤️ Đa tạ đại gia đã mời một bữa siêu ngon!");
  }

  // --------------------------------------------------------------------------
  // EVENT BINDINGS
  // --------------------------------------------------------------------------
  function setQuantity(nextQty) {
    if (!state.activeFood) return;
    state.qty = Math.max(1, Math.min(99, Math.round(nextQty)));
    els.qtyValue.textContent = String(state.qty);
    if (!state.customMessageTouched) {
      state.message = composeDefaultMessage();
      els.inputMessage.value = state.message;
    }
    updateQrDisplay();
  }

  function bindEvents() {
    els.categoryPills.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-category]");
      if (!btn) return;
      state.category = btn.dataset.category;
      renderCategories();
      renderFoods();
    });

    els.searchInput.addEventListener("input", function () {
      state.search = els.searchInput.value;
      renderFoods();
    });

    els.sortSelect.addEventListener("change", function () {
      state.sort = els.sortSelect.value;
      renderFoods();
    });

    // Click món ăn hoặc nút "+ Ghép mâm"
    els.foodGrid.addEventListener("click", function (e) {
      const addBtn = e.target.closest("[data-add-tray]");
      if (addBtn) {
        e.stopPropagation();
        addToTray(addBtn.dataset.addTray);
        return;
      }
      const card = e.target.closest("[data-food-id]");
      if (!card) return;
      const food = findFoodById(card.dataset.foodId);
      if (food) openFoodModal(food);
    });

    // Hỗ trợ bàn phím Enter / Space cho thẻ món ăn
    els.foodGrid.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target.closest("[data-add-tray]")) return;
      const card = e.target.closest("[data-food-id]");
      if (!card) return;
      e.preventDefault();
      const food = findFoodById(card.dataset.foodId);
      if (food) openFoodModal(food);
    });

    els.btnRandomDish.addEventListener("click", pickRandomDish);
    els.heroRandomBtn.addEventListener("click", pickRandomDish);
    els.btnHeaderTray.addEventListener("click", openTrayModal);
    els.btnCheckoutTray.addEventListener("click", openTrayModal);
    els.btnClearTray.addEventListener("click", clearTray);

    els.btnCopyOwnerPhone.addEventListener("click", function () {
      copyToClipboard(QR.sanitizePhone(CFG.momo.phone), "📋 Đã copy SĐT MoMo!");
    });

    if (els.btnCopyContactEmail) {
      els.btnCopyContactEmail.addEventListener("click", function () {
        const email = CFG.site.contactEmail || "cthanhloi2705@gmail.com";
        copyToClipboard(email, "📋 Đã copy email liên hệ!");
      });
    }

    // Legal modal triggers
    document.addEventListener("click", function (e) {
      const trigger = e.target.closest("[data-open-legal]");
      if (!trigger) return;
      e.preventDefault();
      openLegalModal();
    });

    if (els.legalModalCloseBtn) {
      els.legalModalCloseBtn.addEventListener("click", closeLegalModal);
    }
    if (els.legalModalBackdrop) {
      els.legalModalBackdrop.addEventListener("click", function (e) {
        if (e.target === els.legalModalBackdrop) closeLegalModal();
      });
    }

    // Modal close
    els.modalCloseBtn.addEventListener("click", closeModal);
    els.modalBackdrop.addEventListener("click", function (e) {
      if (e.target === els.modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (els.legalModalBackdrop && els.legalModalBackdrop.classList.contains("is-open")) {
        closeLegalModal();
      } else if (els.modalBackdrop.classList.contains("is-open")) {
        closeModal();
      }
    });

    // Chọn option/size món ăn trong modal
    els.variantOptions.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-variant-id]");
      if (!btn || !state.activeFood) return;
      state.activeOptionId = btn.dataset.variantId;
      renderVariantOptions();
      if (!state.customMessageTouched) {
        state.message = composeDefaultMessage();
        els.inputMessage.value = state.message;
      }
      updateQrDisplay();
    });

    // Số lượng cho 1 món
    els.qtyMinus.addEventListener("click", function () { setQuantity(state.qty - 1); });
    els.qtyPlus.addEventListener("click", function () { setQuantity(state.qty + 1); });
    els.qtyChips.addEventListener("click", function (e) {
      const chip = e.target.closest("[data-qty]");
      if (chip) setQuantity(Number(chip.dataset.qty));
    });

    // Chỉnh số lượng từng món trong mâm
    els.modalTrayList.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-tray-delta]");
      if (!btn) return;
      updateTrayItemQty(Number(btn.dataset.trayIndex), Number(btn.dataset.trayDelta));
    });

    // Sender name & message
    els.inputSender.addEventListener("input", function () {
      state.senderName = els.inputSender.value;
      if (!state.customMessageTouched) {
        state.message = composeDefaultMessage();
        els.inputMessage.value = state.message;
      }
      updateQrDisplay();
    });

    els.inputMessage.addEventListener("input", function () {
      state.customMessageTouched = true;
      state.message = els.inputMessage.value;
      updateQrDisplay();
    });

    // Switch QR mode
    els.qrModeSwitch.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      state.qrMode = btn.dataset.mode;
      updateQrDisplay();
    });

    els.btnCopyPhone.addEventListener("click", function () {
      copyToClipboard(QR.sanitizePhone(CFG.momo.phone), "📋 Đã copy SĐT MoMo!");
    });
    els.btnCopyMsg.addEventListener("click", function () {
      copyToClipboard(state.lastFormattedMessage, "📋 Đã copy lời nhắn chuyển khoản!");
    });
    els.btnDownloadQr.addEventListener("click", downloadStyledQr);
    els.btnCelebrate.addEventListener("click", triggerCelebration);

    let resizeTimer = null;
    window.addEventListener("resize", function () {
      if (!els.modalBackdrop.classList.contains("is-open")) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(updateQrDisplay, 120);
    });
  }

  // Khởi chạy
  hydrateSite();
  renderCategories();
  renderFoods();
  syncTrayUi();
  bindEvents();
})();

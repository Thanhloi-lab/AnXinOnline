/**
 * ============================================================================
 * CẤU HÌNH THỰC ĐƠN & TỰ ĐỘNG NẠP BIẾN TỪ `.env` (qua `env-config.js`)
 * ============================================================================
 * - Thông tin ví MoMo & thương hiệu được nạp tự động từ file `.env` (chạy
 *   `npm run dev` để tự nạp khi F5, hoặc `npm run build` trước khi deploy).
 * - Danh sách món ăn & các option (size/topping/giá) chỉnh ngay trong `foods`.
 */

(function (global) {
  "use strict";

  const ENV = global.ANXIN_ENV || {};

  function envStr(key, fallback) {
    const val = ENV[key];
    return val !== undefined && String(val).trim() !== ""
      ? String(val).trim()
      : fallback;
  }

  function envBool(key, fallback) {
    const val = ENV[key];
    if (val === undefined || val === "") return fallback;
    return /^(1|true|yes|on)$/i.test(String(val).trim());
  }

  global.ANXIN_CONFIG = {
    // ------------------------------------------------------------------------
    // 1. THÔNG TIN VÍ MOMO (mặc định đã gắn QR Đa năng MoMo; ghi đè được qua `.env`)
    // ------------------------------------------------------------------------
    momo: {
      phone: envStr("MOMO_PHONE", ""),
      accountName: envStr("MOMO_ACCOUNT_NAME", "CAO THANH LOI"),
      momoMeLink: envStr("MOMO_ME_LINK", ""),
      vietQrBase: envStr(
        "MOMO_VIETQR_BASE",
        "00020101021138630010A000000727013300069710250119PSP26054124000004900208QRIBFTTA53037045802VN62190515MOMOW2W557385616304CE5C"
      ),
      defaultMode: envStr("MOMO_DEFAULT_MODE", "vietqr"),
      messagePrefix: envStr("MOMO_MESSAGE_PREFIX", "AnXin"),
      stripDiacriticsForMomoNative: envBool("MOMO_STRIP_DIACRITICS", false)
    },

    // ------------------------------------------------------------------------
    // 2. THÔNG TIN TRANG CHỦ (có thể ghi đè qua `.env`)
    // ------------------------------------------------------------------------
    site: {
      domain: envStr("SITE_DOMAIN", "anxin.online"),
      brandName: envStr("SITE_BRAND_NAME", "Ăn Xin Online"),
      tagline: envStr("SITE_TAGLINE", "Trang ủng hộ cá nhân vui vẻ · Không bán hàng, không từ thiện"),
      statusBadge: envStr("SITE_STATUS_BADGE", "Đang hơi đói bụng 🍜"),
      headline: envStr(
        "SITE_HEADLINE",
        "Nuôi tôi một bữa — chọn món bạn thích, quét MoMo là xong!"
      ),
      bio: envStr(
        "SITE_BIO",
        "Chào bạn ghé thăm trang ủng hộ cá nhân của Cao Thành Lợi tại anxin.online! Chọn một món ăn tượng trưng hoặc ghép mâm bên dưới để tạo nhanh mã QR MoMo / VietQR điền sẵn số tiền và lời nhắn — hoàn toàn tự nguyện, không bán hay giao đồ ăn."
      ),
      ownerAvatar: envStr("SITE_OWNER_AVATAR", "🥺"),
      ownerDisplayName: envStr("SITE_OWNER_NAME", "CAO THÀNH LỢI"),
      ownerRole: envStr("SITE_OWNER_ROLE", "Đam mê đồ ăn ngon · Trang ủng hộ cá nhân"),
      contactEmail: envStr("SITE_CONTACT_EMAIL", "cthanhloi2705@gmail.com"),
      celebrationFallback:
        "Đa tạ tấm lòng của bạn! Chủ trang xin cảm ơn rất nhiều và đi nạp năng lượng ngay đây ❤️"
    },

    // ------------------------------------------------------------------------
    // 3. DANH MỤC MÓN ĂN
    // ------------------------------------------------------------------------
    categories: [
      { id: "all", label: "Tất cả", emoji: "🍽️" },
      { id: "drinks", label: "Đồ uống", emoji: "🧋" },
      { id: "snacks", label: "Ăn nhanh", emoji: "🥖" },
      { id: "mains", label: "Món chính", emoji: "🍜" },
      { id: "vip", label: "Sang chảnh", emoji: "🦞" }
    ],

    // ------------------------------------------------------------------------
    // 4. THỰC ĐƠN MÓN ĂN & CÁC OPTION GIÁ CỐ ĐỊNH
    //    - Mỗi món có giá mặc định `price` và danh sách `options` (tùy chọn).
    //    - Số tiền chuyển khoản trên QR MoMo sẽ tính chính xác theo option & số lượng.
    // ------------------------------------------------------------------------
    foods: [
      {
        id: "tra-da",
        name: "Trà đá vỉa hè",
        shortName: "tra da",
        category: "drinks",
        price: 5000,
        emoji: "🧊",
        badge: "Khởi động",
        image: "assets/foods/tra-da.jpg",
        description: "5 cành tình cảm bao la, giải khát qua cơn deadline trưa nắng.",
        defaultMessage: "Moi 1 ly tra da giai khat",
        thankYouNote: "Mát lạnh tới tận tâm can! 5 cành mà tình cảm ngang 5 triệu 🧊❤️",
        options: [
          { id: "ly", label: "Ly thường", price: 5000, msg: "ly tra da" },
          { id: "ca", label: "Ca lớn đầy đá", price: 10000, msg: "ca tra da lon" }
        ]
      },
      {
        id: "xoi-man",
        name: "Xôi mặn sáng sớm",
        shortName: "xoi man",
        category: "snacks",
        price: 20000,
        emoji: "🍳",
        badge: "Chắc bụng",
        image: "assets/foods/xoi-man.jpg",
        description: "Full chả lụa, ruốc, trứng ốp la – cứu đói buổi sáng để không lả người.",
        defaultMessage: "Moi 1 hop xoi man an sang",
        thankYouNote: "Cảm ơn bạn đã cứu đói bữa sáng! Năng lượng đầy bình 100% 🍳✨",
        options: [
          { id: "thuong", label: "Hộp thường", price: 20000, msg: "hop xoi man" },
          { id: "full", label: "Thêm trứng + chả", price: 30000, msg: "hop xoi man full topping" }
        ]
      },
      {
        id: "banh-mi",
        name: "Bánh mì thịt đặc biệt",
        shortName: "banh mi",
        category: "snacks",
        price: 25000,
        emoji: "🥖",
        badge: "Quốc dân",
        image: "assets/foods/banh-mi.jpg",
        description: "Vỏ giòn rụm, đầy ắp pate, thịt nguội, rau thơm và chút ớt cay tê.",
        defaultMessage: "Moi 1 o banh mi thit dac biet",
        thankYouNote: "Ổ bánh mì thơm nức mũi! Đa tạ đại gia đã tài trợ 🥖🔥",
        options: [
          { id: "thuong", label: "Ổ đầy đủ", price: 25000, msg: "o banh mi thit" },
          { id: "dac-biet", label: "Đặc biệt 2 trứng", price: 35000, msg: "o banh mi dac biet" }
        ]
      },
      {
        id: "ca-phe-sua-da",
        name: "Cà phê sữa đá Sài Gòn",
        shortName: "ca phe sua da",
        category: "drinks",
        price: 35000,
        emoji: "☕",
        badge: "Hồi mana",
        image: "assets/foods/ca-phe-sua-da.jpg",
        description: "Thuốc hồi sinh tinh thần buổi sáng, uống một ngụm tỉnh táo tới chiều.",
        defaultMessage: "Moi 1 ly ca phe sua da tinh tao",
        thankYouNote: "Cà phê vào là mắt sáng như đèn pha! Cảm ơn bạn nhiều nha ☕⚡",
        options: [
          { id: "size-m", label: "Size M chuẩn vị", price: 35000, msg: "ly ca phe sua da" },
          { id: "size-l", label: "Size L thêm shot", price: 45000, msg: "ly ca phe sua da size L" }
        ]
      },
      {
        id: "tra-sua",
        name: "Trà sữa trân châu",
        shortName: "tra sua",
        category: "drinks",
        price: 55000,
        emoji: "🧋",
        badge: "Gây nghiện",
        image: "assets/foods/tra-sua.jpg",
        description: "Full topping trân châu dẻo dai, 50% đường nhưng 100% yêu thương.",
        defaultMessage: "Moi 1 ly tra sua full topping",
        thankYouNote: "Ngọt ngào hết nước chấm! Uống ly trà sữa này đời nở hoa luôn 🧋💕",
        options: [
          { id: "size-m", label: "Size M trân châu", price: 45000, msg: "ly tra sua size M" },
          { id: "size-l", label: "Size L full topping", price: 55000, msg: "ly tra sua full topping" }
        ],
        defaultOptionId: "size-l"
      },
      {
        id: "pho-bo",
        name: "Phở bò tái chín",
        shortName: "pho bo",
        category: "mains",
        price: 60000,
        emoji: "🍜",
        badge: "Best Seller",
        image: "assets/foods/pho-bo.jpg",
        description: "Tô phở nóng hổi, nước dùng hầm xương đậm đà, thêm chút chanh ớt.",
        defaultMessage: "Moi 1 to pho bo tai chin",
        thankYouNote: "Húp miếng nước phở mà rưng rưng xúc động! Đa tạ bạn rất nhiều 🍜🥹",
        options: [
          { id: "thuong", label: "Tô tái chín", price: 60000, msg: "to pho bo tai chin" },
          { id: "dac-biet", label: "Tô đặc biệt + trứng chần", price: 75000, msg: "to pho bo dac biet" }
        ]
      },
      {
        id: "bun-cha",
        name: "Bún chả Hà Nội",
        shortName: "bun cha",
        category: "mains",
        price: 65000,
        emoji: "🥢",
        badge: "Thơm lừng",
        image: "assets/foods/bun-cha.jpg",
        description: "Chả nướng than hoa vàng ươm, nước mắm chua ngọt kèm nem cua bể.",
        defaultMessage: "Moi 1 suat bun cha Ha Noi",
        thankYouNote: "Thơm lừng cả xóm luôn rồi! Cảm ơn đại gia đã khao bún chả 🥢😋",
        options: [
          { id: "thuong", label: "Suất chuẩn", price: 65000, msg: "suat bun cha Ha Noi" },
          { id: "nem", label: "Suất + 2 nem cua bể", price: 85000, msg: "suat bun cha kem nem" }
        ]
      },
      {
        id: "com-tam",
        name: "Cơm tấm sườn bì chả",
        shortName: "com tam",
        category: "mains",
        price: 70000,
        emoji: "🍛",
        badge: "No tới tối",
        image: "assets/foods/com-tam.jpg",
        description: "Miếng sườn nướng cháy cạnh, ốp la lòng đào, rưới mỡ hành bóng bẩy.",
        defaultMessage: "Moi 1 dia com tam suon bi cha",
        thankYouNote: "Đĩa cơm tấm chất lượng quá trời! Ăn xong chắc ngủ ngon lắm đây 🍛❤️",
        options: [
          { id: "suon", label: "Sườn bì chả", price: 70000, msg: "dia com tam suon bi cha" },
          { id: "full", label: "Sườn bì chả + ốp la + canh", price: 85000, msg: "dia com tam dac biet" }
        ]
      },
      {
        id: "bun-bo-hue",
        name: "Bún bò Huế đặc biệt",
        shortName: "bun bo Hue",
        category: "mains",
        price: 75000,
        emoji: "🌶️",
        badge: "Đậm đà",
        image: "assets/foods/bun-bo-hue.jpg",
        description: "Đủ giò heo, nạm, chả cua – thơm mùi sả ruốc, cay nồng ấm bụng.",
        defaultMessage: "Moi 1 to bun bo Hue dac biet",
        thankYouNote: "Cay tê đầu lưỡi mà ấm áp trong tim! Đa tạ đại gia 🌶️🍜",
        options: [
          { id: "thuong", label: "Tô giò chả", price: 65000, msg: "to bun bo Hue" },
          { id: "dac-biet", label: "Tô đặc biệt full topping", price: 75000, msg: "to bun bo Hue dac biet" }
        ],
        defaultOptionId: "dac-biet"
      },
      {
        id: "bun-dau",
        name: "Bún đậu mắm tôm thập cẩm",
        shortName: "bun dau mam tom",
        category: "mains",
        price: 95000,
        emoji: "🍱",
        badge: "Full mẹt",
        image: "assets/foods/bun-dau.jpg",
        description: "Mẹt đầy đủ đậu rán giòn, thịt luộc, nem rán, chả cốm (tặng kèm kẹo cao su).",
        defaultMessage: "Moi 1 met bun dau mam tom",
        thankYouNote: "Mẹt bún đậu quá đỉnh! Chủ trang xin đánh chén sạch không chừa miếng nào 🍱😆",
        options: [
          { id: "1-nguoi", label: "Mẹt 1 người", price: 95000, msg: "met bun dau mam tom" },
          { id: "2-nguoi", label: "Mẹt lớn 2 người", price: 165000, msg: "met bun dau mam tom lon" }
        ]
      },
      {
        id: "lau-thai",
        name: "Lẩu Thái hải sản",
        shortName: "lau Thai",
        category: "vip",
        price: 249000,
        emoji: "🍲",
        badge: "Tài trợ bữa tối",
        image: "assets/foods/lau-thai.jpg",
        description: "Nồi lẩu chua cay nghi ngút khói, tôm mực tươi rói ấm lòng ngày mưa.",
        defaultMessage: "Tai tro 1 noi lau Thai hai san",
        thankYouNote: "Ái chà nồi lẩu quá xịn! Bạn chính thức là nhà tài trợ vàng hôm nay 🍲👑",
        options: [
          { id: "nho", label: "Nồi nhỏ (1-2 người)", price: 249000, msg: "noi lau Thai hai san" },
          { id: "lon", label: "Nồi lớn full hải sản", price: 399000, msg: "noi lau Thai full hai san" }
        ]
      },
      {
        id: "tom-hum",
        name: "Tôm hùm nướng phô mai",
        shortName: "tom hum",
        category: "vip",
        price: 500000,
        emoji: "🦞",
        badge: "Đại gia VIP",
        image: "assets/foods/tom-hum.jpg",
        description: "Đỉnh cao hào phóng! Mức ủng hộ tượng trưng cao nhất — chủ trang xin gửi ngàn lời cảm ơn chân thành.",
        defaultMessage: "Dai gia moi 1 phan tom hum nuong pho mai",
        thankYouNote: "TRỜI ĐẤT ƠI! ĐẠI GIA ĐÂY RỒI!! Xin nhận của chủ trang một lạy cảm tạ 🦞🏆🎉",
        options: [
          { id: "1-con", label: "1 phần nướng phô mai", price: 500000, msg: "phan tom hum nuong pho mai" },
          { id: "vip", label: "Set tiệc VIP 2 con", price: 950000, msg: "set tom hum VIP" }
        ]
      }
    ]
  };
})(window);

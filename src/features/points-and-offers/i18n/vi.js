export const vi = {
  pointsAndOffers: {
    pageTitle: "Quản lý Điểm thưởng và Ưu đãi",
    pageSubtitle:
      "Theo dõi số dư điểm thưởng, tích lũy điểm và đổi lấy các voucher học tập giá trị.",

    // Main Tabs
    tabs: {
      overview: "Tổng quan",
      exchange: "Đổi Voucher",
      vault: "Kho Voucher",
      history: "Lịch sử điểm",
    },

    // Banner
    banner: {
      currentPoints: "Số điểm hiện có",
      expiringNotice: "{{points}} điểm sẽ hết hạn vào {{date}}",
      redeemNow: "Đổi Voucher ngay",
      withinNext30Days: "trong 30 ngày tới",
    },

    // Guest CTA
    guest: {
      ctaTitle: "Đăng nhập để tích điểm & đổi ưu đãi",
      ctaDescription:
        "Tạo tài khoản CatSpeak để tích điểm từ việc học, đánh giá khóa học và đổi những voucher học phí hấp dẫn.",
      login: "Đăng nhập",
      register: "Đăng ký ngay",
      offersTitle: "Ưu đãi đang có",
    },

    // Guest Page (Hình 03)
    guestPage: {
      pointsUnit: "điểm",
      title: "Điểm thưởng và Ưu đãi",
      subtitle: "Tích điểm khi học và đổi lấy voucher học tập.",
      bannerTitle: "Học càng nhiều, ưu đãi càng lớn",
      bannerSubtitle: "Đăng nhập để bắt đầu tích điểm",
      login: "Đăng nhập",
      register: "Đăng ký",
      earningTitle: "Cách nhận điểm",
      reviewTitle: "Đánh giá khóa học",
      reviewSubtitle: "Sau mỗi lớp học kết thúc",
      referralTitle: "Giới thiệu bạn bè",
      referralSubtitle: "Bạn bè đăng ký thành công",
      milestoneTitle: "Hoàn thành lộ trình",
      milestoneSubtitle: "Hoàn thành toàn bộ khóa học",
      voucherSectionTitle: "Voucher có thể đổi",
      loadErrorTitle: "Chưa tải được ưu đãi",
      emptyVouchers: "Hiện chưa có ưu đãi đang áp dụng",
      notFoundTitle: "Không tìm thấy ưu đãi",
      notFoundDesc: "Ưu đãi này không tồn tại hoặc đã bị gỡ bỏ.",
      back: "Quay lại",
    },

    // Guest Login Prompt Modal
    guestLoginModal: {
      title: "Đăng nhập để đổi voucher",
      description: "Sau khi đăng nhập, bạn sẽ quay lại voucher này.",
      loginBtn: "Đăng nhập",
      registerBtn: "Đăng ký",
      laterBtn: "Để sau",
    },

    // Exchange Confirm / Ineligible Modal
    confirmModal: {
      ineligibleTitle: "Chưa đủ điều kiện đổi voucher",
      close: "Đóng",
      missingPoints: "Bạn còn thiếu {{points}} điểm.",
      titleWithName: "Đổi voucher {{name}}?",
      deductSummary:
        "Hệ thống trừ {{cost}} điểm. Số điểm còn lại sau khi đổi: {{remaining}}.",
      title: "Xác nhận đổi Voucher",
      cancel: "Hủy",
      voucherLabel: "Voucher",
      availablePoints: "Điểm hiện có",
      deductPoints: "Điểm cần trừ",
      remainingPoints: "Điểm còn lại",
      confirmBtn: "Xác nhận đổi",
    },

    // Overview Tab
    overview: {
      error: {
        loadTitle: "Không thể tải dữ liệu điểm thưởng",
        loadDesc:
          "Đã xảy ra lỗi khi tải thông tin điểm thưởng. Vui lòng thử lại.",
      },
      stats: {
        totalAccumulated: "Tổng điểm đã tích lũy",
        redeemed: "Đã đổi",
        expiringSoon: "Sắp hết hạn",
        expiringBefore: "trước {{date}}",
        pointsUnit: "điểm",
        pts: "pts",
      },
      earningMethods: {
        title: "Cách nhận điểm",
        review: {
          title: "Đánh giá khóa học",
          subtitle: "Sau mỗi lớp học kết thúc",
        },
        referral: {
          title: "Giới thiệu bạn bè",
          subtitle: "Bạn bè đăng ký thành công",
        },
        milestone: {
          title: "Hoàn thành lộ trình",
          subtitle: "Hoàn thành toàn bộ khóa học",
        },
        teacherReview: {
          title: "Đánh giá giảng viên",
          subtitle: "Sau mỗi lớp học kết thúc",
        },
      },
      recentActivities: {
        title: "Hoạt động gần đây",
        viewAll: "Xem tất cả",
        empty: "Chưa có hoạt động điểm nào gần đây.",
        earnedPoints: "Tích lũy điểm",
        spentPoints: "Sử dụng điểm",
        earnCompleted: "Tích lũy hoàn tất",
        redeemVoucher: "Đổi voucher",
        expiredPoints: "Điểm thưởng hết hạn",
        pointsExpired: "Điểm hết hạn",
      },
      readyToRedeem: {
        title: "Có thể đổi ngay",
        viewAll: "Xem tất cả",
        empty:
          "Chưa có voucher phù hợp với số điểm hiện có. Hãy tích thêm điểm nhé!",
      },
    },

    // Exchange Tab
    exchange: {
      error: {
        loadTitle: "Không thể tải danh sách voucher",
        loadDesc:
          "Đã xảy ra lỗi khi tải danh sách voucher. Vui lòng thử lại.",
      },
      searchPlaceholder: "Tìm kiếm voucher ưu đãi...",
      filterLabel: "Lọc:",
      categories: {
        all: "Tất cả",
        redeemable: "Có thể đổi ngay",
      },
      types: {
        all: "Tất cả các loại",
        percentage: "Giảm theo %",
        fixed: "Giảm số tiền",
      },
      empty: {
        title: "Không tìm thấy voucher phù hợp",
        subtitle:
          "Hãy thử tìm kiếm với từ khóa khác hoặc chuyển danh mục bộ lọc.",
      },
    },

    // Vault Tab
    vault: {
      error: {
        loadTitle: "Không thể tải kho voucher",
        loadDesc:
          "Đã xảy ra lỗi khi tải kho voucher của bạn. Vui lòng thử lại.",
      },
      subTabs: {
        unused: "Chưa dùng",
        used: "Đã dùng",
        expired: "Hết hạn",
      },
      empty: {
        title: "Chưa có voucher nào trong mục này",
        subtitle:
          "Bạn có thể tích lũy điểm thưởng qua các hoạt động học tập và đổi ngay những ưu đãi hấp dẫn.",
        exploreAction: "Khám phá kho ưu đãi",
      },
      item: {
        badgeUnused: "Chưa dùng",
        badgeUsed: "Đã dùng",
        badgeExpired: "Hết hạn",
        copyCode: "Sao chép mã",
        useNow: "Dùng ngay",
        copyTooltip: "Sao chép mã",
        usedDate: "Thời gian sử dụng: {{date}}",
        expiryDate: "HSD: {{date}}",
        voucherLabel: "Voucher",
        percentDiscountDesc: "Giảm {{percent}}% học phí khi thanh toán",
        fixedDiscountDesc: "Trừ trực tiếp {{amount}} đ vào hóa đơn",
      },
    },

    // History Tab
    history: {
      filters: {
        all: "Tất cả",
        earn: "Nhận điểm (+)",
        spend: "Sử dụng (-)",
      },
      table: {
        activity: "HOẠT ĐỘNG",
        time: "THỜI GIAN",
        points: "ĐIỂM",
      },
      pagination: {
        pageInfo: "Trang {{page}} (Hiển thị tối đa {{pageSize}} mục/trang)",
        prev: "Trước",
        next: "Sau",
      },
      empty: {
        title: "Không có lịch sử biến động điểm",
        subtitle:
          "Hoàn thành các khóa học hoặc tham gia hoạt động để kiếm điểm thưởng nhé!",
      },
    },

    // Voucher Card
    cards: {
      redeemNow: "Đổi ngay",
      redeemNowArrow: "Đổi ngay →",
      outOfStock: "Hết hàng",
      unavailable: "Không khả dụng",
      notEligible: "Chưa đủ điều kiện",
      needMorePoints: "Cần thêm {{points}} điểm",
      redeemDeadline: "Hạn đổi: {{date}}",
      validDays: "Hạn {{days}} ngày",
      validDaysFull: "Hạn sử dụng {{days}} ngày",
      valid30Days: "Hạn 30 ngày",
      valid30DaysShort: "HSD 30 ngày",
      stockRemaining: "Kho: {{stock}} lượt",
      percentDiscountBadge: "Giảm {{percent}}%",
      fixedDiscountBadge: "Giảm {{amount}}",
      defaultCondition: "Áp dụng khi thanh toán khóa học/lớp học",
      noExpiry: "Không giới hạn",
      expired: "Hết hạn",
      paused: "Tạm ngừng",
      redeemVoucher: "Đổi voucher",
      viewDetail: "Xem chi tiết",
    },

    // Modals
    modals: {
      confirm: {
        title: "Xác nhận đổi Voucher",
        prompt:
          "Bạn có chắc muốn dùng {{points}} điểm để đổi ưu đãi này không?",
        voucherLabel: "Voucher",
        availablePoints: "Điểm hiện có",
        deductPoints: "Điểm cần trừ",
        remainingPoints: "Điểm còn lại",
        cancel: "Hủy",
        confirmBtn: "Xác nhận đổi",
      },
      processing: {
        title: "Đang xử lý đổi voucher...",
        subtitle: "Vui lòng đợi trong giây lát và không đóng cửa sổ này",
      },
      success: {
        title: "Đổi Voucher thành công!",
        message: "Voucher {{title}} đã được thêm vào kho của bạn.",
        codeLabel: "MÃ VOUCHER",
        copyTooltip: "Sao chép mã",
        validUntil: "Hiệu lực đến: {{date}}",
        defaultExpiry: "30 ngày sau",
        viewVaultBtn: "Xem kho voucher của tôi",
        closeBtn: "Đóng",
      },
      error: {
        networkTitle: "Không thể kết nối",
        networkDesc:
          "Có lỗi kỹ thuật hoặc mất kết nối mạng. Điểm của bạn không bị trừ. Vui lòng thử lại sau.",
        errorCode: "Mã lỗi: {{code}}",
        retryBtn: "Thử lại",
        closeBtn: "Đóng",
        outOfStockTitle: "Ưu đãi vừa hết lượt",
        outOfStockDesc:
          "Rất tiếc, Voucher này đã hết lượt quy đổi trong khi bạn xác nhận! Điểm của bạn không bị trừ.",
        chooseAnotherBtn: "Chọn ưu đãi khác",
      },
    },

    // Toasts & Notifications
    toasts: {
      copySuccess: "Đã sao chép mã {{code}} vào bộ nhớ tạm!",
      copySuccessSimple: "Đã sao chép mã {{code}}!",
      redeemSuccess: "Đổi voucher thành công!",
      outOfStockError: "Voucher này đã hết lượt đổi!",
      needMorePointsError: "Bạn cần thêm {{points}} điểm để đổi voucher này!",
      cannotRedeemNow: "Không thể đổi voucher vào lúc này.",
      appliedVoucherInfo:
        "Đã chọn mã {{code}}. Bạn có thể áp dụng mã này khi thanh toán khóa học!",
      voucherExpired: "Voucher đã hết hạn sử dụng.",
      voucherPaused: "Voucher tạm thời ngừng đổi.",
      useVoucherGuide:
        "Bạn sẽ được chuyển đến danh sách khóa học — chọn khóa học và áp dụng mã khi thanh toán.",
    },

    // Offer Detail
    detail: {
      currencyFormat: "{{amount}} đ",
      status: {
        available: "Khả dụng",
        outOfStock: "Hết lượt",
        expired: "Hết hạn",
        paused: "Tạm ngừng",
      },
      reasons: {
        expired: "Ưu đãi đã hết hạn đổi",
        paused: "Ưu đãi hiện tạm ngừng áp dụng",
        outOfStock: "Ưu đãi đã hết lượt đổi",
        limitReached: "Đã đạt giới hạn ({{limit}} lượt)",
        notEligibleAudience:
          "Chỉ dành cho học viên mới (chưa từng đăng ký lớp học)",
        insufficientPoints: "Bạn còn thiếu {{points}} điểm.",
      },
      sections: {
        conditionsAndPeriod: "Điều kiện & Thời hạn",
        usageInstructions: "Hướng dẫn sử dụng",
      },
      fields: {
        audience: "Đối tượng áp dụng",
        redeemDeadline: "Hạn đổi",
        usageDeadline: "Hạn sử dụng",
        redemptionLimit: "Giới hạn lượt đổi",
        remainingStock: "Lượt còn lại",
        conditions: "Điều kiện áp dụng",
      },
      audienceAll: "Tất cả học viên CatSpeak",
      audienceNewUser: "Học viên mới (chưa từng đăng ký lớp học)",
      limitPerAccount: "Tối đa {{limit}} lượt / tài khoản",
      redeemedProgress: "Đã đổi: {{used}}/{{limit}}",
      stockCount: "{{count}} lượt",
      benefitPercent: "Giảm {{percent}}% học phí",
      benefitMaxCap: "(tối đa {{amount}})",
      benefitFixed: "Giảm trực tiếp {{amount}}",
      conditions: {
        sponsorCatSpeak: "Áp dụng cho CatSpeak",
        sponsorInstructor: "Áp dụng cho Giáo viên",
        minOrder: "Đơn tối thiểu {{amount}}",
        minLearners: "Áp dụng từ {{count}} học viên",
        onlyNewUser: "Chỉ dành cho học viên mới",
        notCombineOther: "Không kết hợp với ưu đãi khác",
        default: "Áp dụng theo quy định của ưu đãi.",
      },
      scopes: {
        all: "tất cả khóa học trên CatSpeak",
        specificCourses: "các khóa học được chỉ định trong ưu đãi",
        specificClasses: "các lớp học được chỉ định trong ưu đãi",
        specificInstructors: "các lớp học của giáo viên được chỉ định",
        internalCourses: "các khóa học nội bộ của CatSpeak",
        default: "các khóa học áp dụng theo quy định của ưu đãi",
      },
      instructions: {
        step1: "Dùng điểm để đổi ưu đãi trong mục Đổi điểm.",
        step2:
          "Mã voucher riêng chỉ hiển thị sau khi đổi điểm thành công và được lưu trong mục Voucher của tôi.",
        step3: "Nhập mã voucher khi thanh toán cho {{scope}}.",
        step4:
          "Mỗi mã voucher chỉ sử dụng một lần và không quy đổi thành tiền mặt.",
      },
      balanceSummary: "Điểm hiện có: {{available}} · Cần {{required}} {{unit}}",
      guestHint:
        "Đăng nhập để dùng điểm thưởng đổi ưu đãi này. Mã voucher chỉ hiển thị sau khi đổi thành công.",
    },
  },
}

export default vi

export const vi = {
  vouchers: {
    pageTitle: "Quản lý ưu đãi & voucher",
    pageSubtitle:
      "Tạo và quản lý các chương trình ưu đãi, mã giảm giá cho các khóa học và lớp học của bạn.",
    createNew: "Tạo voucher mới",
    searchPlaceholder: "Tìm theo mã voucher hoặc tiêu đề...",
    allDiscountTypes: "Tất cả loại",
    allStatuses: "Tất cả trạng thái",
    validityFilter: "Thời gian hiệu lực",
    validityOptions: {
      all: "Tất cả thời gian",
      upcoming: "Sắp diễn ra",
      active: "Đang hiệu lực",
      expired: "Đã hết hạn",
      never_expired: "Không giới hạn",
    },
    scopeFilter: "Phạm vi",
    scopeFilterOptions: {
      all: "Tất cả phạm vi",
      All: "Tất cả khóa học của tôi",
      SpecificCourses: "Khóa học cụ thể",
      SpecificClasses: "Lớp học cụ thể",
    },
    allMyCourses: "Tất cả khóa học của tôi",
    noLinkedTargets: "Chưa liên kết",
    catSpeakReadOnly: "CatSpeak (Chỉ xem)",
    sponsor: {
      catSpeak: "CatSpeak",
      instructor: "Giáo viên",
    },
    percentDiscount: "Giảm theo %",
    fixedDiscount: "Giảm số tiền cố định",
    emptyTitle: "Chưa có voucher nào",
    emptySubtitle: "Bạn chưa tạo mã voucher nào phù hợp với bộ lọc hiện tại.",
    emptyAction: "Tạo voucher đầu tiên",
    back: "Quay lại",
    loading: "Đang tải thông tin voucher...",
    loadingList: "Đang tải danh sách ưu đãi...",
    notFound: "Không tìm thấy thông tin voucher",
    notFoundDesc: "Voucher không tồn tại hoặc bạn không có quyền truy cập.",
    editDraftOnly:
      "Voucher này đã được gửi hoặc đang hoạt động nên không thể chỉnh sửa. Bạn chỉ có thể chỉnh sửa voucher ở trạng thái Bản nháp hoặc Bị từ chối.",
    editUsedBlocked:
      "Voucher này đã được sử dụng nên không thể chỉnh sửa. Bạn chỉ có thể chỉnh sửa voucher chưa có lượt sử dụng nào.",
    cannotEdit: "Không thể chỉnh sửa voucher",
    tabBannerRate:
      "Voucher do bạn tạo sẽ được trừ vào doanh thu của bạn. Nền tảng vẫn thu {{rate}} trên học phí gốc.",
    createVoucher: "Tạo voucher mới",

    // KPI Cards
    stats: {
      total: "Tổng voucher",
      active: "Đang hoạt động",
      draft: "Bản nháp",
      pending: "Chờ duyệt / Chờ cọc",
      inactive: "Hết hạn / Đã dừng",
    },

    // Filter Tabs
    tabs: {
      all: "Tất cả",
      active: "Đang hoạt động",
      draft: "Bản nháp",
      pendingApproval: "Chờ duyệt cọc",
      pendingDeposit: "Chờ nạp cọc",
      expired: "Hết hạn / Đã dừng",
    },

    // Table Headers
    table: {
      code: "Mã voucher",
      title: "Tên voucher",
      discountType: "Loại giảm",
      discount: "Giá trị",
      validity: "Hiệu lực",
      usage: "Đã dùng",
      status: "Trạng thái",
      actions: "Thao tác",
      from: "Từ",
      to: "Đến",
      neverExpired: "Không giới hạn",
      scope: "Phạm vi:",
      scopeTargets: "Phạm vi / Khóa học",
      scopeCourse: "Khóa học",
      scopeClass: "Lớp học",
      percent: "Phần trăm (%)",
      fixed: "Số tiền cố định (₫)",
    },

    // Statuses
    status: {
      Draft: "Bản nháp",
      Active: "Đang hoạt động",
      Disabled: "Đã vô hiệu hóa",
      Expired: "Đã hết hạn",
      Exhausted: "Hết lượt dùng",
      PendingDeposit: "Chờ nạp cọc",
      PendingApproval: "Chờ duyệt",
      Rejected: "Bị từ chối",
      Stopped: "Đã dừng",
      expiringSoon: "Sắp hết hạn",
    },

    // Scopes
    scope: {
      All: "Cat Speak",
      SpecificCourses: "Khóa học",
      SpecificClasses: "Lớp học",
    },

    // Voucher Card & Section
    card: {
      appliedTitle: "Ưu đãi đang áp dụng",
      noAppliedVouchers: "Chưa có ưu đãi nào đang áp dụng cho lớp học này.",
      viewAll: "Xem tất cả",
      discount: "Giảm",
      exp: "HSD",
      neverExpired: "Vô thời hạn",
      remainingUsages: "Còn {{remaining}}/{{limit}} lượt",
      unlimitedUsages: "Không giới hạn lượt",
    },

    // Actions
    actions: {
      viewDetails: "Xem chi tiết",
      viewUsages: "Lịch sử sử dụng",
      edit: "Chỉnh sửa",
      copyCode: "Sao chép mã",
      copied: "Đã sao chép mã voucher!",
      deposit: "Nạp cọc",
      viewTransferInfo: "Xem thông tin chuyển khoản",
      viewRejectionReason: "Xem lý do từ chối",
      stopEarly: "Dừng sớm",
      cancelRequest: "Hủy yêu cầu",
      deleteDraft: "Xóa bản nháp",
      linkTargets: "Liên kết khóa học",
      delete: "Xóa",
    },

    // Step Stepper
    stepper: {
      step1: "Thông tin",
      step2: "Cọc",
    },

    // Form Step 1 & 2
    form: {
    unsavedChangesPrompt: "Bạn có thay đổi chưa lưu. Rời khỏi trang và bỏ các thay đổi này?",
      createTitle: "Tạo voucher ưu đãi",
      editTitle: "Chỉnh sửa voucher ưu đãi",
      basicInfo: "Thông tin cơ bản",
      codeLabel: "Mã voucher",
      codePlaceholder: "Nhập mã",
      autoGenerate: "Tạo ngẫu nhiên",
      titleLabel: "Tên chương trình",
      titlePlaceholder: "VD: Khuyến mãi tựu trường",
      descLabel: "Mô tả",
      descPlaceholder: "Mô tả cho voucher này",
      scopeConditions: "Điều kiện áp dụng",
      scopeLabel: "Phạm vi áp dụng",
      scopeAllDesc:
        "Voucher sẽ áp dụng cho tất cả khóa học và lớp học hiện có của bạn.",
      scopeCoursesDesc: "Áp dụng cho các khóa học được chọn.",
      scopeClasses: "Lớp học cụ thể",
      scopeClassesDesc: "Áp dụng cho các lớp học được chọn.",
      searchCourses: "Tìm kiếm khóa học...",
      noCoursesFound: "Không tìm thấy khóa học phù hợp.",
      noClassesFound: "Không tìm thấy lớp học phù hợp.",
      scopeNoSelectionCourse:
        "Vui lòng chọn ít nhất 1 khóa học hoặc chọn \"Tất cả khóa học của tôi\".",
      scopeNoSelectionClass:
        "Vui lòng chọn ít nhất 1 lớp học hoặc chọn \"Tất cả khóa học của tôi\".",
      platformFeeRate: "Phí nền tảng ({{rate}} gốc):",
      scopeClass: "Áp dụng theo lớp học",
      scopeCourse: "Áp dụng theo khóa học",
      scopeClassDesc:
        "Voucher chỉ áp dụng cho học viên đăng ký lớp học hiện tại.",
      scopeCourseDesc: "Voucher áp dụng cho mọi lớp học thuộc khóa học này.",
      scopeSelectorHint:
        "Chọn đối tượng áp dụng cho voucher trước khi cấu hình giảm giá.",
      scopeSelectClass: "Chọn lớp học",
      scopeSelectCourse: "Chọn khóa học",
      scopeSelectClassPlaceholder: "-- Chọn lớp học --",
      scopeSelectCoursePlaceholder: "-- Chọn khóa học --",
      scopeNoClasses: "Bạn chưa có lớp học nào để áp dụng.",
      scopeNoCourses: "Bạn chưa có khóa học nào để áp dụng.",
      scopeAll: "Tất cả khóa học & lớp học",
      scopeCourses: "Khóa học cụ thể",
      scopeInCourse: "Phạm vi áp dụng trong khóa",
      allClassesInCourse: "Toàn bộ lớp trong khóa",
      specificClassesInCourse: "Chỉ một số lớp trong khóa",
      selectClasses: "Chọn lớp học",
      searchClasses: "Tìm kiếm lớp học...",
      selectedClassesCount: "Đã chọn {{count}} lớp",
      noClassesFoundInCourse: "Không tìm thấy lớp học nào trong khóa.",
      clearAll: "Xóa tất cả",
      discountConfig: "Cấu hình giảm giá",
      discountTypeLabel: "Loại giảm",
      discountPercent: "Theo phần trăm (%)",
      discountFixed: "Số tiền cố định (VNĐ)",
      discountValueLabel: "Mức giảm",
      maxDiscountAmountLabel: "Giảm tối đa (VNĐ)",
      minOrderAmountLabel: "Đơn hàng tối thiểu (VNĐ)",
      maxBudgetLabel: "Ngân sách tối đa (VNĐ)",
      otherConfig: "Cấu hình khác",
      onlyNewUser: "Chỉ áp dụng cho học viên mới",
      notCombineOther: "Không áp dụng đồng thời với voucher khác",
      minLearnersLabel: "Số người học tối thiểu",
      validity: "Thời gian hiệu lực",
      validFromLabel: "Bắt đầu",
      validToLabel: "Kết thúc",
      neverExpired: "Không giới hạn thời gian",
      usageLimits: "Giới hạn sử dụng",
      totalUsageLimitLabel: "Tổng lượt sử dụng",
      perUserLimitLabel: "Lượt dùng / học viên",
      dailyLimitLabel: "Giới hạn lượt / ngày",
      unlimited: "Không giới hạn",
      minTwoThousand: "Tối thiểu 2.000 ₫",
      estimateTitle: "Ước tính (1 học viên)",
      sampleTuition: "Học phí lớp mẫu:",
      discountForOne: "Giảm giá học viên:",
      platformFee: "Phí nền tảng (10% gốc):",
      teacherReceives: "Giảng viên thực nhận:",
      lowestTuitionHint:
        "Học phí thấp nhất: {{amount}} ({{className}}). Mức giảm cố định phải nhỏ hơn mức này.",
      maxDiscountHelper:
        "Số tiền giảm tối đa cho 1 lượt đăng ký (tối thiểu 2.000 ₫).",
      maxDiscountEquivalent:
        "Tương đương {{nominal}} với {{percent}}% học phí ({{tuition}}).",
      maxBudgetHelper:
        "Voucher tự động dừng khi tổng tiền đã giảm đạt giới hạn này (tối thiểu 2.000 ₫).",
      usageLimitAutoCalc:
        "Tự động tính: {{budget}} ÷ {{discount}} = {{uses}} lượt sử dụng.",
      usageLimitAutoCalcHelper:
        "Tự động tính dựa trên Ngân sách tối đa ÷ Mức giảm.",
      autoCalcByBudget: "Tự động tính theo ngân sách",
      saveDraft: "Lưu nháp",
      savingDraft: "Đang lưu",
      saveDraftSuccess: "Đã lưu voucher vào bản nháp!",
      nextStep: "Tiếp theo",
      prevStep: "Quay lại",
      fixedShort: "Cố định",
    },

    // Step 2 Deposit
    deposit: {
      cardTitle: "Thanh toán chuyển khoản",
      qrInstruction:
        "Quét mã QR bằng ứng dụng ngân hàng để tự động điền số tiền và nội dung",
      qrUnavailable: "Không tạo được mã QR chuyển khoản",
      bankName: "Ngân hàng:",
      accountName: "Chủ tài khoản:",
      accountNumber: "Số tài khoản:",
      depositAmount: "Số tiền cọc:",
      transactionContent: "Nội dung chuyển khoản:",
      copyContent: "Sao chép nội dung chuyển khoản",
      copySuccess: "Đã sao chép {{field}}!",
      summaryTitle: "Tóm tắt voucher",
      code: "Mã voucher:",
      title: "Tên chương trình:",
      discountType: "Loại giảm giá:",
      percent: "Phần trăm (%)",
      fixed: "Số tiền cố định (₫)",
      discountValue: "Mức giảm:",
      maxDiscount: "Giảm tối đa:",
      usageLimit: "Số lượt sử dụng:",
      usagesUnit: "lượt",
      validity: "Thời hạn:",
      neverExpired: "Không giới hạn",
      calculationTitle: "Tính toán cọc",
      maxBudget: "Ngân sách tối đa:",
      budgetLimit: "Giới hạn ngân sách:",
      maxDiscountPerUsage: "Giá trị giảm tối đa/lượt:",
      totalUsages: "Tổng lượt:",
      depositRequired: "Cọc bắt buộc:",
      termsPrefix: "Tôi đồng ý với",
      termsLink: "Điều khoản cọc và hoàn tiền",
      termsSuffix: "của Cat Speak.",
      confirmDeposit: "Xác nhận đặt cọc",
      submitting: "Đang xử lý",
      adminNotice:
        "Sau khi xác nhận chuyển khoản, Admin sẽ duyệt trong 24h. Mã voucher sẽ kích hoạt ngay khi được duyệt.",
      submitSuccess:
        "Xác nhận đặt cọc thành công! Admin sẽ duyệt kích hoạt voucher trong 24h.",
      submitError: "Có lỗi xảy ra khi xác nhận đặt cọc. Vui lòng thử lại.",
    },

    // Modals
    modals: {
      transferInfoTitle: "Thông tin chuyển khoản đặt cọc",
      transferInfoNotice:
        "Vui lòng quét mã QR hoặc chuyển khoản chính xác nội dung bên dưới để hệ thống xác thực tự động.",
      copied: "Đã chép",
      copy: "Sao chép",
      confirmDepositAction: "Tôi đã chuyển khoản - Xác nhận cọc",
      rejectionTitle: "Lý do từ chối duyệt voucher",
      rejectionSubtitle:
        "Yêu cầu tạo voucher của bạn đã bị từ chối với lý do sau:",
      adminFeedback: "Lý do",
      rejectionSuggestion:
        "Khoản tiền cọc đã được bảo lưu hoặc hoàn trả về tài khoản của bạn. Bạn có thể tạo voucher mới với thông tin điều chỉnh phù hợp.",
      stopTitle: "Dừng chương trình voucher sớm",
      stopDesc:
        "Bạn có chắc chắn muốn dừng sớm voucher {{code}}? Sau khi dừng, học viên sẽ không thể áp dụng mã này nữa. Số tiền cọc chưa sử dụng sẽ được hoàn trả theo quy định.",
      stopAction: "Xác nhận dừng",
      stopSuccess: "Đã dừng hoạt động voucher thành công!",
      stopError: "Có lỗi xảy ra khi dừng voucher. Vui lòng thử lại.",
      cancelDraftTitle: "Xóa bản nháp voucher",
      cancelRequestTitle: "Hủy yêu cầu voucher",
      cancelDraftMsg:
        'Bạn có chắc chắn muốn xóa bản nháp voucher "{{code}}" không? Bản nháp này sẽ bị xóa khỏi hệ thống.',
      cancelRequestMsg:
        'Bạn có chắc chắn muốn hủy yêu cầu đặt cọc voucher "{{code}}" không? Yêu cầu này sẽ bị hủy bỏ.',
      cancelConfirm: "Xác nhận hủy",
      cancelSuccess: "Đã hủy yêu cầu voucher thành công!",
      deleteDraftConfirm: "Xóa bản nháp",
      linkTargetsTitle: "Liên kết khóa học / lớp học",
      linkTargetsDesc:
        "Chọn phạm vi áp dụng mới cho voucher. Chỉ voucher ở trạng thái Bản nháp hoặc Bị từ chối và chưa sử dụng mới có thể đổi phạm vi.",
      linkTargetsSave: "Lưu phạm vi",
      linkTargetsSuccess: "Đã cập nhật phạm vi áp dụng cho voucher!",
      linkTargetsError:
        "Không thể cập nhật phạm vi voucher. Vui lòng thử lại.",
      loadError: "Không thể tải danh sách.",
      deleteTitle: "Xóa voucher",
      deleteDesc:
        'Bạn có chắc chắn muốn xóa voucher "{{code}}"? Voucher đã xóa sẽ không thể khôi phục.',
      deleteConfirm: "Xóa voucher",
      deleteSuccess: "Đã xóa voucher thành công!",
      deleteError: "Có lỗi xảy ra khi xóa voucher. Vui lòng thử lại.",
      deleteStale:
        "Voucher này vừa được thay đổi hoặc đã bị xóa. Danh sách đã được làm mới.",
    },

    // Detail Page
    detail: {
      title: "Chi tiết voucher",
      overview: "Tổng quan cấu hình",
      configTitle: "Thông tin cấu hình",
      name: "Tên voucher",
      code: "Mã",
      type: "Loại",
      value: "Giá trị",
      maxDiscount: "Giảm tối đa",
      minOrder: "Đơn tối thiểu",
      validity: "Hiệu lực",
      appliedScope: "Áp dụng",
      depositInfo: "Thông tin cọc & đối soát",
      depositTitle: "Tiền cọc",
      depositPaid: "Đã nộp cọc",
      depositUsed: "Đã sử dụng",
      depositRemaining: "Còn lại",
      estimatedRefund: "Dự kiến hoàn trả",
      refundTitle: "Dự kiến hoàn cọc",
      refundDesc:
        "Dựa trên mức sử dụng hiện tại, dự kiến số tiền cọc dư sẽ được hoàn lại vào ngày kết thúc chiến dịch {{date}}. Số tiền thực tế có thể thay đổi tùy thuộc vào lượng đơn hàng áp dụng thành công.",
      refundEndFallback: "kết thúc chiến dịch",
      estimatedRefundPrefix: "Ước tính hoàn: ~",
      statsTitle: "Thống kê nhanh",
      usedCount: "Đã sử dụng",
      appliedTargets: "Danh sách lớp / khóa áp dụng",
      performance: "Hiệu suất chương trình",
      successOrders: "Đơn hàng thành công",
      totalDiscountGiven: "Tổng tiền đã giảm",
      usagesHistory: "Lịch sử sử dụng voucher",
      close: "Đóng",
      allClassesOrCourses: "Toàn bộ lớp / khóa học",
      specificClass: "Lớp học chỉ định",
      specificCourse: "Khóa học chỉ định",
    },

    // Usages Table & Modal
    usages: {
      title: "Lịch sử sử dụng voucher",
      searchPlaceholder: "Tìm kiếm theo tên hoặc email học viên...",
      searchUserPlaceholder: "Tìm người dùng...",
      filterStatus: "Lọc trạng thái",
      allStatuses: "Tất cả trạng thái",
      orderStatusSuccess: "Thành công",
      orderStatusPending: "Đang xử lý",
      orderStatusCancelled: "Đã hủy",
      orderStatusWaitingPayment: "Chờ thanh toán",
      student: "Học viên",
      studentFallback: "Học viên",
      classTarget: "Lớp học",
      discountApplied: "Số tiền giảm",
      usedAt: "Thời gian sử dụng",
      timeHeader: "Thời gian",
      userHeader: "Người dùng",
      classHeader: "Lớp học",
      discountHeader: "Số tiền giảm",
      statusHeader: "Trạng thái",
      orderStatus: "Trạng thái đơn",
      empty: "Chưa có học viên nào sử dụng voucher này.",
      noUsagesFound: "Không tìm thấy lịch sử sử dụng phù hợp.",
      loading: "Đang tải lịch sử sử dụng...",
      codeLabel: "Mã:",
      orderPrefix: "Đơn hàng: #",
      totalPrefix: "Tổng cộng:",
      usagesSuffix: "lượt sử dụng",
      showingResults: "Hiển thị {{start}} đến {{end}} trong {{total}} kết quả",
    },

    // Pending Confirmation Screen
    pendingConfirmation: {
      title: "Đã gửi yêu cầu đặt cọc!",
      subtitle:
        'Admin CatSpeak sẽ kiểm tra giao dịch và kích hoạt voucher "{{code}}" trong vòng 24 giờ làm việc.',
      transferredPrefix: "Bạn đã chuyển khoản",
      waitingAdmin:
        "Đang chờ Admin xác nhận (trong vòng 24h). Mã voucher sẽ kích hoạt ngay khi được duyệt.",
      viewTransferInfo: "Xem lại thông tin chuyển khoản",
      contactSupport: "Liên hệ hỗ trợ",
      backToList: "Về danh sách voucher",
    },

    // Error messages
    errors: {
      notPendingDeposit: "Voucher hiện không ở trạng thái chờ cọc.",
      genericSaveError: "Có lỗi xảy ra khi lưu voucher. Vui lòng thử lại.",
      requiredFields:
        "Vui lòng điền đầy đủ các thông tin bắt buộc trước khi sang Bước 2.",
      invalidFields: "Vui lòng kiểm tra lại các trường thông tin chưa hợp lệ.",
      codeRequired: "Vui lòng nhập mã voucher",
      codePrefix:
        "Mã voucher của Giảng viên bắt buộc bắt đầu bằng tiền tố 'GV-'",
      codeLength: "Độ dài mã voucher phải từ 4 đến 20 ký tự",
      codeFormat: "Mã voucher chỉ được chứa chữ hoa, số và dấu gạch nối",
      titleRequired: "Vui lòng nhập tiêu đề voucher",
      titleLength: "Tiêu đề phải từ 3 đến 100 ký tự",
      sensitiveKeyword: "Nội dung chứa từ khóa nhạy cảm không hợp lệ",
      discountValueRequired: "Vui lòng nhập mức giảm giá hợp lệ",
      percentRange: "Giáo viên chỉ được tạo voucher giảm từ 1% đến 50%",
      maxDiscountRequired:
        "Voucher giảm theo % bắt buộc nhập mức giảm tối đa (VNĐ)",
      minFixedDiscount: "Mức giảm cố định tối thiểu là 2.000 ₫",
      minMaxDiscount: "Mức giảm tối đa tối thiểu là 2.000 ₫",
      minMaxBudget: "Ngân sách tối đa tối thiểu là 2.000 ₫",
      fixedExceeded:
        "Mức giảm cố định không được lớn hơn hoặc bằng học phí lớp học",
      maxDiscountExceedFifty:
        "Mức giảm tối đa không được vượt quá 50% học phí lớp học ({{amount}})",
      maxDiscountExceedNominal:
        "Mức giảm tối đa không được vượt quá {{amount}} ({{percent}}% học phí)",
      scopeCourseDiscountFixedOnly:
        "Voucher áp dụng cho Khóa học bắt buộc chọn Giảm theo số tiền cố định (FixedAmount)",
      maxBudgetRequired:
        "Voucher áp dụng cho Khóa học bắt buộc nhập Ngân sách tối đa (VNĐ)",
      selectAtLeastOneCourse: "Vui lòng chọn ít nhất 1 khóa học áp dụng",
      selectAtLeastOneClass: "Vui lòng chọn ít nhất 1 lớp học áp dụng",
      totalUsageLimitRequired:
        "Giáo viên bắt buộc nhập Tổng lượt sử dụng cụ thể (> 0) để tính tiền cọc",
      perUserLimitRequired:
        "Vui lòng nhập số lượt dùng tối đa cho mỗi học viên (≥ 1)",
      perUserLimitInvalid:
        "Lượt dùng cho mỗi học viên phải là số nguyên dương (≥ 1)",
      dailyLimitInvalid:
        "Giới hạn lượt dùng theo ngày phải là số nguyên dương (≥ 1)",
      validFromRequired: "Vui lòng chọn thời gian bắt đầu hiệu lực",
      validToRequired: "Vui lòng chọn thời gian kết thúc hiệu lực",
      validToAfterValidFrom: "Thời gian kết thúc phải sau thời gian bắt đầu",
      invalidMinOrder: "Giá trị đơn hàng tối thiểu không hợp lệ",
      budgetLowerThanDiscount:
        "Ngân sách tối đa phải lớn hơn hoặc bằng mức giảm ({{amount}})",
      budgetTooLowForUsage:
        "Ngân sách tối đa phải đủ chi trả cho ít nhất 1 lượt sử dụng",
    },

    // Notice & Warning Modals
    noticeModal: {
      singleClassTitle: "Tạo voucher ưu đãi",
      singleClassBody:
        'Khóa học {{courseName}} hiện chỉ có 1 lớp học: "{{className}}". Hệ thống sẽ chuyển sang tạo voucher lớp học cho lớp này.',
      singleClassButton: "Tạo voucher lớp học",
      noClassesTitle: "Chưa có lớp học",
      noClassesBody:
        "Khóa học {{courseName}} hiện chưa có lớp học nào. Vui lòng tạo ít nhất 1 lớp học trước khi tạo voucher ưu đãi.",
      createClassButton: "Tạo lớp học mới",
      closeButton: "Đóng",
      cancelButton: "Hủy",
    },
  },
}

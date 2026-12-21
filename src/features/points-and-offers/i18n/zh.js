export const zh = {
  pointsAndOffers: {
    pageTitle: "积分与优惠管理",
    pageSubtitle:
      "追踪您的奖励积分余额，积累积分并兑换有价值的学习优惠券。",

    // Main Tabs
    tabs: {
      overview: "概览",
      exchange: "兑换优惠券",
      vault: "我的优惠券",
      history: "积分明细",
    },

    // Banner
    banner: {
      currentPoints: "当前可用积分",
      expiringNotice: "{{points}} 积分将于 {{date}} 到期",
      redeemNow: "立即兑换优惠券",
      withinNext30Days: "未来30天内",
    },

    // Guest CTA
    guest: {
      ctaTitle: "登录以赚取积分并兑换特惠",
      ctaDescription:
        "创建 CatSpeak 账号，通过学习与课程评价赚取积分，并兑换超值学费优惠券。",
      login: "登录",
      register: "立即注册",
      offersTitle: "当前优惠",
    },

    // Guest Page
    guestPage: {
      pointsUnit: "积分",
      title: "积分奖励与优惠",
      subtitle: "学习赚取积分，兑换学习优惠券。",
      bannerTitle: "学得越多，优惠越大",
      bannerSubtitle: "登录开始赚取积分",
      login: "登录",
      register: "注册",
      earningTitle: "如何获取积分",
      reviewTitle: "评价课程",
      reviewSubtitle: "每节课结束后",
      referralTitle: "推荐好友",
      referralSubtitle: "好友成功注册",
      milestoneTitle: "完成学习路径",
      milestoneSubtitle: "完成全部课程",
      voucherSectionTitle: "可兑换的优惠券",
      loadErrorTitle: "无法加载优惠",
      emptyVouchers: "目前暂无可用的优惠",
      notFoundTitle: "未找到该优惠",
      notFoundDesc: "该优惠不存在或已被移除。",
      back: "返回",
    },

    // Guest Login Prompt Modal
    guestLoginModal: {
      title: "登录以兑换优惠券",
      description: "登录后，您将返回到此优惠券。",
      loginBtn: "登录",
      registerBtn: "注册",
      laterBtn: "稍后再说",
    },

    // Exchange Confirm / Ineligible Modal
    confirmModal: {
      ineligibleTitle: "暂不符合兑换条件",
      close: "关闭",
      missingPoints: "您还差 {{points}} 积分。",
      titleWithName: "兑换优惠券 {{name}}？",
      deductSummary:
        "系统将扣除 {{cost}} 积分。兑换后剩余积分：{{remaining}}。",
      title: "确认兑换优惠券",
      cancel: "取消",
      voucherLabel: "优惠券",
      availablePoints: "当前可用积分",
      deductPoints: "需扣除积分",
      remainingPoints: "剩余积分",
      confirmBtn: "确认兑换",
    },

    // Overview Tab
    overview: {
      error: {
        loadTitle: "无法加载积分数据",
        loadDesc: "加载积分信息时发生错误，请重试。",
      },
      stats: {
        totalAccumulated: "累计获得积分",
        redeemed: "已兑换",
        expiringSoon: "即将到期",
        expiringBefore: "{{date}} 之前",
        pointsUnit: "积分",
        pts: "积分",
      },
      earningMethods: {
        title: "如何获取积分",
        review: {
          title: "评价课程",
          subtitle: "每节课结束后",
        },
        referral: {
          title: "推荐好友",
          subtitle: "好友成功注册",
        },
        milestone: {
          title: "完成学习路径",
          subtitle: "完成全部课程",
        },
        teacherReview: {
          title: "评价讲师",
          subtitle: "每节课结束后",
        },
      },
      recentActivities: {
        title: "近期动态",
        viewAll: "查看全部",
        empty: "暂无近期积分记录。",
        earnedPoints: "获得积分",
        spentPoints: "使用积分",
        earnCompleted: "积分已入账",
        redeemVoucher: "兑换优惠券",
        expiredPoints: "积分已过期",
        pointsExpired: "积分已过期",
      },
      readyToRedeem: {
        title: "可立即兑换",
        viewAll: "查看全部",
        empty:
          "当前积分暂无可兑换的优惠券，快去赚取更多积分吧！",
      },
    },

    // Exchange Tab
    exchange: {
      error: {
        loadTitle: "无法加载优惠券列表",
        loadDesc: "加载优惠券列表时发生错误，请重试。",
      },
      searchPlaceholder: "搜索优惠券与特惠...",
      filterLabel: "筛选:",
      categories: {
        all: "全部",
        redeemable: "可立即兑换",
      },
      types: {
        all: "全部类型",
        percentage: "按百分比折扣 (%)",
        fixed: "固定金额折扣",
      },
      empty: {
        title: "未找到符合条件的优惠券",
        subtitle:
          "尝试使用其他关键词搜索或切换筛选类别。",
      },
    },

    // Vault Tab
    vault: {
      error: {
        loadTitle: "无法加载您的优惠券包",
        loadDesc: "加载您的优惠券包时发生错误，请重试。",
      },
      subTabs: {
        unused: "未使用",
        used: "已使用",
        expired: "已过期",
      },
      empty: {
        title: "此分类下暂无优惠券",
        subtitle:
          "您可以通过学习活动积累奖励积分，并立即兑换超值优惠。",
        exploreAction: "探索优惠中心",
      },
      item: {
        badgeUnused: "未使用",
        badgeUsed: "已使用",
        badgeExpired: "已过期",
        copyCode: "复制券码",
        useNow: "立即使用",
        copyTooltip: "复制优惠码",
        usedDate: "使用时间: {{date}}",
        expiryDate: "有效期至: {{date}}",
        voucherLabel: "优惠券",
        percentDiscountDesc: "结算时立享学费 {{percent}}% 折扣",
        fixedDiscountDesc: "账单直接立减 {{amount}}",
      },
    },

    // History Tab
    history: {
      filters: {
        all: "全部",
        earn: "获得积分 (+)",
        spend: "使用积分 (-)",
      },
      table: {
        activity: "活动项目",
        time: "时间",
        points: "积分",
      },
      pagination: {
        pageInfo: "第 {{page}} 页 (每页最多显示 {{pageSize}} 条)",
        prev: "上一页",
        next: "下一页",
      },
      empty: {
        title: "暂无积分变动记录",
        subtitle:
          "完成课程或参与平台活动即可赚取奖励积分！",
      },
    },

    // Voucher Card
    cards: {
      redeemNow: "立即兑换",
      redeemNowArrow: "立即兑换 →",
      outOfStock: "已兑完",
      unavailable: "不可用",
      notEligible: "未达条件",
      needMorePoints: "还需 {{points}} 积分",
      redeemDeadline: "兑换截止：{{date}}",
      validDays: "有效期 {{days}} 天",
      validDaysFull: "有效期限 {{days}} 天",
      valid30Days: "有效期 30 天",
      valid30DaysShort: "有效期 30 天",
      stockRemaining: "库存: {{stock}} 份",
      percentDiscountBadge: "立减 {{percent}}%",
      fixedDiscountBadge: "立减 {{amount}}",
      defaultCondition: "适用于课程/班级结算",
      noExpiry: "无期限",
      expired: "已过期",
      paused: "已暂停",
      redeemVoucher: "兑换优惠券",
      viewDetail: "查看详情",
    },

    // Modals
    modals: {
      confirm: {
        title: "确认兑换优惠券",
        prompt:
          "您确定要使用 {{points}} 积分兑换此优惠吗？",
        voucherLabel: "优惠券",
        availablePoints: "当前可用积分",
        deductPoints: "扣除积分",
        remainingPoints: "剩余积分",
        cancel: "取消",
        confirmBtn: "确认兑换",
      },
      processing: {
        title: "正在处理优惠券兑换...",
        subtitle: "请稍候，请勿关闭此窗口",
      },
      success: {
        title: "优惠券兑换成功！",
        message: "优惠券 {{title}} 已存入您的券包。",
        codeLabel: "优惠券代码",
        copyTooltip: "复制优惠码",
        validUntil: "有效期至: {{date}}",
        defaultExpiry: "30天后",
        viewVaultBtn: "查看我的优惠券",
        closeBtn: "关闭",
      },
      error: {
        networkTitle: "无法连接",
        networkDesc:
          "发生技术错误或网络连接断开。您的积分未被扣除，请稍后重试。",
        errorCode: "错误代码: {{code}}",
        retryBtn: "重试",
        closeBtn: "关闭",
        outOfStockTitle: "优惠券已兑完",
        outOfStockDesc:
          "很遗憾，该优惠券在确认过程中已兑完！您的积分未被扣除。",
        chooseAnotherBtn: "选择其他优惠",
      },
    },

    // Toasts & Notifications
    toasts: {
      copySuccess: "优惠码 {{code}} 已复制到剪贴板！",
      copySuccessSimple: "已复制优惠码 {{code}}！",
      redeemSuccess: "优惠券兑换成功！",
      outOfStockError: "该优惠券已兑换完！",
      needMorePointsError: "您还需要 {{points}} 积分才能兑换此优惠券！",
      cannotRedeemNow: "当前无法兑换优惠券。",
      appliedVoucherInfo:
        "已选择优惠码 {{code}}。您可以在结算课程时使用此代码！",
      voucherExpired: "该优惠券已过期。",
      voucherPaused: "该优惠券已暂停兑换。",
      useVoucherGuide:
        "即将跳转至课程列表，选择课程并在结算时使用优惠码。",
    },

    // Offer Detail
    detail: {
      currencyFormat: "{{amount}} VND",
      status: {
        available: "可用",
        outOfStock: "已兑完",
        expired: "已过期",
        paused: "已暂停",
      },
      reasons: {
        expired: "该优惠已过期",
        paused: "该优惠暂时停用",
        outOfStock: "该优惠已兑完",
        limitReached: "已达兑换上限（{{limit}} 次）",
        notEligibleAudience: "仅限新学员（未报名过任何课程）",
        insufficientPoints: "您还差 {{points}} 积分。",
      },
      sections: {
        conditionsAndPeriod: "条件与期限",
        usageInstructions: "使用说明",
      },
      fields: {
        audience: "适用对象",
        redeemDeadline: "兑换截止",
        usageDeadline: "使用期限",
        redemptionLimit: "兑换次数限制",
        remainingStock: "剩余数量",
        conditions: "适用条件",
      },
      audienceAll: "所有 CatSpeak 学员",
      audienceNewUser: "新学员（未报名过任何课程）",
      limitPerAccount: "每个账号最多兑换 {{limit}} 次",
      redeemedProgress: "已兑换：{{used}}/{{limit}}",
      stockCount: "剩余 {{count}} 份",
      benefitPercent: "学费享 {{percent}}% 折扣",
      benefitMaxCap: "（最高 {{amount}}）",
      benefitFixed: "直接立减 {{amount}}",
      conditions: {
        sponsorCatSpeak: "适用于 CatSpeak",
        sponsorInstructor: "适用于教师",
        minOrder: "最低订单 {{amount}}",
        minLearners: "适用 {{count}} 名学员及以上",
        onlyNewUser: "仅限新学员",
        notCombineOther: "不可与其他优惠叠加使用",
        default: "以优惠活动规则为准。",
      },
      scopes: {
        all: "CatSpeak 上的所有课程",
        specificCourses: "优惠指定的课程",
        specificClasses: "优惠指定的班级",
        specificInstructors: "指定教师的班级",
        internalCourses: "CatSpeak 内部课程",
        default: "符合本优惠规则的课程",
      },
      instructions: {
        step1: "在“兑换优惠券”页面使用积分兑换此优惠。",
        step2:
          "专属优惠码仅在兑换成功后显示，并保存在“我的优惠券”中。",
        step3: "为{{scope}}结算时输入优惠码。",
        step4: "每个优惠码仅限使用一次，不可兑换现金。",
      },
      balanceSummary: "当前积分：{{available}} · 需要 {{required}} {{unit}}",
      guestHint:
        "登录后即可使用积分兑换此优惠。优惠码仅在兑换成功后显示。",
    },
  },
}

export default zh

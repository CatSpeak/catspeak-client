export const en = {
  pointsAndOffers: {
    pageTitle: "Points & Offers Management",
    pageSubtitle:
      "Track your reward points balance, earn points, and redeem valuable learning vouchers.",

    // Main Tabs
    tabs: {
      overview: "Overview",
      exchange: "Redeem Vouchers",
      vault: "My Vouchers",
      history: "Points History",
    },

    // Banner
    banner: {
      currentPoints: "Available Points",
      expiringNotice: "{{points}} points will expire on {{date}}",
      redeemNow: "Redeem Vouchers Now",
      withinNext30Days: "within the next 30 days",
    },

    // Guest CTA
    guest: {
      ctaTitle: "Log in to earn points & redeem offers",
      ctaDescription:
        "Create a CatSpeak account to earn points from learning and course reviews, then redeem them for valuable tuition vouchers.",
      login: "Log in",
      register: "Sign up now",
      offersTitle: "Available offers",
    },

    // Guest Page
    guestPage: {
      pointsUnit: "points",
      title: "Reward Points & Offers",
      subtitle: "Earn points as you learn and redeem them for learning vouchers.",
      bannerTitle: "Learn more, unlock bigger offers",
      bannerSubtitle: "Log in to start earning points",
      login: "Log in",
      register: "Sign up",
      earningTitle: "How to earn points",
      reviewTitle: "Review courses",
      reviewSubtitle: "After each class ends",
      referralTitle: "Refer friends",
      referralSubtitle: "When friends sign up successfully",
      milestoneTitle: "Complete learning paths",
      milestoneSubtitle: "Complete the entire course",
      voucherSectionTitle: "Vouchers available to redeem",
      loadErrorTitle: "Unable to load offers",
      emptyVouchers: "No offers are currently available",
      notFoundTitle: "Offer not found",
      notFoundDesc: "This offer does not exist or has been removed.",
      back: "Back",
    },

    // Guest Login Prompt Modal
    guestLoginModal: {
      title: "Log in to redeem this voucher",
      description: "After logging in, you will return to this voucher.",
      loginBtn: "Log in",
      registerBtn: "Sign up",
      laterBtn: "Later",
    },

    // Exchange Confirm / Ineligible Modal
    confirmModal: {
      ineligibleTitle: "Not eligible to redeem this voucher yet",
      close: "Close",
      missingPoints: "You are {{points}} points short.",
      titleWithName: "Redeem voucher {{name}}?",
      deductSummary:
        "The system will deduct {{cost}} points. Remaining points after redemption: {{remaining}}.",
      title: "Confirm Voucher Redemption",
      cancel: "Cancel",
      voucherLabel: "Voucher",
      availablePoints: "Available points",
      deductPoints: "Points to deduct",
      remainingPoints: "Remaining points",
      confirmBtn: "Confirm redemption",
    },

    // Overview Tab
    overview: {
      error: {
        loadTitle: "Unable to load points data",
        loadDesc:
          "An error occurred while loading your points information. Please try again.",
      },
      stats: {
        totalAccumulated: "Total points earned",
        redeemed: "Redeemed",
        expiringSoon: "Expiring soon",
        expiringBefore: "before {{date}}",
        pointsUnit: "points",
        pts: "pts",
      },
      earningMethods: {
        title: "How to earn points",
        review: {
          title: "Course Review",
          subtitle: "After completing each class",
        },
        referral: {
          title: "Refer Friends",
          subtitle: "When friends register successfully",
        },
        milestone: {
          title: "Complete Learning Path",
          subtitle: "Complete the entire course",
        },
        teacherReview: {
          title: "Instructor Review",
          subtitle: "After completing each class",
        },
      },
      recentActivities: {
        title: "Recent Activities",
        viewAll: "View all",
        empty: "No recent point activity.",
        earnedPoints: "Points Earned",
        spentPoints: "Points Used",
        earnCompleted: "Accumulation completed",
        redeemVoucher: "Redeem voucher",
        expiredPoints: "Points expired",
        pointsExpired: "Points expired",
      },
      readyToRedeem: {
        title: "Ready to Redeem",
        viewAll: "View all",
        empty:
          "No vouchers match your current points balance. Keep earning points!",
      },
    },

    // Exchange Tab
    exchange: {
      error: {
        loadTitle: "Unable to load vouchers",
        loadDesc:
          "An error occurred while loading vouchers. Please try again.",
      },
      searchPlaceholder: "Search vouchers & offers...",
      filterLabel: "Filter:",
      categories: {
        all: "All",
        redeemable: "Ready to redeem",
      },
      types: {
        all: "All types",
        percentage: "Percentage (%)",
        fixed: "Fixed amount",
      },
      empty: {
        title: "No matching vouchers found",
        subtitle:
          "Try searching with different keywords or changing the filter.",
      },
    },

    // Vault Tab
    vault: {
      error: {
        loadTitle: "Unable to load your voucher vault",
        loadDesc:
          "An error occurred while loading your voucher vault. Please try again.",
      },
      subTabs: {
        unused: "Unused",
        used: "Used",
        expired: "Expired",
      },
      empty: {
        title: "No vouchers in this section",
        subtitle:
          "You can earn reward points through learning activities and redeem exciting offers.",
        exploreAction: "Explore offers",
      },
      item: {
        badgeUnused: "Unused",
        badgeUsed: "Used",
        badgeExpired: "Expired",
        copyCode: "Copy code",
        useNow: "Use now",
        copyTooltip: "Copy code",
        usedDate: "Used at: {{date}}",
        expiryDate: "Exp: {{date}}",
        voucherLabel: "Voucher",
        percentDiscountDesc: "Get {{percent}}% off tuition fee at checkout",
        fixedDiscountDesc: "Get {{amount}} direct discount on your bill",
      },
    },

    // History Tab
    history: {
      filters: {
        all: "All",
        earn: "Earned (+)",
        spend: "Used (-)",
      },
      table: {
        activity: "ACTIVITY",
        time: "TIME",
        points: "POINTS",
      },
      pagination: {
        pageInfo: "Page {{page}} (Showing max {{pageSize}} items/page)",
        prev: "Previous",
        next: "Next",
      },
      empty: {
        title: "No points history found",
        subtitle:
          "Complete courses or participate in activities to earn reward points!",
      },
    },

    // Voucher Card
    cards: {
      redeemNow: "Redeem",
      redeemNowArrow: "Redeem now →",
      outOfStock: "Out of stock",
      unavailable: "Unavailable",
      notEligible: "Not eligible",
      needMorePoints: "Need {{points}} more points",
      redeemDeadline: "Redeem by: {{date}}",
      validDays: "Valid {{days}} days",
      validDaysFull: "Valid for {{days}} days",
      valid30Days: "Valid for 30 days",
      valid30DaysShort: "Exp: 30 days",
      stockRemaining: "Stock: {{stock}} left",
      percentDiscountBadge: "Get {{percent}}% off",
      fixedDiscountBadge: "Get {{amount}} off",
      defaultCondition: "Applicable when paying for courses/classes",
      noExpiry: "No expiry",
      expired: "Expired",
      paused: "Paused",
      redeemVoucher: "Redeem voucher",
      viewDetail: "View details",
    },

    // Modals
    modals: {
      confirm: {
        title: "Confirm Voucher Redemption",
        prompt:
          "Are you sure you want to spend {{points}} points to redeem this offer?",
        voucherLabel: "Voucher",
        availablePoints: "Available points",
        deductPoints: "Points deducted",
        remainingPoints: "Remaining points",
        cancel: "Cancel",
        confirmBtn: "Confirm redemption",
      },
      processing: {
        title: "Processing voucher redemption...",
        subtitle: "Please wait a moment and do not close this window",
      },
      success: {
        title: "Voucher Redeemed Successfully!",
        message: "Voucher {{title}} has been added to your vault.",
        codeLabel: "VOUCHER CODE",
        copyTooltip: "Copy code",
        validUntil: "Valid until: {{date}}",
        defaultExpiry: "30 days later",
        viewVaultBtn: "View my vouchers",
        closeBtn: "Close",
      },
      error: {
        networkTitle: "Unable to connect",
        networkDesc:
          "A technical error or network disconnection occurred. No points were deducted. Please try again.",
        errorCode: "Error code: {{code}}",
        retryBtn: "Retry",
        closeBtn: "Close",
        outOfStockTitle: "Offer Out of Stock",
        outOfStockDesc:
          "Sorry, this voucher ran out of stock while you were confirming! No points were deducted.",
        chooseAnotherBtn: "Choose another offer",
      },
    },

    // Toasts & Notifications
    toasts: {
      copySuccess: "Copied code {{code}} to clipboard!",
      copySuccessSimple: "Copied code {{code}}!",
      redeemSuccess: "Voucher redeemed successfully!",
      outOfStockError: "This voucher is out of stock!",
      needMorePointsError:
        "You need {{points}} more points to redeem this voucher!",
      cannotRedeemNow: "Cannot redeem voucher at this time.",
      appliedVoucherInfo:
        "Selected code {{code}}. You can apply this code during course checkout!",
      voucherExpired: "This voucher has expired.",
      voucherPaused: "This voucher is temporarily paused.",
      useVoucherGuide:
        "You will be redirected to the courses list — choose a course and apply the code at checkout.",
    },

    // Offer Detail
    detail: {
      currencyFormat: "{{amount}} VND",
      status: {
        available: "Available",
        outOfStock: "Out of stock",
        expired: "Expired",
        paused: "Paused",
      },
      reasons: {
        expired: "This offer has expired",
        paused: "This offer is temporarily paused",
        outOfStock: "This offer is out of redemptions",
        limitReached: "Limit reached ({{limit}} redemption(s))",
        notEligibleAudience:
          "Only eligible for new learners (no previous class enrollments)",
        insufficientPoints: "You are {{points}} points short.",
      },
      sections: {
        conditionsAndPeriod: "Conditions & Validity",
        usageInstructions: "How to use",
      },
      fields: {
        audience: "Eligible audience",
        redeemDeadline: "Redeem by",
        usageDeadline: "Valid until",
        redemptionLimit: "Redemption limit",
        remainingStock: "Remaining stock",
        conditions: "Conditions",
      },
      audienceAll: "All CatSpeak learners",
      audienceNewUser: "New learners (no previous class enrollments)",
      limitPerAccount: "Up to {{limit}} per account",
      redeemedProgress: "Redeemed: {{used}}/{{limit}}",
      stockCount: "{{count}} left",
      benefitPercent: "{{percent}}% off tuition fee",
      benefitMaxCap: "(up to {{amount}})",
      benefitFixed: "Direct {{amount}} discount",
      conditions: {
        sponsorCatSpeak: "Applicable for CatSpeak",
        sponsorInstructor: "Applicable for Instructor",
        minOrder: "Minimum order {{amount}}",
        minLearners: "Minimum {{count}} learners",
        onlyNewUser: "New learners only",
        notCombineOther: "Cannot be combined with other offers",
        default: "Subject to offer terms and conditions.",
      },
      scopes: {
        all: "all courses on CatSpeak",
        specificCourses: "designated courses in this offer",
        specificClasses: "designated classes in this offer",
        specificInstructors: "classes by designated instructors",
        internalCourses: "internal CatSpeak courses",
        default: "eligible courses under this offer",
      },
      instructions: {
        step1:
          "Use your points to redeem this offer in the Redeem Vouchers section.",
        step2:
          "Your unique voucher code is only shown after successful redemption and saved in My Vouchers.",
        step3: "Enter the voucher code at checkout for {{scope}}.",
        step4:
          "Each voucher code can be used once and cannot be exchanged for cash.",
      },
      balanceSummary: "Available: {{available}} · Required: {{required}} {{unit}}",
      guestHint:
        "Log in to redeem this offer with your reward points. Your voucher code is only revealed after successful redemption.",
    },
  },
}

export default en

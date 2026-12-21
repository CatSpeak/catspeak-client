export const ja = {
  pointsAndOffers: {
    pageTitle: "ポイント＆特典管理",
    pageSubtitle:
      "ポイント残高の確認、ポイント獲得、お得な学習バウチャーへの交換ができます。",

    // Main Tabs
    tabs: {
      overview: "概要",
      exchange: "バウチャー交換",
      vault: "マイクーポン",
      history: "ポイント履歴",
    },

    // Banner
    banner: {
      currentPoints: "現在の保有ポイント",
      expiringNotice: "{{points}}ポイントが{{date}}に失効します",
      redeemNow: "今すぐバウチャーを交換",
      withinNext30Days: "今後30日以内",
    },

    // Guest CTA
    guest: {
      ctaTitle: "ログインしてポイントを貯めて特典と交換",
      ctaDescription:
        "CatSpeak アカウントを作成すると、学習やコース評価でポイントを貯め、お得な学費バウチャーと交換できます。",
      login: "ログイン",
      register: "今すぐ登録",
      offersTitle: "利用可能な特典",
    },

    // Guest Page
    guestPage: {
      pointsUnit: "ポイント",
      title: "ポイント特典＆オファー",
      subtitle: "学習でポイントを貯めて、学習バウチャーと交換しましょう。",
      bannerTitle: "たくさん学ぶほど、特典が広がる",
      bannerSubtitle: "ログインしてポイントを貯め始めましょう",
      login: "ログイン",
      register: "登録",
      earningTitle: "ポイントの貯め方",
      reviewTitle: "コースを評価",
      reviewSubtitle: "各レッスンの終了後",
      referralTitle: "友達を紹介",
      referralSubtitle: "友達が登録完了時",
      milestoneTitle: "学習パスを完了",
      milestoneSubtitle: "コース全体を修了時",
      voucherSectionTitle: "交換可能なバウチャー",
      loadErrorTitle: "特典を読み込めませんでした",
      emptyVouchers: "現在利用できる特典はありません",
      notFoundTitle: "特典が見つかりません",
      notFoundDesc: "この特典は存在しないか、削除されています。",
      back: "戻る",
    },

    // Guest Login Prompt Modal
    guestLoginModal: {
      title: "ログインしてバウチャーと交換",
      description: "ログイン後、このバウチャーに戻ります。",
      loginBtn: "ログイン",
      registerBtn: "登録",
      laterBtn: "後で",
    },

    // Exchange Confirm / Ineligible Modal
    confirmModal: {
      ineligibleTitle: "まだバウチャーと交換できません",
      close: "閉じる",
      missingPoints: "あと{{points}}ポイント不足しています。",
      titleWithName: "バウチャー「{{name}}」と交換しますか？",
      deductSummary:
        "{{cost}}ポイントを消費します。交換後の残りポイント：{{remaining}}。",
      title: "バウチャー交換の確認",
      cancel: "キャンセル",
      voucherLabel: "バウチャー",
      availablePoints: "保有ポイント",
      deductPoints: "消費ポイント",
      remainingPoints: "残りポイント",
      confirmBtn: "交換を確定",
    },

    // Overview Tab
    overview: {
      error: {
        loadTitle: "ポイントデータを読み込めませんでした",
        loadDesc:
          "ポイント情報の読み込み中にエラーが発生しました。もう一度お試しください。",
      },
      stats: {
        totalAccumulated: "累計獲得ポイント",
        redeemed: "交換済み",
        expiringSoon: "まもなく失効",
        expiringBefore: "{{date}}まで",
        pointsUnit: "ポイント",
        pts: "pt",
      },
      earningMethods: {
        title: "ポイント獲得方法",
        review: {
          title: "コースを評価",
          subtitle: "各レッスンの終了後",
        },
        referral: {
          title: "友達を紹介",
          subtitle: "友達が登録完了時",
        },
        milestone: {
          title: "学習コースを修了",
          subtitle: "コース全体を修了時",
        },
        teacherReview: {
          title: "講師を評価",
          subtitle: "各レッスンの終了後",
        },
      },
      recentActivities: {
        title: "最近のアクティビティ",
        viewAll: "すべて見る",
        empty: "最近のポイント履歴はありません。",
        earnedPoints: "ポイント獲得",
        spentPoints: "ポイント使用",
        earnCompleted: "獲得完了",
        redeemVoucher: "バウチャー交換",
        expiredPoints: "ポイント失効",
        pointsExpired: "ポイント失効",
      },
      readyToRedeem: {
        title: "すぐに交換可能",
        viewAll: "すべて見る",
        empty:
          "現在のポイントで交換可能なバウチャーはありません。ポイントを貯めましょう！",
      },
    },

    // Exchange Tab
    exchange: {
      error: {
        loadTitle: "バウチャー一覧を読み込めませんでした",
        loadDesc:
          "バウチャー一覧の読み込み中にエラーが発生しました。もう一度お試しください。",
      },
      searchPlaceholder: "バウチャーや特典を検索...",
      filterLabel: "絞り込み:",
      categories: {
        all: "すべて",
        redeemable: "すぐに交換可能",
      },
      types: {
        all: "すべてのタイプ",
        percentage: "割引率（%）",
        fixed: "定額割引",
      },
      empty: {
        title: "該当するバウチャーが見つかりません",
        subtitle:
          "別のキーワードで検索するか、フィルターを変更してください。",
      },
    },

    // Vault Tab
    vault: {
      error: {
        loadTitle: "マイクーポンを読み込めませんでした",
        loadDesc:
          "マイクーポンの読み込み中にエラーが発生しました。もう一度お試しください。",
      },
      subTabs: {
        unused: "未使用",
        used: "使用済み",
        expired: "期限切れ",
      },
      empty: {
        title: "この項目にバウチャーはありません",
        subtitle:
          "学習アクティビティを通じてポイントを貯め、お得な特典と交換できます。",
        exploreAction: "特典を探す",
      },
      item: {
        badgeUnused: "未使用",
        badgeUsed: "使用済み",
        badgeExpired: "期限切れ",
        copyCode: "コードをコピー",
        useNow: "今すぐ使う",
        copyTooltip: "コードをコピー",
        usedDate: "利用日時: {{date}}",
        expiryDate: "有効期限: {{date}}",
        voucherLabel: "バウチャー",
        percentDiscountDesc: "決済時に受講料が{{percent}}%割引",
        fixedDiscountDesc: "お会計から直接{{amount}}割引",
      },
    },

    // History Tab
    history: {
      filters: {
        all: "すべて",
        earn: "獲得 (+)",
        spend: "使用 (-)",
      },
      table: {
        activity: "アクティビティ",
        time: "日時",
        points: "ポイント",
      },
      pagination: {
        pageInfo: "ページ {{page}}（最大 {{pageSize}} 件表示/ページ）",
        prev: "前へ",
        next: "次へ",
      },
      empty: {
        title: "ポイント履歴がありません",
        subtitle:
          "コースを修了したりアクティビティに参加してポイントを獲得しましょう！",
      },
    },

    // Voucher Card
    cards: {
      redeemNow: "今すぐ交換",
      redeemNowArrow: "今すぐ交換 →",
      outOfStock: "在庫切れ",
      unavailable: "利用不可",
      notEligible: "条件未達成",
      needMorePoints: "あと{{points}}ポイント必要",
      redeemDeadline: "交換期限：{{date}}",
      validDays: "有効期間 {{days}}日",
      validDaysFull: "有効期限 {{days}}日",
      valid30Days: "有効期間 30日",
      valid30DaysShort: "有効期限 30日",
      stockRemaining: "残り: {{stock}}点",
      percentDiscountBadge: "{{percent}}%割引",
      fixedDiscountBadge: "{{amount}}割引",
      defaultCondition: "コース・クラスの決済時に適用可能",
      noExpiry: "無期限",
      expired: "期限切れ",
      paused: "一時停止中",
      redeemVoucher: "バウチャーと交換",
      viewDetail: "詳細を見る",
    },

    // Modals
    modals: {
      confirm: {
        title: "バウチャー交換の確認",
        prompt:
          "このバウチャーを{{points}}ポイントで交換してもよろしいですか？",
        voucherLabel: "バウチャー",
        availablePoints: "保有ポイント",
        deductPoints: "消費ポイント",
        remainingPoints: "交換後の残高",
        cancel: "キャンセル",
        confirmBtn: "交換を確定",
      },
      processing: {
        title: "バウチャー交換を処理中...",
        subtitle: "少々お待ちください。このウィンドウを閉じないでください",
      },
      success: {
        title: "バウチャーの交換が完了しました！",
        message: "バウチャー「{{title}}」がマイクーポンに追加されました。",
        codeLabel: "バウチャーコード",
        copyTooltip: "コードをコピー",
        validUntil: "有効期限: {{date}}",
        defaultExpiry: "30日後",
        viewVaultBtn: "マイクーポンを見る",
        closeBtn: "閉じる",
      },
      error: {
        networkTitle: "接続できません",
        networkDesc:
          "技術的なエラーまたはネットワーク切断が発生しました。ポイントは消費されていません。もう一度お試しください。",
        errorCode: "エラーコード: {{code}}",
        retryBtn: "再試行",
        closeBtn: "閉じる",
        outOfStockTitle: "在庫がなくなりました",
        outOfStockDesc:
          "申し訳ございません。確認中にこのバウチャーの在庫がなくなりました。ポイントは消費されていません。",
        chooseAnotherBtn: "他の特典を選ぶ",
      },
    },

    // Toasts & Notifications
    toasts: {
      copySuccess: "クーポンコード{{code}}をクリップボードにコピーしました！",
      copySuccessSimple: "コード{{code}}をコピーしました！",
      redeemSuccess: "バウチャーを交換しました！",
      outOfStockError: "このバウチャーは在庫切れです！",
      needMorePointsError:
        "このバウチャーを交換するにはあと{{points}}ポイント必要です！",
      cannotRedeemNow: "現在バウチャーを交換できません。",
      appliedVoucherInfo:
        "コード{{code}}を選択しました。コースの決済時に適用できます！",
      voucherExpired: "このバウチャーは有効期限が切れています。",
      voucherPaused: "このバウチャーは一時的に交換を停止しています。",
      useVoucherGuide:
        "コース一覧へ移動します。コースを選択して決済時にコードを入力してください。",
    },

    // Offer Detail
    detail: {
      currencyFormat: "{{amount}} VND",
      status: {
        available: "利用可能",
        outOfStock: "在庫切れ",
        expired: "期限切れ",
        paused: "一時停止中",
      },
      reasons: {
        expired: "この特典は交換期限が切れています",
        paused: "この特典は一時的に適用を停止しています",
        outOfStock: "この特典は交換枠がなくなりました",
        limitReached: "交換上限に達しました（{{limit}}回）",
        notEligibleAudience: "新規受講生限定（クラス受講経験がない方）",
        insufficientPoints: "あと{{points}}ポイント不足しています。",
      },
      sections: {
        conditionsAndPeriod: "条件・有効期限",
        usageInstructions: "使い方",
      },
      fields: {
        audience: "対象者",
        redeemDeadline: "交換期限",
        usageDeadline: "利用期限",
        redemptionLimit: "交換回数上限",
        remainingStock: "残り交換枠",
        conditions: "適用条件",
      },
      audienceAll: "すべてのCatSpeak受講生",
      audienceNewUser: "新規受講生（クラス受講経験がない方）",
      limitPerAccount: "1アカウントあたり最大{{limit}}回",
      redeemedProgress: "交換済み：{{used}}/{{limit}}",
      stockCount: "残り{{count}}枠",
      benefitPercent: "受講料{{percent}}%割引",
      benefitMaxCap: "（最大{{amount}}）",
      benefitFixed: "{{amount}}直接割引",
      conditions: {
        sponsorCatSpeak: "CatSpeak対象",
        sponsorInstructor: "講師対象",
        minOrder: "最低注文金額 {{amount}}",
        minLearners: "{{count}}名以上の受講生が対象",
        onlyNewUser: "新規受講生限定",
        notCombineOther: "他の特典との併用不可",
        default: "特典の規定に基づいて適用されます。",
      },
      scopes: {
        all: "CatSpeakのすべてのコース",
        specificCourses: "特典で指定されたコース",
        specificClasses: "特典で指定されたクラス",
        specificInstructors: "指定講師のクラス",
        internalCourses: "CatSpeakの内部コース",
        default: "特典の規定に基づく対象コース",
      },
      instructions: {
        step1:
          "「バウチャー交換」セクションでポイントを使ってこの特典と交換します。",
        step2:
          "専用のバウチャーコードは交換成功後にのみ表示され、「マイクーポン」に保存されます。",
        step3: "{{scope}}の決済時にバウチャーコードを入力してください。",
        step4:
          "バウチャーコードは1回のみ使用可能で、現金との交換はできません。",
      },
      balanceSummary: "保有ポイント：{{available}} · 必要：{{required}} {{unit}}",
      guestHint:
        "ログインするとポイントでこの特典と交換できます。バウチャーコードは交換成功後にのみ表示されます。",
    },
  },
}

export default ja

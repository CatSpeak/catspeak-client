export function getNumberLocale(language) {
  if (language === "en") return "en-US"
  if (language === "ja") return "ja-JP"
  if (language === "zh") return "zh-CN"
  return "vi-VN"
}

export function formatCurrencyAmount(amount, language, detailT) {
  const num = Number(amount || 0).toLocaleString(getNumberLocale(language))
  const template =
    detailT?.currencyFormat ||
    (language === "vi" ? "{{amount}} đ" : "{{amount}} VND")
  return template.replace("{{amount}}", num)
}

export function formatDiscountSymbol(discountType, language) {
  if (String(discountType || "").toLowerCase() === "percentage") {
    return "%"
  }
  return language === "vi" ? "đ" : "₫"
}

export function formatCompactFixedAmount(amount, language, detailT) {
  const value = Number(amount || 0)
  if (!language || language === "vi") {
    return value >= 1000 ? `${value / 1000}k` : `${value}đ`
  }
  return formatCurrencyAmount(value, language, detailT)
}

export function formatDiscountBadge(
  discountType,
  discountValue,
  cardsT,
  language,
  detailT
) {
  if (String(discountType || "").toLowerCase() === "percentage") {
    return (cardsT?.percentDiscountBadge || "Giảm {{percent}}%").replace(
      "{{percent}}",
      String(discountValue ?? 0)
    )
  }
  const formatted = formatCompactFixedAmount(discountValue, language, detailT)
  return (cardsT?.fixedDiscountBadge || "Giảm {{amount}}").replace(
    "{{amount}}",
    formatted
  )
}

export function getLocalizedIneligibleReason(item, missingPoints, pt, language) {
  const code = String(item?.notRedeemableReasonCode || "")
    .trim()
    .toUpperCase()

  switch (code) {
    case "EXPIRED":
      return pt?.detail?.reasons?.expired || "Ưu đãi đã hết hạn đổi"
    case "PAUSED":
      return pt?.detail?.reasons?.paused || "Ưu đãi hiện tạm ngừng áp dụng"
    case "OUT_OF_STOCK":
      return pt?.detail?.reasons?.outOfStock || "Ưu đãi đã hết lượt đổi"
    case "LIMIT_REACHED":
      return (
        pt?.detail?.reasons?.limitReached ||
        "Đã đạt giới hạn ({{limit}} lượt)"
      ).replace("{{limit}}", String(item?.limitPerUser ?? 0))
    case "NOT_ELIGIBLE_AUDIENCE":
      return (
        pt?.detail?.reasons?.notEligibleAudience ||
        "Chỉ dành cho học viên mới (chưa từng đăng ký lớp học)"
      )
    case "INSUFFICIENT_POINTS": {
      const formattedMissing = Number(
        missingPoints ?? item?.missingPoints ?? 0,
      ).toLocaleString(getNumberLocale(language))
      return (
        pt?.detail?.reasons?.insufficientPoints ||
        pt?.cards?.needMorePoints ||
        "Cần thêm {{points}} điểm"
      ).replace("{{points}}", formattedMissing)
    }
    default:
      break
  }

  if (Number(missingPoints) > 0) {
    const formattedMissing = Number(missingPoints).toLocaleString(
      getNumberLocale(language),
    )
    return (
      pt?.cards?.needMorePoints ||
      pt?.toasts?.needMorePointsError ||
      "Cần thêm {{points}} điểm"
    ).replace("{{points}}", formattedMissing)
  }

  return (
    item?.notRedeemableReason ||
    pt?.toasts?.cannotRedeemNow ||
    "Không thể đổi voucher vào lúc này."
  )
}

export function getLocalizedTargetAudience(detail, pt) {
  if (typeof detail?.isOnlyNewUser === "boolean") {
    return detail.isOnlyNewUser
      ? pt?.detail?.audienceNewUser ||
          "Học viên mới (chưa từng đăng ký lớp học)"
      : pt?.detail?.audienceAll || "Tất cả học viên CatSpeak"
  }
  return (
    detail?.targetAudienceLabel ||
    pt?.detail?.audienceAll ||
    "Tất cả học viên CatSpeak"
  )
}

export function getLocalizedBenefitSummary(detail, pt, language) {
  const dt = pt?.detail || {}
  const discountType = String(detail?.discountType || "").toLowerCase()

  if (discountType === "percentage" && detail?.discountValue != null) {
    const percent = Number(detail.discountValue).toLocaleString(
      getNumberLocale(language)
    )
    let summary = (dt.benefitPercent || "Giảm {{percent}}% học phí").replace(
      "{{percent}}",
      percent
    )
    if (Number(detail?.maxDiscountAmount) > 0) {
      summary +=
        " " +
        (dt.benefitMaxCap || "(tối đa {{amount}})").replace(
          "{{amount}}",
          formatCurrencyAmount(detail.maxDiscountAmount, language, dt)
        )
    }
    return summary
  }

  if (
    (discountType === "fixedamount" || discountType === "fixed") &&
    detail?.discountValue != null
  ) {
    return (dt.benefitFixed || "Giảm trực tiếp {{amount}}").replace(
      "{{amount}}",
      formatCurrencyAmount(detail.discountValue, language, dt)
    )
  }

  return detail?.benefitSummary || ""
}

export function getLocalizedConditions(detail, pt, language) {
  const dt = pt?.detail || {}
  const ct = dt.conditions || {}
  const parts = []

  if (detail?.sponsorType) {
    const sp = String(detail.sponsorType).toLowerCase()
    if (sp === "catspeak") {
      parts.push(ct.sponsorCatSpeak || "Áp dụng cho CatSpeak")
    } else if (sp === "instructor" || sp === "teacher") {
      parts.push(ct.sponsorInstructor || "Áp dụng cho Giáo viên")
    }
  }

  if (Number(detail?.minOrderAmount) > 0) {
    parts.push(
      (ct.minOrder || "Đơn tối thiểu {{amount}}").replace(
        "{{amount}}",
        formatCurrencyAmount(detail.minOrderAmount, language, dt)
      )
    )
  }

  if (Number(detail?.minLearners) > 1) {
    parts.push(
      (ct.minLearners || "Áp dụng từ {{count}} học viên").replace(
        "{{count}}",
        String(detail.minLearners)
      )
    )
  }

  if (detail?.isOnlyNewUser) {
    parts.push(ct.onlyNewUser || "Chỉ dành cho học viên mới")
  }

  if (detail?.isNotCombineOther) {
    parts.push(ct.notCombineOther || "Không kết hợp với ưu đãi khác")
  }

  if (parts.length > 0) return parts.join("; ")
  if (detail?.conditions) return String(detail.conditions).trim()
  return ct.default || "Áp dụng theo quy định của ưu đãi."
}

export function getLocalizedUsageInstructions(detail, pt) {
  const dt = pt?.detail || {}
  const ins = dt.instructions

  if (!ins || (!ins.step1 && !ins.step2 && !ins.step3 && !ins.step4)) {
    return Array.isArray(detail?.usageInstructions)
      ? detail.usageInstructions.filter(
          (s) => typeof s === "string" && s.trim().length > 0
        )
      : []
  }

  const sc = dt.scopes || {}
  const scopeType = String(detail?.scopeType || "").toLowerCase()
  let scopeLabel
  switch (scopeType) {
    case "all":
      scopeLabel = sc.all
      break
    case "specificcourses":
      scopeLabel = sc.specificCourses
      break
    case "specificclasses":
      scopeLabel = sc.specificClasses
      break
    case "specificinstructors":
      scopeLabel = sc.specificInstructors
      break
    case "internalcourses":
      scopeLabel = sc.internalCourses
      break
    default:
      scopeLabel = sc.default
      break
  }

  return [
    ins.step1,
    ins.step2,
    (ins.step3 || "").replace("{{scope}}", scopeLabel || ""),
    ins.step4,
  ].filter((s) => typeof s === "string" && s.trim().length > 0)
}

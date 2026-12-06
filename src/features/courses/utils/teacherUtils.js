/**
 * Utilities for Teacher Exploration & Public Profile
 */

/**
 * BR-EX-GV-01: Lấy 2 chữ cái đầu viết hoa cho avatar mặc định
 * Quy tắc: Ký tự đầu tiên của từ đầu + ký tự đầu tiên của từ cuối
 * Ví dụ: "Nguyễn Bình" -> "NB", "Lâm Gia Bảo" -> "LB", "Emma Johnson" -> "EJ"
 */
export const getTeacherInitials = (name) => {
  if (!name || typeof name !== "string") return "GV"
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "GV"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  const first = parts[0].charAt(0)
  const last = parts[parts.length - 1].charAt(0)
  return (first + last).toUpperCase()
}

const SYNTHESIZED_HEADLINE_LANGUAGE_MAP = {
  "giảng viên tiếng anh": "English",
  "giảng viên tiếng trung": "Chinese",
  "giảng viên tiếng nhật": "Japanese",
  "giảng viên tiếng việt": "Vietnamese",
}

/**
 * BR-EX-GV-03: Chuyên môn của giảng viên với fallback nếu trống.
 * Headline do backend tự tổng hợp ("Giảng viên Tiếng Anh"...) được dịch lại
 * theo locale hiện tại; headline giảng viên tự nhập được giữ nguyên.
 */
export const getTeacherHeadline = (
  teacher,
  fallbackText = "Giảng viên ngôn ngữ",
  languageTemplate = "Giảng viên {{languages}}",
  languageMap = null,
) => {
  const rawHeadline = teacher?.headline?.trim() || ""
  if (rawHeadline) {
    const normalized = rawHeadline.toLowerCase()
    if (normalized === "giảng viên") {
      // Fall through to localized teacher.languages or fallbackText
    } else if (SYNTHESIZED_HEADLINE_LANGUAGE_MAP[normalized]) {
      const enumKey = SYNTHESIZED_HEADLINE_LANGUAGE_MAP[normalized]
      const localizedLang = formatCourseLanguage(enumKey, languageMap)
      return languageTemplate.replace("{{languages}}", localizedLang)
    } else {
      return rawHeadline
    }
  }
  if (Array.isArray(teacher?.languages) && teacher.languages.length > 0) {
    const langs = teacher.languages
      .map((l) => {
        const raw =
          typeof l === "string" ? l : l?.name || l?.languageName || l?.language
        return languageMap ? formatCourseLanguage(raw, languageMap) : raw
      })
      .filter(Boolean)
      .join(", ")
    if (langs) {
      return languageTemplate.replace("{{languages}}", langs)
    }
  }
  return fallbackText
}

/**
 * Định dạng số với dấu chấm phân cách hàng nghìn (ví dụ 1240 -> "1.240")
 */
export const formatTeacherNumber = (num) => {
  if (num == null || isNaN(Number(num))) return "0"
  return Number(num).toLocaleString("vi-VN")
}

/**
 * Map a raw language enum (ENGLISH, CHINESE...) to the localized label.
 * Vietnamese display names coming from legacy backend payloads are mapped
 * back to their enum key first. Falls back to a capitalized enum value when
 * the locale has no entry.
 */
const LANGUAGE_NAME_ALIASES = {
  "tiếng anh": "English",
  "tiếng trung": "Chinese",
  "tiếng nhật": "Japanese",
  "tiếng việt": "Vietnamese",
  anh: "English",
  trung: "Chinese",
  nhật: "Japanese",
  việt: "Vietnamese",
}

export const formatCourseLanguage = (language, languages) => {
  if (!language) return ""
  const raw = String(language).trim()
  if (!raw) return ""
  const aliased = LANGUAGE_NAME_ALIASES[raw.toLowerCase()]
  if (aliased) {
    return languages?.[aliased] || aliased
  }
  const key = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
  return languages?.[key] || key
}

/**
 * BR-EX-GV-04: Format rating 1 chữ số thập phân.
 * Không bịa điểm: giảng viên chưa có đánh giá trả về "—" (caller tự ẩn sao).
 */
export const formatRating = (rating) => {
  if (rating == null || rating === "" || isNaN(Number(rating))) return "—"
  const val = Number(rating)
  return val.toFixed(1)
}

/**
 * Identifier dùng cho URL trang cá nhân GV (/explore/teachers/{slugOrId}).
 * Item từ GET /explore/teachers có thể không có slug/id — fallback accountId.
 */
export const getTeacherSlugOrId = (teacher) =>
  teacher?.slug || teacher?.id || teacher?.accountId

/**
 * Tổng số giảng viên từ envelope response explore/teachers (backend trả `pagination.total`).
 */
export const getExploreTeachersTotal = (data) => {
  const pagination = data?.pagination || {}
  return Number(pagination.total || data?.total || 0)
}

/**
 * Text số lớp đang mở trên card (SRS EX-GV-01): = 0 hiển thị nhãn rỗng.
 * Caller truyền nhãn đã localize ({ zeroLabel, template }) để không
 * hard-code tiếng Việt trong utility.
 */
export const formatActiveClassesText = (count, options = {}) => {
  const n = Number(count) || 0
  const zeroLabel = options?.zeroLabel ?? "Không có lớp đang mở"
  const template = options?.template ?? "{{count}} lớp đang mở"
  return n === 0 ? zeroLabel : template.replace("{{count}}", String(n))
}

/**
 * BR-EX-GV-08: Màu trạng thái số chỗ còn lại
 * - Còn > 5 chỗ: Xanh lá ("green", #047857)
 * - Còn 1 - 5 chỗ: Vàng cam ("yellow", #B45309)
 * - Hết chỗ (0): Đỏ ("red", #DC2626)
 */
export const getSlotStatusColor = (remainingSlots) => {
  const slots = Number(remainingSlots) || 0
  if (slots > 5) {
    return {
      status: "green",
      textColor: "text-emerald-700 dark:text-emerald-400",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/40",
      borderColor: "border-emerald-200 dark:border-emerald-800/60",
      hex: "#047857",
    }
  }
  if (slots >= 1) {
    return {
      status: "yellow",
      textColor: "text-amber-700 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-950/40",
      borderColor: "border-amber-200 dark:border-amber-800/60",
      hex: "#B45309",
    }
  }
  return {
    status: "red",
    textColor: "text-red-700 dark:text-red-400",
    bgColor: "bg-red-50 dark:bg-red-950/40",
    borderColor: "border-red-200 dark:border-red-800/60",
    hex: "#DC2626",
  }
}

/**
 * Format giá tiền theo locale hiện tại (ví dụ 900000 -> "900.000đ").
 * `options.locale` cho phép caller truyền locale (vi-VN/en-US/zh-CN/ja-JP)
 * thay vì luôn dùng "vi-VN".
 */
export const formatTeacherPrice = (
  price,
  freeLabel = "Miễn phí",
  options = {},
) => {
  const locale = options?.locale || "vi-VN"
  const currencySuffix = options?.currencySuffix ?? "đ"
  if (price == null || isNaN(Number(price))) return `0${currencySuffix}`
  const val = Number(price)
  if (val === 0) return freeLabel
  return `${val.toLocaleString(locale)}${currencySuffix}`
}


import { MessageSquare, FileText, Users, GraduationCap, PenSquare, BookOpen } from "lucide-react"
import { DEFAULT_CLASS_FEE_TIERS } from "../data/courseFormOptions.js"
import defaultCourseThumbnail from "@/shared/assets/backgrounds/background-account.png"
import { ensureDate } from "@/shared/utils/dateUtils"

export { defaultCourseThumbnail, defaultCourseThumbnail as DEFAULT_COURSE_THUMBNAIL }

const CARD_GRADIENTS = [
  "from-[#8B5CF6]/20 to-[#C084FC]/20 text-[#8B5CF6]",
  "from-[#F97316]/20 to-[#FDBA74]/20 text-[#F97316]",
  "from-[#10B981]/20 to-[#6EE7B7]/20 text-[#047857]",
  "from-[#EC4899]/20 to-[#FBCFE8]/20 text-[#EC4899]",
  "from-[#3B82F6]/20 to-[#93C5FD]/20 text-[#3B82F6]",
]
const CARD_ICONS = [MessageSquare, FileText, Users, GraduationCap, PenSquare, BookOpen]

export function getCourseGradientAndIcon(index) {
  return {
    gradient: CARD_GRADIENTS[index % CARD_GRADIENTS.length],
    icon: CARD_ICONS[index % CARD_ICONS.length],
  }
}

export const getCourseLocale = (language) => (
  language === "vi" ? "vi-VN" : language === "zh" ? "zh-CN" : "en-US"
)

export function formatToYYYYMMDD(isoStr) {
  if (!isoStr) return ""
  try {
    const d = ensureDate(isoStr)
    if (!d || Number.isNaN(d.getTime())) return ""
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  } catch {
    return ""
  }
}

export const stripHtmlToText = (html) => {
  if (!html || typeof html !== "string") return ""
  try {
    if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
      const parser = new DOMParser()
      const doc = parser.parseFromString(html, "text/html")
      return (doc.body.textContent || "").replace(/\s+/g, " ").trim()
    }
  } catch {
    // fallback
  }
  return html.replace(/<[^>]*>/g, " ").replace(/&[a-z0-9]+;/gi, " ").replace(/\s+/g, " ").trim()
}



/**
 * ═══════════════════════════════════════════════════════════════════
 *  Course Utilities — Client-side business logic
 *  Based on SRS BR19 (Fee tiers) and BR11 (Currency formatting)
 *
 *  These are pure functions — no API calls needed.
 *  Scale to custom needs.
 * ═══════════════════════════════════════════════════════════════════
 */

// ─── BR19 Fee Tiers (default, can be overridden by server data) ─
/**
 * Get the fee tier for a given number of slots.
 * @param {number} slots - Number of student slots
 * @param {Array} [tiers] - Optional custom fee tiers from server
 * @returns {{ openingFee: number, commissionRate: number, minSlots: number, maxSlots: number }}
 */
export function getFeeTier(slots, tiers = DEFAULT_CLASS_FEE_TIERS) {
  if (!Array.isArray(tiers) || tiers.length === 0) {
    return { minSlots: 1, maxSlots: Infinity, openingFee: 0, commissionRate: 0 }
  }
  const s = parseInt(slots, 10) || 0
  for (const t of tiers) {
    const min = t.minSlots ?? t.minSlot ?? 1
    const max = t.maxSlots ?? t.maxSlot ?? Infinity
    if (s >= min && (max === null || max === undefined || s <= max)) {
      const comm = t.commissionRate ?? (t.commissionPercent !== undefined ? (t.commissionPercent <= 1 ? t.commissionPercent * 100 : t.commissionPercent) : 0)
      return {
        minSlots: min,
        maxSlots: max,
        openingFee: t.openingFee ?? 0,
        commissionRate: comm,
      }
    }
  }
  const last = tiers[tiers.length - 1]
  const min = last.minSlots ?? last.minSlot ?? 1
  const comm = last.commissionRate ?? (last.commissionPercent !== undefined ? (last.commissionPercent <= 1 ? last.commissionPercent * 100 : last.commissionPercent) : 0)
  return {
    minSlots: min,
    maxSlots: Infinity,
    openingFee: last.openingFee ?? 0,
    commissionRate: comm,
  }
}

/**
 * Get the opening fee for a given number of slots.
 * @param {number} slots
 * @param {Array} [tiers]
 * @returns {number} Opening fee in VND
 */
export function getOpeningFee(slots, tiers) {
  return getFeeTier(slots, tiers).openingFee
}

/**
 * Get the commission rate (%) for a given number of slots.
 * @param {number} slots
 * @param {Array} [tiers]
 * @returns {number} Commission rate as percentage (e.g. 10, 12, 15, 20)
 */
export function getCommissionRate(slots, tiers) {
  return getFeeTier(slots, tiers).commissionRate
}

/**
 * Calculate the net amount a teacher receives per student.
 * Formula: tuition - (tuition * commissionRate / 100)
 * @param {number} tuition - Tuition fee per student (VND)
 * @param {number} slots - Number of student slots
 * @param {Array} [tiers]
 * @returns {number} Net income per student (VND)
 */
export function calculateNetPerStudent(tuition, slots, tiers) {
  const rate = getCommissionRate(slots, tiers)
  return tuition - (tuition * rate) / 100
}

/**
 * Calculate all fee details for a class creation form.
 * @param {number} slots - Number of student slots
 * @param {number} tuitionPerStudent - Fee each student pays
 * @param {Array} [tiers]
 * @returns {{ openingFee: number, commissionRate: number, netPerStudent: number, commissionPerStudent: number }}
 */
export function calculateFees(slots, tuitionPerStudent, tiers) {
  const tier = getFeeTier(slots, tiers)
  const commissionPerStudent = (tuitionPerStudent * tier.commissionRate) / 100
  const netPerStudent = tuitionPerStudent - commissionPerStudent

  return {
    openingFee: tier.openingFee,
    commissionRate: tier.commissionRate,
    netPerStudent,
    commissionPerStudent,
  }
}

/**
 * Format a number as Vietnamese currency (BR11).
 * Uses dot (.) as thousands separator.
 * @param {number} amount - Amount in VND
 * @returns {string} Formatted string, e.g. "200.000"
 */
export function formatCurrency(amount) {
  if (amount == null || isNaN(amount)) return "0"
  return Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
}

/**
 * Format currency with unit suffix.
 * @param {number} amount
 * @returns {string} e.g. "200.000đ"
 */
export function formatCurrencyVND(amount) {
  return `${formatCurrency(amount)}đ`
}

/**
 * Single source of truth for status -> tone.
 * Every status surface (pills, cards, tables, session panels) resolves its
 * palette through this map so the same status never gets two different colors.
 * All tones keep >= 4.5:1 contrast in light and dark mode.
 */
export const STATUS_TONE_CLASSES = {
  success: {
    bgClass: "bg-emerald-50 dark:bg-emerald-950/85",
    textClass: "text-emerald-800 dark:text-emerald-400",
    dotClass: "bg-emerald-600",
    hasPing: false,
  },
  info: {
    bgClass: "bg-blue-50 dark:bg-blue-950/85",
    textClass: "text-blue-700 dark:text-blue-300",
    dotClass: "bg-blue-600",
    hasPing: false,
  },
  warning: {
    bgClass: "bg-amber-50 dark:bg-amber-950/85",
    textClass: "text-amber-800 dark:text-amber-300",
    dotClass: "bg-amber-600",
    hasPing: false,
  },
  danger: {
    bgClass: "bg-rose-50 dark:bg-rose-950/85",
    textClass: "text-rose-700 dark:text-rose-300",
    dotClass: "bg-rose-600",
    hasPing: false,
  },
  neutral: {
    bgClass: "bg-gray-100 dark:bg-[#2A2A2A]",
    textClass: "text-gray-700 dark:text-gray-300",
    dotClass: null,
    hasPing: false,
  },
}

const STATUS_TONE_BY_STATUS = {
  LIVE: "danger",
  TEACHING: "success",
  OPEN: "info",
  OPEN_ENROLLMENT: "info",
  OPEN_FOR_ENROLLMENT: "info",
  UPCOMING: "info",
  SCHEDULED: "info",
  NOT_STARTED: "warning",
  ARCHIVED: "neutral",
  FINISHED: "neutral",
  COMPLETED: "neutral",
  CLOSED: "neutral",
}

export const resolveStatusTone = (status) =>
  STATUS_TONE_BY_STATUS[String(status || "").trim().toUpperCase()] || "neutral"

export const getStatusToneClasses = (status) =>
  STATUS_TONE_CLASSES[resolveStatusTone(status)]

/**
 * Status display config (kept for existing consumers). Derived from the tone
 * map so it can never drift from CourseStatusPill again.
 */
export const CLASS_STATUS_CONFIG = Object.keys(STATUS_TONE_BY_STATUS).reduce(
  (config, status) => {
    config[status] = { ...getStatusToneClasses(status) }
    return config
  },
  {},
)
CLASS_STATUS_CONFIG.LIVE = { ...CLASS_STATUS_CONFIG.LIVE, hasPing: true }

/**
 * Enrollment badge state -> tone classes. "closed" and "full" must never be
 * green: a full or archived class is not an invitation to enroll.
 */
export const ENROLLMENT_STATE_CLASSES = {
  open: "text-emerald-700 dark:text-emerald-300",
  low: "text-amber-700 dark:text-amber-300",
  full: "text-rose-700 dark:text-rose-300",
  closed: "text-gray-600 dark:text-gray-300",
}

export const resolveEnrollmentState = ({
  remainingSlots,
  isCourseItem = false,
  hasOpenClasses = true,
  classStatus,
} = {}) => {
  const status = String(classStatus || "").trim().toUpperCase()
  if (
    status === "ARCHIVED"
    || status === "FINISHED"
    || status === "COMPLETED"
    || status === "CLOSED"
  ) {
    return "closed"
  }
  if (isCourseItem && !hasOpenClasses) return "closed"
  if (remainingSlots == null) return "open"
  const slots = Number(remainingSlots)
  if (!Number.isFinite(slots)) return "open"
  if (slots <= 0) return "full"
  if (slots <= 2) return "low"
  return "open"
}

export const getEnrollmentStateClasses = (state) =>
  ENROLLMENT_STATE_CLASSES[state] || ENROLLMENT_STATE_CLASSES.open

export const resolveSessionPillStatus = ({
  classStatus,
  startTime,
  endTime,
  nowMs = Date.now(),
  liveWindowBeforeMs = 15 * 60 * 1000,
} = {}) => {
  const upper = String(classStatus || "").trim().toUpperCase()
  if (upper === "LIVE") return "LIVE"
  const startDate = ensureDate(startTime)
  const endDate = ensureDate(endTime)
  const startMs = startDate ? startDate.getTime() : NaN
  const endMs = endDate ? endDate.getTime() : NaN

  if (Number.isFinite(startMs)) {
    if (
      Number.isFinite(endMs) &&
      nowMs >= startMs - liveWindowBeforeMs &&
      nowMs <= endMs
    ) {
      return "LIVE"
    }
    if (
      !Number.isFinite(endMs) &&
      nowMs >= startMs - liveWindowBeforeMs &&
      nowMs <= startMs + 2 * 60 * 60 * 1000
    ) {
      return "LIVE"
    }
    if (
      startMs > nowMs &&
      (upper === "TEACHING" || upper === "SCHEDULED" || !upper)
    ) {
      return "UPCOMING"
    }
  } else if (upper === "TEACHING") {
    return "UPCOMING"
  }
  return upper || ""
}

/**
 * Attendance status config (BR14)
 */
export const ATTENDANCE_STATUS = {
  PRESENT: { color: "#22C55E" },
  ABSENT_EXCUSED: { color: "#3B82F6" },
  ABSENT_UNEXCUSED: { color: "#EF4444" },
}







export const getSafeMediaUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) return null

  try {
    const trimmedValue = value.trim()
    const hasControlCharacter = [...trimmedValue].some((character) => {
      const codePoint = character.codePointAt(0)
      return codePoint <= 31 || codePoint === 127
    })
    if (
      hasControlCharacter
      || trimmedValue.startsWith("#")
      || trimmedValue.startsWith("//")
      || trimmedValue.includes("\\")
    ) {
      return null
    }

    const schemeMatch = trimmedValue.match(/^([a-z][a-z0-9+.-]*):/i)
    if (schemeMatch && !["http", "https"].includes(schemeMatch[1].toLowerCase())) {
      return null
    }

    const baseUrl = typeof window !== "undefined"
      ? window.location.origin
      : "https://localhost"
    const parsedUrl = new URL(trimmedValue, baseUrl)
    if (
      !["http:", "https:"].includes(parsedUrl.protocol)
      || parsedUrl.username
      || parsedUrl.password
    ) {
      return null
    }

    return parsedUrl.href
  } catch {
    return null
  }
}

const toNullableCount = (value) => {
  if (value === null || value === undefined || value === "") return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

/**
 * Resolve the number of enrolled learners for a class/course card.
 * Prefer a real explicit count; otherwise derive it from capacity - remainingSlots.
 * A stale explicit zero never hides a positive derived count, and nothing is
 * fabricated when neither source exists.
 */
export const getEnrolledClassCount = (classData) => {
  if (!classData || typeof classData !== "object" || Array.isArray(classData)) {
    return null
  }

  const explicitCounts = [
    classData.enrolledCount,
    classData.studentCount,
    classData.enrolledStudents,
  ]
    .map(toNullableCount)
    .filter((value) => value !== null)
  const explicitCount = explicitCounts.length > 0
    ? Math.max(...explicitCounts)
    : null

  const capacity = toNullableCount(
    classData.capacity ?? classData.slots ?? classData.maxStudents,
  )
  const remainingSlots = toNullableCount(classData.remainingSlots)
  const derivedCount = capacity !== null && remainingSlots !== null
    ? Math.max(0, capacity - remainingSlots)
    : null

  if (
    (explicitCount === null || explicitCount === 0) &&
    derivedCount !== null &&
    derivedCount > 0
  ) {
    return derivedCount
  }
  return explicitCount ?? derivedCount
}

export const formatEnrolledCount = (count, { courses, capacity } = {}) => {
  if (count == null) return null

  const countLabel = capacity == null ? count : `${count} / ${capacity}`
  return (courses?.enrolledCountLabel || "{{count}} đã đăng ký")
    .replace("{{count}}", countLabel)
}

export const formatClassEnrollment = (classData, courses) => {
  const capacity = Number(
    classData?.capacity ?? classData?.slots ?? classData?.maxStudents,
  )
  return formatEnrolledCount(getEnrolledClassCount(classData), {
    courses,
    capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : undefined,
  })
}

export const getClassEnrollmentIssue = ({
  classData,
  nowMs = Date.now(),
}) => {
  if (!classData || typeof classData !== "object" || Array.isArray(classData)) {
    return "unavailable"
  }

  const classId = classData.id == null ? "" : String(classData.id)
  if (!classId) return "unavailable"

  const status = typeof classData.status === "string"
    ? classData.status.trim().toUpperCase()
    : ""
  if (status === "UPCOMING") {
    return "upcoming"
  }
  const closedStatuses = ["CLOSED", "ARCHIVED", "COMPLETED", "CANCELLED"]
  if (status && closedStatuses.includes(status)) {
    return "closed"
  }

  const enrolledCountValue = (
    classData.enrolledCount
    ?? classData.studentCount
    ?? classData.enrolledStudents
  )
  const capacityValue = classData.capacity ?? classData.slots
  const enrolledCount = Number(enrolledCountValue)
  const capacity = Number(capacityValue)
  const hasEnrolledCount = (
    enrolledCountValue !== null
    && enrolledCountValue !== undefined
    && enrolledCountValue !== ""
  )
  const hasCapacity = (
    capacityValue !== null
    && capacityValue !== undefined
    && capacityValue !== ""
  )
  if (
    (hasEnrolledCount && (!Number.isFinite(enrolledCount) || enrolledCount < 0))
    || (hasCapacity && (!Number.isFinite(capacity) || capacity < 0))
  ) {
    return "unavailable"
  }
  if (
    hasEnrolledCount
    && hasCapacity
    && Number.isFinite(enrolledCount)
    && Number.isFinite(capacity)
    && capacity > 0
    && enrolledCount >= capacity
  ) {
    return "full"
  }

  // The class list endpoint exposes `remainingSlots`, which is authoritative
  // even when `enrolledCount` is missing/stale (e.g. /explore-courses/class/6
  // returns capacity 5, remainingSlots 0, enrolledCount 0).
  const remainingSlotsValue = classData.remainingSlots
  const hasRemainingSlots = (
    remainingSlotsValue !== null
    && remainingSlotsValue !== undefined
    && remainingSlotsValue !== ""
  )
  const remainingSlots = Number(remainingSlotsValue)
  if (
    hasRemainingSlots
    && (!Number.isFinite(remainingSlots) || remainingSlots < 0)
  ) {
    return "unavailable"
  }
  if (hasRemainingSlots && remainingSlots === 0) {
    return "full"
  }

  const hasFirstSessionStart = (
    classData.firstSessionStartUtc !== null
    && classData.firstSessionStartUtc !== undefined
    && classData.firstSessionStartUtc !== ""
  )
  const firstSessionStartMs = hasFirstSessionStart
    ? new Date(classData.firstSessionStartUtc).getTime()
    : Number.NaN
  const hasValidFirstSessionStart = Number.isFinite(firstSessionStartMs)
  if (
    classData.hasClassStarted === true ||
    (hasValidFirstSessionStart && nowMs >= firstSessionStartMs)
  ) {
    return "started"
  }

  const hasEnrollmentStart = Boolean(classData.enrollmentStart)
  const enrollmentStartMs = new Date(classData.enrollmentStart || "").getTime()
  if (hasEnrollmentStart && !Number.isFinite(enrollmentStartMs)) {
    return "unavailable"
  }
  if (Number.isFinite(enrollmentStartMs) && nowMs < enrollmentStartMs) {
    return "upcoming"
  }

  const hasEnrollmentEnd = Boolean(classData.enrollmentEnd)
  const enrollmentEndMs = new Date(classData.enrollmentEnd || "").getTime()
  if (hasEnrollmentEnd && !Number.isFinite(enrollmentEndMs)) {
    return "unavailable"
  }
  if (Number.isFinite(enrollmentEndMs) && nowMs > enrollmentEndMs) {
    return "closed"
  }

  const hasEnrollmentCutoff = (
    classData.enrollmentCutoffUtc !== null
    && classData.enrollmentCutoffUtc !== undefined
    && classData.enrollmentCutoffUtc !== ""
  )
  if (hasEnrollmentCutoff) {
    const enrollmentCutoffMs = new Date(classData.enrollmentCutoffUtc).getTime()
    if (!Number.isFinite(enrollmentCutoffMs)) {
      return "unavailable"
    }
    if (nowMs > enrollmentCutoffMs) {
      return "closed"
    }
  }

  return null
}

export const getClassEnrollmentIssueMessage = (issue, studentText = {}) => {
  const messages = {
    already_enrolled_in_course:
      studentText.alreadyEnrolledInCourse || "You are already enrolled in a class for this course.",
    not_open:
      studentText.enrollmentNotOpen || "Class enrollment is not open.",
    upcoming:
      studentText.upcomingNotice || studentText.enrollmentNotOpen || "This class is upcoming and not open for enrollment yet.",
    full:
      studentText.classFull || "This class is full.",
    started:
      studentText.classStartedNotice || "This class has already started and is no longer open for enrollment.",
    not_started:
      studentText.enrollmentClosed || studentText.closed || "Enrollment for this class has closed.",
    closed:
      studentText.enrollmentClosed || studentText.closed || "Enrollment for this class has closed.",
    unavailable:
      studentText.enrollmentUnavailable || "Class is not available for enrollment.",
  }
  return messages[issue] || messages.unavailable || "Class is not available for enrollment."
}

export const getClassEnrollmentIssueLabel = (issue, studentText = {}) => {
  const labels = {
    already_enrolled_in_course:
      studentText.alreadyEnrolled || "Already enrolled",
    not_open:
      studentText.notOpen || "Not open",
    upcoming:
      studentText.upcomingStatus || studentText.upcoming || "Upcoming",
    full:
      studentText.full || "Full",
    started:
      studentText.started || studentText.closed || "Started",
    not_started:
      studentText.closed || "Closed",
    closed:
      studentText.closed || "Closed",
    unavailable:
      studentText.unavailable || "Unavailable",
  }
  return labels[issue] || labels.unavailable || "Unavailable"
}

/**
 * "Sắp đóng tuyển sinh" badge (SRS mục 1.2 STT5): true when the earliest enrollment
 * deadline is within the given threshold (default 7 days).
 * @param {string} minEnrollmentEnd - ISO date string
 * @param {number} nowMs
 * @param {number} thresholdDays
 * @returns {boolean}
 */
export const isClosingSoon = (minEnrollmentEnd, nowMs = Date.now(), thresholdDays = 7) => {
  if (!minEnrollmentEnd) return false
  const endMs = new Date(minEnrollmentEnd).getTime()
  if (!Number.isFinite(endMs)) return false
  const thresholdMs = thresholdDays * 24 * 60 * 60 * 1000
  return endMs > nowMs && endMs - nowMs <= thresholdMs
}

export const formatFileSize = (bytes) => {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value <= 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.min(
    sizes.length - 1,
    Math.floor(Math.log(value) / Math.log(k)),
  )
  return `${parseFloat((value / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
}

export const getFileIconColorClass = (fileName) => {
  const ext = fileName?.split(".").pop()?.toLowerCase() || ""
  if (ext === "pdf") return "text-rose-500"
  if (["doc", "docx"].includes(ext)) return "text-blue-500"
  if (["xls", "xlsx"].includes(ext)) return "text-emerald-500"
  if (["png", "jpg", "jpeg", "gif", "svg"].includes(ext)) return "text-violet-500"
  return "text-gray-500"
}

const pickDisplayText = (value) => {
  if (typeof value !== "string" && typeof value !== "number") return ""
  const text = String(value).trim()
  return text
}

/**
 * Display name chung cho members/students/co-host candidates.
 * Bao phủ mọi shape API đã từng xuất hiện: name/fullName/studentName/teacherName,
 * nickname/username/displayName (+ PascalCase), và cuối cùng là email.
 * Không bao giờ trả về chuỗi toàn khoảng trắng.
 */
export const getMemberDisplayName = (person) => {
  if (!person || typeof person !== "object") return ""
  const direct =
    pickDisplayText(person.name) ||
    pickDisplayText(person.Name) ||
    pickDisplayText(person.fullName) ||
    pickDisplayText(person.FullName) ||
    pickDisplayText(person.studentName) ||
    pickDisplayText(person.StudentName) ||
    pickDisplayText(person.teacherName) ||
    pickDisplayText(person.TeacherName) ||
    pickDisplayText(person.nickname) ||
    pickDisplayText(person.Nickname) ||
    pickDisplayText(person.username) ||
    pickDisplayText(person.Username) ||
    pickDisplayText(person.displayName) ||
    pickDisplayText(person.DisplayName) ||
    pickDisplayText(person.display_name)
  if (direct) return direct
  const email =
    pickDisplayText(person.email) ||
    pickDisplayText(person.Email) ||
    pickDisplayText(person.studentEmail) ||
    pickDisplayText(person.mail)
  return email
}

export const getMemberId = (person) =>
  person?.id ??
  person?.Id ??
  person?.accountId ??
  person?.AccountId ??
  person?.studentId ??
  person?.StudentId ??
  person?.userId ??
  person?.UserId

export const getMemberEmail = (person) => {
  if (!person || typeof person !== "object") return ""
  return (
    pickDisplayText(person.email) ||
    pickDisplayText(person.Email) ||
    pickDisplayText(person.studentEmail) ||
    pickDisplayText(person.StudentEmail) ||
    pickDisplayText(person.mail) ||
    ""
  )
}

export const getMemberAvatar = (person) => {
  if (!person || typeof person !== "object") return ""
  return (
    pickDisplayText(person.avatar) ||
    pickDisplayText(person.Avatar) ||
    pickDisplayText(person.avatarUrl) ||
    pickDisplayText(person.AvatarUrl) ||
    pickDisplayText(person.avatarImageUrl) ||
    pickDisplayText(person.AvatarImageUrl) ||
    ""
  )
}

import { DEFAULT_CLASS_FEE_TIERS } from "../data/courseFormOptions"

function resolveEnrolledCount(data) {
  if (!data || typeof data !== "object") return 0
  const candidates = [
    data.studentCount,
    data.enrolledStudents,
    data.enrolledCount,
    data.enrolledStudentsCount,
    data.enrolled,
  ]
  for (const val of candidates) {
    const num = Number(val)
    if (Number.isFinite(num) && num > 0) return Math.floor(num)
  }
  if (Array.isArray(data.students) && data.students.length > 0) {
    return data.students.length
  }
  return 0
}

function resolveCapacityBounds(originalCapacity, enrolledCount, commissionTiers) {
  const tiers =
    Array.isArray(commissionTiers) && commissionTiers.length > 0
      ? commissionTiers
      : DEFAULT_CLASS_FEE_TIERS

  const cap = Number(originalCapacity)
  if (!Number.isFinite(cap) || cap <= 0) return null

  const matched = tiers.find((tier) => {
    const min = Number(tier.minSlots ?? tier.minSlot ?? 1)
    const rawMax = tier.maxSlots ?? tier.maxSlot
    const isInfinite = rawMax === null || rawMax === undefined || rawMax === Infinity
    return cap >= min && (isInfinite || cap <= Number(rawMax))
  })

  if (!matched) return null

  const tierMin = Number(matched.minSlots ?? matched.minSlot ?? 1)
  const rawMax = matched.maxSlots ?? matched.maxSlot
  const max =
    rawMax === null || rawMax === undefined || rawMax === Infinity
      ? null
      : Number(rawMax)

  return {
    tierMin,
    tierMax: max,
    min: Math.max(tierMin, enrolledCount, 1),
    max,
  }
}

export function computeEditClassLocks(
  editingClassData,
  commissionTiers,
  { isEditMode = false, now = new Date() } = {},
) {
  if (!isEditMode || !editingClassData || typeof editingClassData !== "object") {
    return {
      enrolledCount: 0,
      hasConfirmedEnrollments: false,
      isTeaching: false,
      isClassArchivedOrFinished: false,
      isStructureLocked: false,
      isEnrollmentDateLocked: false,
      isPriceLocked: false,
      isLevelDisabled: false,
      capacityBounds: null,
    }
  }

  const enrolledCount = resolveEnrolledCount(editingClassData)
  const slots = editingClassData.slots ?? editingClassData.capacity
  const remainingSlots = editingClassData.remainingSlots
  const remainingSlotsReduced =
    slots !== undefined &&
    remainingSlots !== undefined &&
    Number(remainingSlots) < Number(slots)

  const status = String(editingClassData.status || "").trim().toUpperCase()
  const isClassArchivedOrFinished = status === "ARCHIVED" || status === "FINISHED"
  const isTeaching = status === "TEACHING"
  const hasConfirmedEnrollments = enrolledCount > 0 || remainingSlotsReduced

  // Mirrors ClassService.UpdateClassAsync:
  // - Confirmed enrollments lock language, levels, totalSessions, startDate, schedule, price.
  // - TEACHING without enrollments locks enrollmentStart, enrollmentEnd, startDate, language, levels, totalSessions, schedule.
  // - FINISHED / ARCHIVED reject all edits.
  const isStructureLocked =
    hasConfirmedEnrollments || isTeaching || isClassArchivedOrFinished
  const isEnrollmentDateLocked = isTeaching || isClassArchivedOrFinished
  const isPriceLocked = hasConfirmedEnrollments || isClassArchivedOrFinished

  let dateStarted = false
  if (editingClassData.enrollmentStart) {
    const startEn = new Date(editingClassData.enrollmentStart)
    if (!Number.isNaN(startEn.getTime()) && startEn <= now) {
      dateStarted = true
    }
  }
  if (!dateStarted && editingClassData.startDate) {
    const startCls = new Date(editingClassData.startDate)
    if (!Number.isNaN(startCls.getTime()) && startCls <= now) {
      dateStarted = true
    }
  }

  const isLevelDisabled =
    editingClassData.isLevelLocked === true ||
    editingClassData.levelsLocked === true ||
    isStructureLocked ||
    dateStarted

  const capacityBounds = resolveCapacityBounds(slots, enrolledCount, commissionTiers)

  return {
    enrolledCount,
    hasConfirmedEnrollments,
    isTeaching,
    isClassArchivedOrFinished,
    isStructureLocked,
    isEnrollmentDateLocked,
    isPriceLocked,
    isLevelDisabled,
    capacityBounds,
  }
}

export function normalizeRecurrenceForApi(recurrence = {}) {
  const frequency = String(recurrence.frequency || "weekly").trim().toLowerCase()
  const endCondition = String(recurrence.endCondition || "count").trim().toLowerCase() === "until"
    ? "until"
    : "count"

  if (frequency === "single") {
    return {
      recurrenceFrequency: "single",
      recurrenceInterval: 1,
      recurrenceEndType: "count",
      recurrenceEndDate: null,
    }
  }

  // Backend ScheduleHelper only supports WEEKLY (interval 1..4) and SINGLE.
  // A daily class with interval 1 is represented as WEEKLY interval 1 with all 7 weekdays.
  const recurrenceInterval = frequency === "daily"
    ? 1
    : (Number(recurrence.interval) || 1)

  return {
    recurrenceFrequency: "weekly",
    recurrenceInterval,
    recurrenceEndType: endCondition,
    recurrenceEndDate: endCondition === "until" ? (recurrence.endDate || null) : null,
  }
}

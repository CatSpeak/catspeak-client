import React, { useMemo, useRef, useEffect, useCallback, useState } from "react"
import { useNavigate, useLocation, useParams } from "react-router-dom"
import dayjs from "dayjs"
import utc from "dayjs/plugin/utc"
import timezone from "dayjs/plugin/timezone"

dayjs.extend(utc)
dayjs.extend(timezone)

import { useLanguage } from "@/shared/context/LanguageContext"
import { toast } from "react-hot-toast"
import { Editor } from "@tinymce/tinymce-react"
import { useTheme } from "@/shared/context/ThemeContext"
import { getTinyMceThemeInit } from "@/shared/utils/tinymceTheme"
import {
  Plus,
  Minus,
  Info,
  ChevronDown,
  Upload,
  Trash2,
  ArrowLeft,
  Check,
  ExternalLink,
  AlertCircle,
} from "lucide-react"

import {
  useGetAllCoursesQuery,
  useCreateClassMutation,
  useGetClassDetailQuery,
  useUpdateClassMutation,
  useDeleteClassMutation,
  useGetCommissionTiersQuery,
  useGetTuitionFeeConfigQuery,
} from "@/store/api/coursesApi"
import { useGetInstructorProfileQuery } from "@/store/api/instructorApi"
import { DatePicker, DateTimePicker } from "@/shared/components/ui/inputs"
import Dropdown from "@/shared/components/ui/Dropdown"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import InfoTooltip from "@/shared/components/ui/InfoTooltip"
import {
  DEFAULT_CLASS_FEE_TIERS,
  getInstructorFormLanguages,
  getLocalizedLanguageName,
} from "../data/courseFormOptions"
import {
  formatCurrency,
  formatCurrencyVND,
  getSafeMediaUrl,
} from "../utils/courseUtils"
import { getSafeRasterImageUrl } from "@/shared/utils/imageUtils"
import { parseLocalDateString, toLocalDateString } from "../utils/dateUtils"

import { useClassFormReducer } from "../hooks/useClassFormReducer"
import { resolveClassErrorMessage } from "../utils/classErrorMessages"
import { computeEditClassLocks, normalizeRecurrenceForApi } from "../utils/classEditLocks"
import { useTimezone } from "@/shared/hooks/useTimezone"
import ClassScheduleCalendarPreview from "../components/ClassScheduleCalendarPreview"
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge"
import {
  buildDesktopPaymentReturnUrls,
  extractOrderCode,
  launchPayOsCheckout,
} from "@/features/billing/utils/desktopPayment"
import DesktopPaymentWaitingModal from "@/features/billing/components/DesktopPaymentWaitingModal"
import ClassCreationOptions from "../components/ClassCreationOptions"
import { normalizeClassCreationParticipants } from "../utils/classCreationParticipants"
import { classTimeToIso, normalizeClassInvitees, assertExistingScheduleSupport, parseCalendarDate, RECURRENCE_DAYS } from "../utils/classRecurrence"
import {
  useFormDirtyState,
  useUnsavedChangesGuard,
} from "@/shared/hooks/useUnsavedChangesGuard"

export const CommissionNotice = ({ language = "vi", message, linkLabel }) => {
  const href = `/${language}/commission-policy`
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-rose-200/80 dark:border-[#FF6B6B]/30 bg-rose-50/60 dark:bg-[#FF6B6B]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertCircle
          size={16}
          className="text-[#990011] dark:text-[#FF6B6B] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <p className="text-xs sm:text-[13px] font-semibold leading-relaxed text-gray-700 dark:text-neutral-200">
          {message}
        </p>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center gap-1 text-xs sm:text-[13px] font-semibold text-[#990011] dark:text-[#FF6B6B] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 rounded-md sm:ml-4"
      >
        <span>{linkLabel}</span>
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    </div>
  )
}

const DAYS_OF_WEEK = [
  { key: "monday", label: "Mon", code: "T2", fullName: "Monday" },
  { key: "tuesday", label: "Tue", code: "T3", fullName: "Tuesday" },
  { key: "wednesday", label: "Wed", code: "T4", fullName: "Wednesday" },
  { key: "thursday", label: "Thu", code: "T5", fullName: "Thursday" },
  { key: "friday", label: "Fri", code: "T6", fullName: "Friday" },
  { key: "saturday", label: "Sat", code: "T7", fullName: "Saturday" },
  { key: "sunday", label: "Sun", code: "CN", fullName: "Sunday" }
]

const CreateClassPage = () => {
  const { t, language } = useLanguage()
  const { isDark, resolvedTheme } = useTheme()
  const c = t.courses || {}
  const navigate = useNavigate()
  const { id } = useParams()
  const isEditMode = !!id
  const location = useLocation()
  const routeSearchParams = new URLSearchParams(location.search)
  const recoverClassId = location.state?.recoverClassId || routeSearchParams.get("recoverClassId") || ""
  const isRecoverMode = !!recoverClassId
  const initialCourseId = location.state?.courseId || routeSearchParams.get("courseId") || ""
  const formInstanceKey = isEditMode
    ? `edit:${String(id)}`
    : isRecoverMode
      ? `recover:${String(recoverClassId)}`
      : `create:${String(initialCourseId)}`
  const fileInputRef = useRef(null)
  const activeFormInstanceKeyRef = useRef(formInstanceKey)
  const activeMutationRequestRef = useRef(null)
  const mountedRef = useRef(true)

  // Localizations
  const cc = useMemo(() => c.createClass || {}, [c.createClass])

  const {
    currentData: coursesData,
    isLoading: isCoursesLoading,
    isFetching: isCoursesFetching,
    error: coursesError,
    refetch: refetchCourses,
  } = useGetAllCoursesQuery(
    { page: 1, pageSize: 100 },
    { skip: isEditMode || isRecoverMode }
  )
  const [createClass, { isLoading: isCreating }] = useCreateClassMutation()
  const [updateClass, { isLoading: isUpdating }] = useUpdateClassMutation()

  const {
    currentData: classDetailResponse,
    isLoading: isEditDetailsLoading,
    isFetching: isEditDetailsFetching,
    error: editDetailsError,
    refetch: refetchEditDetails,
  } = useGetClassDetailQuery(id, { skip: !isEditMode })
  const {
    currentData: recoverClassResponse,
    isLoading: isRecoverLoading,
    isFetching: isRecoverFetching,
    error: recoverDetailsError,
    refetch: refetchRecoverDetails,
  } = useGetClassDetailQuery(recoverClassId, { skip: !isRecoverMode })
  const isDetailsLoading = isEditMode
    ? (
      isEditDetailsLoading
      || (isEditDetailsFetching && classDetailResponse === undefined)
    )
    : (
      isRecoverMode
        ? (
          isRecoverLoading
          || (isRecoverFetching && recoverClassResponse === undefined)
        )
        : false
    )
  const [deleteClass, { isLoading: isDeleting }] = useDeleteClassMutation()

  const submitGuardRef = useRef(false)
  const deleteGuardRef = useRef(false)
  const startDateSectionRef = useRef(null)
  const [desktopPaymentState, setDesktopPaymentState] = useState(null)

  activeFormInstanceKeyRef.current = formInstanceKey

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      activeMutationRequestRef.current?.abort?.()
    }
  }, [])

  const { data: instructorProfileData } = useGetInstructorProfileQuery()
  const instructorProfile = instructorProfileData?.data || instructorProfileData

  const { data: commissionTiersRaw } = useGetCommissionTiersQuery()
  const commissionTiers = useMemo(() => {
    const list = Array.isArray(commissionTiersRaw?.data)
      ? commissionTiersRaw.data
      : (Array.isArray(commissionTiersRaw) ? commissionTiersRaw : null)
    return list
  }, [commissionTiersRaw])

  const { data: tuitionConfigRaw } = useGetTuitionFeeConfigQuery()
  const baseTuitionFee = tuitionConfigRaw?.baseFee ?? tuitionConfigRaw?.data?.baseFee ?? 100000
  const perSessionTuitionFee = tuitionConfigRaw?.perSessionFee ?? tuitionConfigRaw?.data?.perSessionFee ?? 50000

  const editingClassLevels = useMemo(() => {
    if (!isEditMode) return []
    const data = classDetailResponse?.data || classDetailResponse
    return Array.isArray(data?.levels) ? data.levels : []
  }, [isEditMode, classDetailResponse])

  const languagesList = useMemo(
    () =>
      getInstructorFormLanguages(instructorProfile, {
        selectedLevels: editingClassLevels,
      }),
    [instructorProfile, editingClassLevels]
  )
  const coursesList = useMemo(
    () => (Array.isArray(coursesData?.data) ? coursesData.data : []),
    [coursesData],
  )

  const handleToastError = useCallback((key) => {
    const courses = t.courses || {}
    const createCls = courses.createClass || {}
    if (key === "invalidImage") toast.error(createCls.toastInvalidImage || "Choose a JPG, PNG, or WebP image.")
    else if (key === "fileTooLarge") toast.error(courses.avatarDesc2 || "File size must be under 5MB")
    else if (key === "imageReadFail") toast.error(createCls.toastImageReadFail || "The selected image could not be read.")
  }, [t.courses])

  const {
    state,
    handleCourseChange,
    handleToggleDay,
    handleTimeChange,
    handleThumbnailFileChange,
    formatFeeInput,
    clearError,
    setField,
    minFee,
    recurrenceResult,
    effectiveSessions,
    levelsList,
    editingClassData,
    feeDetails,
    feeNum,
    amountReceived,
  } = useClassFormReducer({
    formInstanceKey,
    initialCourseId,
    isEditMode,
    isRecoverMode,
    coursesList,
    languagesList,
    classDetailResponse,
    recoverClassResponse,
    onFormInstanceChange: () => {
      submitGuardRef.current = false
      deleteGuardRef.current = false
      activeMutationRequestRef.current?.abort?.()
      activeMutationRequestRef.current = null
    },
    toastError: handleToastError,
    commissionTiers,
    baseTuitionFee,
    perSessionTuitionFee,
  })

  const {
    courseId,
    className,
    selectedLanguage,
    level,
    admissionStart,
    admissionStartHours,
    admissionEnd,
    admissionEndHours,
    startDate,
    startDateHours,
    retentionDays = 10,
    sessions,
    recurrence,
    capacity,
    description,
    fee,
    requireMinimumAttendance = true,
    requireMinAttendance = true,
    minAttendanceRate = 80,
    lateAttendancePolicy = "CountLate",
    includeLateAttendance = true,
    thumbnailFile,
    thumbnailPreview,
    checkedDays,
    timeSlots,
    errors,
    showDeleteModal,
  } = state
  const { userTimeZone, toIsoInZone } = useTimezone()

  const classFormSnapshot = useMemo(
    () => ({
      courseId,
      className,
      selectedLanguage,
      level,
      admissionStart,
      admissionStartHours,
      admissionEnd,
      admissionEndHours,
      startDate,
      startDateHours,
      retentionDays,
      sessions,
      recurrence,
      capacity,
      description,
      fee,
      requireMinAttendance,
      minAttendanceRate,
      lateAttendancePolicy,
      includeLateAttendance,
      thumbnail: thumbnailFile?.name || thumbnailPreview || "",
      checkedDays,
      timeSlots,
    }),
    [
      courseId,
      className,
      selectedLanguage,
      level,
      admissionStart,
      admissionStartHours,
      admissionEnd,
      admissionEndHours,
      startDate,
      startDateHours,
      retentionDays,
      sessions,
      recurrence,
      capacity,
      description,
      fee,
      requireMinAttendance,
      minAttendanceRate,
      lateAttendancePolicy,
      includeLateAttendance,
      thumbnailFile,
      thumbnailPreview,
      checkedDays,
      timeSlots,
    ],
  )
  const isFormHydrated =
    (!isEditMode && !isRecoverMode) || Boolean(className && startDate)
  const isDirty = useFormDirtyState(classFormSnapshot, {
    ready: isFormHydrated,
    resetKey: formInstanceKey,
  })
  const { confirmLeave } = useUnsavedChangesGuard(isDirty, {
    enabled: !isCreating && !isUpdating && !isDeleting && !showDeleteModal,
    message:
      cc.unsavedChangesPrompt ||
      "Bạn có thay đổi chưa lưu. Nếu rời khỏi trang, các thay đổi sẽ bị mất.",
  })

  const startDateWeekdayMismatch = useMemo(() => {
    if (isEditMode || !startDate) return false
    const hasCheckedDay = Object.values(checkedDays || {}).some(Boolean)
    if (!hasCheckedDay) return false
    try {
      const parsed = parseCalendarDate(startDate)
      const dayKey = RECURRENCE_DAYS[parsed.getUTCDay()]
      return !checkedDays?.[dayKey]
    } catch {
      return false
    }
  }, [isEditMode, startDate, checkedDays])

  const invalidTimeSlotDays = useMemo(() => {
    if (isEditMode) return []
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
    return Object.keys(checkedDays || {})
      .filter((dayKey) => checkedDays[dayKey])
      .filter((dayKey) => {
        const slot = timeSlots?.[dayKey]
        if (!slot?.start || !slot?.end) return false
        return (
          !timePattern.test(slot.start) ||
          !timePattern.test(slot.end) ||
          slot.start >= slot.end
        )
      })
  }, [checkedDays, timeSlots, isEditMode])

  const recurrenceEndDateInvalid = useMemo(() => {
    if (
      recurrence.endCondition !== "until" ||
      !recurrence.endDate ||
      !startDate
    ) {
      return false
    }
    try {
      return parseCalendarDate(recurrence.endDate) < parseCalendarDate(startDate)
    } catch {
      return true
    }
  }, [recurrence.endCondition, recurrence.endDate, startDate])

  const {
    enrolledCount,
    hasConfirmedEnrollments,
    isClassArchivedOrFinished,
    isStructureLocked,
    isEnrollmentDateLocked,
    isPriceLocked,
    isLevelDisabled,
    capacityBounds,
  } = useMemo(
    () => computeEditClassLocks(editingClassData, commissionTiers, { isEditMode }),
    [editingClassData, commissionTiers, isEditMode],
  )

  const setShowDeleteModal = useCallback((val) => {
    setField("showDeleteModal", val)
  }, [setField])

  const setErrors = useCallback((val) => {
    setField("errors", typeof val === "function" ? val(state.errors) : val)
  }, [setField, state.errors])

  const handleThumbnailClick = () => {
    fileInputRef.current?.click()
  }
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState(null)
  const safeThumbnailPreviewUrl = getSafeRasterImageUrl(thumbnailPreview)
  const thumbnailError =
    Boolean(safeThumbnailPreviewUrl) &&
    failedThumbnailUrl === safeThumbnailPreviewUrl

  const lockedClass = (isEditMode ? classDetailResponse : recoverClassResponse)?.data
    || (isEditMode ? classDetailResponse : recoverClassResponse)
  const lockedCourseTitle = lockedClass?.courseName || lockedClass?.courseTitle || courseId

  const courseOptions = useMemo(() => {
    if (isEditMode || isRecoverMode) {
      return courseId
        ? [{ value: courseId, label: lockedCourseTitle }]
        : [{ value: "", label: cc.noCourseOption || cc.selectCourseOption || "-- Standalone Class (No Course) --" }]
    }
    return [
      { value: "", label: cc.noCourseOption || cc.selectCourseOption || "-- Standalone Class (No Course) --" },
      ...coursesList.map((course) => ({ value: course.id, label: course.title }))
    ]
  }, [isEditMode, isRecoverMode, courseId, lockedCourseTitle, coursesList, cc])

  const languageOptions = useMemo(() => {
    return languagesList.map((lang) => ({
      value: lang.name,
      label: getLocalizedLanguageName(lang.name, t),
    }))
  }, [languagesList, t])

  const levelOptions = useMemo(() => {
    return levelsList.map((lvl) => {
      const lvlName = typeof lvl === "object" && lvl !== null ? (lvl.name || String(lvl)) : String(lvl)
      return {
        value: lvlName,
        label: lvlName,
      }
    })
  }, [levelsList])

  const labelCommissionNote = (cc.commissionNote || "The platform will withhold a {{commission}}% commission fee on each successful student enrollment.")
    .replace("{{commission}}", feeDetails.commissionRate)
    .replace("{{amount}}", formatCurrency(feeDetails.commissionPerStudent))

  const classCapacityNum = parseInt(capacity, 10) || 0

  const feeTiersTooltipContent = useMemo(() => {
    const tiersToRender = (Array.isArray(commissionTiers) && commissionTiers.length > 0)
      ? commissionTiers
      : DEFAULT_CLASS_FEE_TIERS

    return (
      <div className="flex flex-col gap-2 min-w-[260px] p-1">
        <div className="font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-[#3F3F3F] pb-1.5 text-xs">
          {cc.classOpeningFeeTooltipTitle || "Quy tắc tính phí mở lớp và hoa hồng"}
        </div>
        <table className="w-full text-left text-[11px] border-collapse">
          <thead>
            <tr className="border-b border-gray-100 dark:border-[#3F3F3F] text-gray-400 dark:text-gray-400 font-semibold">
              <th className="py-1 pr-2">{cc.classOpeningFeeTierHeader || "Quy mô lớp"}</th>
              <th className="py-1 px-2 text-right">{cc.classOpeningFeeHeader || "Phí mở lớp"}</th>
              <th className="py-1 pl-2 text-right">{cc.commissionRateHeader || "Hoa hồng"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-[#333333] text-gray-700 dark:text-gray-300">
            {tiersToRender.map((tier, idx) => {
              const min = tier.minSlots ?? tier.minSlot ?? 1
              const max = tier.maxSlots ?? tier.maxSlot ?? null
              const isInfinite = max === null || max === undefined || max === Infinity
              const isMatch = classCapacityNum >= min && (isInfinite || classCapacityNum <= max)
              const openingFeeVal = tier.openingFee ?? 0
              const commPercentVal = tier.commissionRate !== undefined
                ? tier.commissionRate
                : ((tier.commissionPercent ?? 0) <= 1 ? (tier.commissionPercent ?? 0) * 100 : (tier.commissionPercent ?? 0))

              const labelSlot = isInfinite
                ? (min > 1 ? `> ${min - 1} slots` : "Không giới hạn")
                : `${min} - ${max} slots`

              const labelFee = openingFeeVal > 0 ? formatCurrencyVND(openingFeeVal) : (cc.free || "Miễn phí")
              const labelComm = `${commPercentVal}%`

              return (
                <tr key={idx} className={isMatch ? "font-bold text-[#990011] dark:text-[#FF6B6B] bg-red-50/60 dark:bg-[#FF6B6B]/10" : ""}>
                  <td className="py-1.5 pr-2">{labelSlot}</td>
                  <td className={`py-1.5 px-2 text-right font-semibold ${openingFeeVal === 0 ? "text-emerald-600 dark:text-emerald-400" : ""}`}>
                    {labelFee}
                  </td>
                  <td className="py-1.5 pl-2 text-right">{labelComm}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }, [classCapacityNum, cc, commissionTiers])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitGuardRef.current || isCreating || isUpdating) return
    if (isEditMode && isClassArchivedOrFinished) {
      toast.error(cc.classArchived || cc.toastUpdateFail || "Cannot edit a finished or archived class.")
      return
    }

    const newErrors = {}
    if (!className.trim()) newErrors.className = true
    if (!selectedLanguage) newErrors.selectedLanguage = true
    if (!level) newErrors.level = true
    if (!admissionStart) newErrors.admissionStart = true
    if (!admissionEnd) newErrors.admissionEnd = true
    if (!startDate) newErrors.startDate = true

    const sessionCount = isEditMode ? Number(sessions) : effectiveSessions
    const classCapacity = parseInt(capacity, 10) || 0
    if (!Number.isSafeInteger(sessionCount) || sessionCount <= 0) newErrors.sessions = true
    if (!Number.isSafeInteger(classCapacity) || classCapacity <= 0) newErrors.capacity = true

    const checkedDaysList = Object.keys(checkedDays).filter(k => checkedDays[k])
    if (checkedDaysList.length === 0) newErrors.checkedDays = true
    if (recurrenceEndDateInvalid) newErrors.recurrenceEndDate = true
    if (invalidTimeSlotDays.length > 0) newErrors.scheduleTime = true

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      if (newErrors.className) toast.error(cc.toastEnterClassName || "Please enter class name!")
      else if (newErrors.selectedLanguage) toast.error(cc.toastSelectLanguage || "Please select a language!")
      else if (newErrors.level) toast.error(cc.toastSelectLevel || "Please select a level!")
      else if (newErrors.admissionStart || newErrors.admissionEnd || newErrors.startDate) toast.error(cc.toastAdmissionAndStart || "Please enter admission period and start date!")
      else if (newErrors.sessions) toast.error(cc.toastEnterSessions || "Please enter valid number of sessions!")
      else if (newErrors.capacity) toast.error(cc.toastEnterCapacity || "Please enter valid class capacity!")
      else if (newErrors.checkedDays) toast.error(cc.toastSelectSchedule || "Please select at least one teaching day!")
      else if (newErrors.recurrenceEndDate) toast.error(cc.recurrenceEndDateInvalid || "Recurrence end date must be on or after the start date!")
      else if (newErrors.scheduleTime) toast.error(cc.toastInvalidScheduleTime || "Each class must end after it starts.")
      return
    }

    setErrors({})

    if (isEditMode && capacityBounds) {
      if (classCapacity < enrolledCount) {
        toast.error(cc.capacityBelowEnrolled || cc.toastEnterCapacity || "Class capacity cannot be lower than enrolled students.")
        return
      }
      if (
        classCapacity < capacityBounds.tierMin ||
        (capacityBounds.max !== null && classCapacity > capacityBounds.max)
      ) {
        toast.error(cc.slotTierViolation || cc.toastEnterCapacity || "Class capacity must stay within the current tier.")
        return
      }
    }

    let start, enrollStart, enrollEnd
    try {
      start = new Date(classTimeToIso(startDate, startDateHours || "00:00", userTimeZone))
      enrollStart = new Date(classTimeToIso(admissionStart, admissionStartHours || "00:00", userTimeZone))
      enrollEnd = new Date(classTimeToIso(admissionEnd, admissionEndHours || "00:00", userTimeZone))
      if (!isEditMode) {
        if (recurrenceResult.error) throw new Error(recurrenceResult.error)
        assertExistingScheduleSupport(recurrence, recurrenceResult.dates, userTimeZone)
        if (start > new Date(recurrenceResult.dates[0].startTime)) throw new Error("The class start time must be on or before its first session.")
        normalizeClassInvitees(state.invitedAccountIds)
        if (state.coHostAccountId) normalizeClassInvitees([state.coHostAccountId])
      }
    } catch (error) {
      const msg = error?.message || ""
      if (msg.includes("Choose a start date that falls on a selected teaching weekday")) {
        setErrors((prev) => ({
          ...prev,
          startDate: true,
          checkedDays: true,
          startDateMismatch: true,
        }))
        startDateSectionRef.current?.scrollIntoView?.({
          behavior: "smooth",
          block: "center",
        })
        toast.error(cc.toastStartDateMismatchFirstSessionDefault || "Ngày bắt đầu lớp học không trùng với ngày buổi học đầu tiên. Vui lòng chọn ngày bắt đầu rơi vào một trong các thứ có lịch học!")
      } else if (msg.includes("Select at least one teaching day")) {
        toast.error(cc.toastSelectSchedule || "Vui lòng chọn ít nhất một ngày dạy!")
      } else if (msg.includes("The class start time must be on or before its first session")) {
        toast.error(cc.toastStartTimeBeforeFirstSession || "Giờ bắt đầu lớp học phải trước hoặc cùng giờ với buổi học đầu tiên!")
      } else if (msg.includes("Each class must end after it starts")) {
        toast.error(cc.toastInvalidScheduleTime || "Each class must end after it starts.")
      } else if (msg.includes("Intervals greater than one")) {
        toast.error(cc.recurrencePreviewOnly || msg)
      } else if (msg.includes("student accounts") || msg.includes("invite at most")) {
        toast.error(cc.toastInvalidParticipants || msg)
      } else {
        toast.error(msg)
      }
      return
    }
    if (!start || !enrollStart || !enrollEnd) {
      toast.error(cc.toastInvalidDates || "Enter valid enrollment and class dates.")
      return
    }

    if (!isEditMode) {
      const now = new Date()
      if (enrollStart && enrollStart <= now) {
        toast.error(cc.toastAdmissionStartPast || "Thời gian bắt đầu tuyển sinh không được ở quá khứ!")
        return
      }
      if (enrollEnd && enrollEnd <= now) {
        toast.error(cc.toastAdmissionEndPast || "Thời gian kết thúc tuyển sinh không được ở quá khứ!")
        return
      }
      if (start && start <= now) {
        toast.error(cc.toastStartPast || "Thời gian bắt đầu lớp học không được ở quá khứ!")
        return
      }
    }

    if (enrollStart && enrollEnd && enrollEnd <= enrollStart) {
      toast.error(cc.toastAdmissionEndLater || "Enrollment end date must be later than enrollment start date!")
      return
    }

    if (start <= enrollEnd) {
      toast.error(cc.toastStartLater || "Start date must be later than enrollment end date!")
      return
    }

    const feeNum = parseFloat(fee) || 0
    if (!(isEditMode && isPriceLocked) && feeNum < minFee) {
      toast.error(
        (cc.minTuitionFeeNote || "Mức học phí tối thiểu cho cấu hình lớp học này là {{minFee}} VNĐ. Vui lòng điều chỉnh lại!")
          .replace("{{minFee}}", formatCurrency(minFee))
      )
      return
    }

    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
    const invalidScheduleDay = checkedDaysList.find((day) => {
      const slot = timeSlots[day]
      return (
        !timePattern.test(slot?.start || "")
        || !timePattern.test(slot?.end || "")
        || slot.start >= slot.end
      )
    })
    if (invalidScheduleDay) {
      toast.error(cc.toastInvalidScheduleTime || "Each class must end after it starts.")
      return
    }

    const schedule = checkedDaysList.map(k => {
      const localStart = timeSlots[k].start
      const localEnd = timeSlots[k].end
      const startDayIndex = dayjs(startDate).day()
      const localDayIndex = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(k)
      const referenceDate = dayjs(startDate).add((localDayIndex - startDayIndex + 7) % 7, "day").format("YYYY-MM-DD")
      const utcStart = dayjs.tz(`${referenceDate}T${localStart}:00`, userTimeZone).utc()
      const utcEnd = dayjs.tz(`${referenceDate}T${localEnd}:00`, userTimeZone).utc()
      return {
        dayOfWeek: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][utcStart.day()],
        startTime: utcStart.format("HH:mm"),
        endTime: utcEnd.format("HH:mm")
      }
    })

    submitGuardRef.current = true
    const submittedFormKey = formInstanceKey
    let request = null
    try {
      const originalLevels = (
        isEditMode
        && Array.isArray(editingClassData?.levels)
        && editingClassData.levels.length > 0
      )
        ? editingClassData.levels
        : null

      const initialHydratedLevel = editingClassData?.levels?.[0] || ""
      const isLevelUnchanged = isEditMode && level === initialHydratedLevel

      const payloadLevels = (isEditMode && originalLevels && (isLevelUnchanged || isLevelDisabled))
        ? originalLevels
        : [level]

      const activeTz = userTimeZone || "Asia/Ho_Chi_Minh"
      const normalizedRecurrence = normalizeRecurrenceForApi(recurrence)

      const rawScheduleEntries = editingClassData?.rawSchedule
      const canPreserveRawSchedule =
        isEditMode &&
        isStructureLocked &&
        Array.isArray(rawScheduleEntries) &&
        rawScheduleEntries.length > 0 &&
        rawScheduleEntries.every(
          (entry) =>
            entry?.dayOfWeek &&
            /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(entry?.startTime || "") &&
            /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(entry?.endTime || ""),
        )
      const finalSchedule = canPreserveRawSchedule
        ? rawScheduleEntries.map((entry) => ({
            dayOfWeek: entry.dayOfWeek,
            startTime: entry.startTime,
            endTime: entry.endTime,
          }))
        : schedule

      const finalLanguage =
        isEditMode && isStructureLocked && editingClassData?.language
          ? editingClassData.language
          : selectedLanguage
      const finalTotalSessions =
        isEditMode && isStructureLocked && editingClassData?.totalSessions
          ? Number(editingClassData.totalSessions)
          : sessionCount
      const finalEnrollmentStart =
        isEditMode && isEnrollmentDateLocked && editingClassData?.enrollmentStart
          ? editingClassData.enrollmentStart
          : toIsoInZone(admissionStart, admissionStartHours || "00:00")
      const finalEnrollmentEnd =
        isEditMode && isEnrollmentDateLocked && editingClassData?.enrollmentEnd
          ? editingClassData.enrollmentEnd
          : toIsoInZone(admissionEnd, admissionEndHours || "00:00")
      const finalStartDate =
        isEditMode && isStructureLocked && editingClassData?.startDate
          ? editingClassData.startDate
          : toIsoInZone(startDate, startDateHours || "00:00")
      const finalTuitionFee =
        isEditMode && isPriceLocked && editingClassData?.tuitionFee != null
          ? Number(editingClassData.tuitionFee)
          : (parseFloat(fee) || 0)

      const isAppClient =
        new URLSearchParams(location.search).get("client") === "app"
      const isDesktopPayment = isCatspeakDesktop() && !isAppClient
      const desktopReturnUrls = isDesktopPayment
        ? buildDesktopPaymentReturnUrls({
            origin: window.location.origin,
            returnTo: "/workspace/classes/all-classes",
          })
        : null

      const payload = {
        courseId,
        voucherId: state.voucherId || null,
        ...(!isEditMode ? normalizeClassCreationParticipants(state) : {}),
        title: className.trim(),
        language: finalLanguage,
        levels: payloadLevels,
        description,
        totalSessions: finalTotalSessions,
        enrollmentStart: finalEnrollmentStart,
        enrollmentEnd: finalEnrollmentEnd,
        startDate: finalStartDate,
        retentionDays: isNaN(parseInt(retentionDays, 10)) ? 10 : parseInt(retentionDays, 10),
        archiveRetentionDays: isNaN(parseInt(retentionDays, 10)) ? 10 : parseInt(retentionDays, 10),
        schedule: finalSchedule,
        slots: classCapacity,
        tuitionFee: finalTuitionFee,
        requireMinimumAttendance,
        requireMinAttendance,
        minimumAttendanceRate: requireMinimumAttendance ? (parseInt(minAttendanceRate, 10) || 80) : null,
        minAttendanceRate: requireMinimumAttendance ? (parseInt(minAttendanceRate, 10) || 80) : null,
        lateAttendancePolicy: lateAttendancePolicy || (includeLateAttendance ? "CountLate" : "IgnoreLate"),
        includeLateAttendance: lateAttendancePolicy === "CountLate" || includeLateAttendance,
        thumbnailUrl: thumbnailFile || thumbnailPreview || "",
        timezone: activeTz,
        ...normalizedRecurrence,
        ...(desktopReturnUrls ? { returnUrl: desktopReturnUrls.returnUrl } : {}),
        cancelUrl: desktopReturnUrls
          ? desktopReturnUrls.cancelUrl
          : (
            window.location.origin
            + window.location.pathname
            + (
              isRecoverMode
                ? `?recoverClassId=${encodeURIComponent(String(recoverClassId))}`
                : (
                  courseId
                    ? `?courseId=${encodeURIComponent(String(courseId))}`
                    : ""
                )
            )
          ),
      }

      if (isEditMode) {
        const updatePayload = {
          ...payload,
          thumbnailUrl: thumbnailFile || thumbnailPreview || "",
          commissionPercent: feeDetails.commissionRate,
        }
        request = updateClass({ id, courseId, data: updatePayload })
        activeMutationRequestRef.current = request
        await request.unwrap()
        if (
          !mountedRef.current
          || activeFormInstanceKeyRef.current !== submittedFormKey
        ) {
          return
        }
        toast.success(cc.toastUpdateSuccess || "Class updated successfully!")
        navigate("/workspace/classes/all-classes")
      } else {
        request = createClass(payload)
        activeMutationRequestRef.current = request
        const result = await request.unwrap()
        if (
          !mountedRef.current
          || activeFormInstanceKeyRef.current !== submittedFormKey
        ) {
          return
        }
        const resultPayload = result?.data ?? result
        if (
          !resultPayload
          || typeof resultPayload !== "object"
          || Array.isArray(resultPayload)
        ) {
          throw new Error("Unexpected create-class response")
        }

        const rawCheckoutUrl = resultPayload.checkoutUrl || resultPayload.paymentUrl || resultPayload.checkout_url
        const checkoutUrl = rawCheckoutUrl ? getSafeMediaUrl(rawCheckoutUrl) : null

        if (checkoutUrl) {
          toast.success(cc.toastRedirectPayment || "Redirecting to payment...")
          await launchPayOsCheckout({
            checkoutUrl,
            orderCode: extractOrderCode(resultPayload),
            isAppClient,
            onDesktopPending: setDesktopPaymentState,
          })
        } else {
          // Class created (free flow or direct creation)
          toast.success(cc.toastCreateSuccess || "Class created successfully!")
          if (resultPayload.warnings?.includes("CLASS_INVITATION_DELIVERY_FAILED")) {
            toast(cc.toastInvitationsFailed || "Class created, but some invitations could not be sent. Send them again from the class page.", { icon: "⚠️", duration: 8000 })
          }
          navigate("/workspace/classes/all-classes")
        }
      }
    } catch (error) {
      if (
        !mountedRef.current
        || activeFormInstanceKeyRef.current !== submittedFormKey
        || error?.name === "AbortError"
      ) {
        return
      }
      const displayMessage = resolveClassErrorMessage(error, { cc, isEditMode })

      toast.error(displayMessage)
    } finally {
      if (activeMutationRequestRef.current === request) {
        activeMutationRequestRef.current = null
      }
      if (activeFormInstanceKeyRef.current === submittedFormKey) {
        submitGuardRef.current = false
      }
    }
  }

  const handleDeleteClass = async () => {
    if (deleteGuardRef.current || isDeleting || !id) return
    deleteGuardRef.current = true
    const deletedFormKey = formInstanceKey
    let request = null
    try {
      request = deleteClass({ id, courseId })
      activeMutationRequestRef.current = request
      await request.unwrap()
      if (
        !mountedRef.current
        || activeFormInstanceKeyRef.current !== deletedFormKey
      ) {
        return
      }
      toast.success(cc.toastDeleteSuccess || "Class deleted successfully!")
      navigate("/workspace/classes/all-classes")
    } catch (error) {
      if (
        !mountedRef.current
        || activeFormInstanceKeyRef.current !== deletedFormKey
        || error?.name === "AbortError"
      ) {
        return
      }
      toast.error(cc.toastDeleteFail || "Failed to delete class!")
    } finally {
      if (activeMutationRequestRef.current === request) {
        activeMutationRequestRef.current = null
      }
      if (activeFormInstanceKeyRef.current === deletedFormKey) {
        deleteGuardRef.current = false
        setShowDeleteModal(false)
      }
    }
  }

  const isFormBusy = isCreating || isUpdating || isDeleting

  if (
    isDetailsLoading
    || (
      !isEditMode
      && !isRecoverMode
      && (
        isCoursesLoading
        || (isCoursesFetching && coursesData === undefined)
      )
    )
  ) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#990011] dark:border-[#FF6B6B]"></div>
      </div>
    )
  }

  const detailsError = isEditMode ? editDetailsError : recoverDetailsError
  const hasMalformedDetails = (
    (isEditMode || isRecoverMode)
    && (
      !lockedClass
      || typeof lockedClass !== "object"
      || Array.isArray(lockedClass)
      || !lockedClass.id
    )
  )
  if (coursesError || detailsError || hasMalformedDetails) {
    return (
      <div role="alert" className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 p-4 rounded-xl text-sm font-semibold flex flex-col items-start gap-3">
        <span>{cc.loadFailed || "The class form could not be loaded. Please try again."}</span>
        <button
          type="button"
          onClick={() => {
            if (isEditMode) refetchEditDetails()
            else if (isRecoverMode) refetchRecoverDetails()
            else refetchCourses()
          }}
          className="rounded-xl bg-[#990011] dark:bg-[#B20514] hover:bg-[#80000e] dark:hover:bg-[#990011] px-4 py-2 text-xs font-bold text-white"
        >
          {cc.retry || "Try again"}
        </button>
      </div>
    )
  }

  const pageTitle = isEditMode
    ? (cc.editClass || "Edit Class")
    : isRecoverMode
      ? (cc.reopenClass || "Reopen Class (Recover)")
      : (cc.createClass || "Create Class")

  const sectionTitle = isEditMode
    ? (cc.classInformation || "Class Information")
    : isRecoverMode
      ? (cc.recoverClassInfo || "Recover Class Information")
      : (cc.classInfoTitle || cc.classInformation || "Thông tin lớp học")

  return (
    <div className="flex flex-col gap-6 pb-24 sm:pb-28 text-[#2e2e2e] dark:text-gray-200 flex-1">

      {/* ─── Breadcrumb ─── */}
      <Breadcrumb
        items={[
          { label: c.title || "Khóa học của tôi", onClick: isFormBusy ? undefined : () => confirmLeave(() => navigate("/workspace/courses")) },
          { label: pageTitle },
        ]}
      />

      {/* ─── Header ─── */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => confirmLeave(() => navigate(-1))}
          disabled={isFormBusy}
          className="p-2.5 border border-border dark:border-[#3F3F3F] hover:bg-gray-100/80 dark:hover:bg-[#2A2A2A] text-gray-600 dark:text-gray-300 rounded-xl transition-all cursor-pointer shadow-sm flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
          title={t.back || t.common?.back || "Quay lại"}
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950 dark:text-white">
          {pageTitle}
        </h1>
      </div>

      {/* ─── Main Form Box ─── */}
      <form
        onSubmit={handleSubmit}
        aria-busy={isFormBusy}
        className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-6 border border-border dark:border-[#3F3F3F] shadow-sm flex flex-col gap-6 flex-1"
      >

        <h2 className="text-lg font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-[#3F3F3F] pb-2">
          {sectionTitle}
        </h2>

        {isEditMode && isClassArchivedOrFinished && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-700/40 bg-amber-50/70 dark:bg-amber-900/20 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
            <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {cc.archivedClassBanner || "This class has finished or been archived. Changes can no longer be saved."}
            </span>
          </div>
        )}

        {/* Form Content Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 flex-1">

          {/* LEFT COLUMN: Main input fields (Span 3 of 5) */}
          <div className="xl:col-span-3 flex flex-col gap-5">

            {/* Course Selector */}
            <div className="flex flex-col gap-2">
              <label htmlFor="class-course" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {cc.belongsToCourseOptional || cc.belongsToCourse || "Belongs to Course (Optional)"}
              </label>
              <Dropdown
                options={courseOptions}
                value={courseId}
                onChange={(val) => handleCourseChange(val)}
                disabled={isEditMode || isRecoverMode || !!initialCourseId}
                placeholder={cc.noCourseOption || cc.selectCourseOption || "-- Standalone Class (No Course) --"}
                dropdownClassName="w-full"
                trigger={(isOpen, selectedOption, toggle) => (
                  <button
                    id="class-course"
                    type="button"
                    onClick={toggle}
                    aria-invalid={Boolean(errors.courseId)}
                    aria-describedby={errors.courseId ? "class-course-error" : undefined}
                    disabled={isEditMode || isRecoverMode || !!initialCourseId}
                    className={`w-full h-11 px-4 rounded-xl flex items-center justify-between gap-2 transition bg-white dark:bg-[#222222] border text-gray-800 dark:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600 focus:border-[#990011] dark:focus:border-[#FF6B6B] cursor-pointer text-sm font-semibold disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-gray-100/70 dark:disabled:bg-[#2A2A2A] ${errors.courseId ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F]"
                      }`}
                  >
                    <span className={courseId ? "text-gray-800 dark:text-gray-100 font-semibold truncate" : "text-gray-400 dark:text-gray-400 font-normal truncate"}>
                      {selectedOption?.label || (courseId ? lockedCourseTitle : (cc.noCourseOption || cc.selectCourseOption || "-- Standalone Class (No Course) --"))}
                    </span>
                    <ChevronDown size={14} className={`text-gray-400 dark:text-gray-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                )}
              />
            </div>

            {/* Class Name */}
            <div className="flex flex-col gap-2">
              <label htmlFor="class-name" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.className} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span></label>
              <input
                id="class-name"
                type="text"
                value={className}
                aria-invalid={Boolean(errors.className)}
                aria-describedby={errors.className ? "class-name-error" : undefined}
                onChange={(e) => {
                  setField("className", e.target.value)
                  clearError("className")
                }}
                disabled={isRecoverMode}
                placeholder={cc.placeholderClassName || "Enter class name"}
                className={`w-full h-11 px-4 bg-white dark:bg-[#222222] border ${errors.className ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-600 focus:border-[#990011] dark:focus:border-[#FF6B6B]"} outline-none rounded-xl text-sm font-semibold text-gray-800 dark:text-gray-100 transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-gray-100/70 dark:disabled:bg-[#2A2A2A]`}
              />
              {errors.className && (
                <p id="class-name-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.classNameRequired || cc.toastEnterClassName || "Vui lòng nhập tên lớp học."}
                </p>
              )}
            </div>

            {/* Language & Level Select Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor="class-language" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.language} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span></label>
                <Dropdown
                  options={languageOptions}
                  value={selectedLanguage}
                  onChange={(val) => {
                    setField("selectedLanguage", val)
                    setField("level", "")
                    clearError("selectedLanguage")
                  }}
                  disabled={isRecoverMode || !!initialCourseId || !!courseId || isStructureLocked}
                  placeholder={c.languagePlaceholder || cc.languagePlaceholder || "—"}
                  dropdownClassName="w-full"
                  trigger={(isOpen, selectedOption, toggle) => (
                    <button
                      id="class-language"
                      type="button"
                      onClick={toggle}
                      aria-invalid={Boolean(errors.selectedLanguage)}
                      aria-describedby={errors.selectedLanguage ? "class-language-error" : undefined}
                      disabled={isRecoverMode || !!initialCourseId || !!courseId || isStructureLocked}
                      className={`w-full h-11 px-4 rounded-xl flex items-center justify-between gap-2 transition bg-white dark:bg-[#222222] border text-gray-800 dark:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600 focus:border-[#990011] dark:focus:border-[#FF6B6B] cursor-pointer text-sm font-semibold disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-gray-100/70 dark:disabled:bg-[#2A2A2A] ${errors.selectedLanguage ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F]"
                        }`}
                    >
                      <span className={selectedLanguage ? "text-gray-800 dark:text-gray-100 font-semibold truncate" : "text-gray-400 dark:text-gray-400 font-normal truncate"}>
                        {selectedOption?.label || (selectedLanguage ? getLocalizedLanguageName(selectedLanguage, t) : (c.languagePlaceholder || cc.languagePlaceholder || "—"))}
                      </span>
                      <ChevronDown size={14} className={`text-gray-400 dark:text-gray-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  )}
                />
                {errors.selectedLanguage && (
                  <p id="class-language-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {cc.languageRequired || cc.toastSelectLanguage || "Vui lòng chọn ngôn ngữ."}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="class-level" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.level} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span></label>
                <Dropdown
                  options={levelOptions}
                  value={level}
                  onChange={(val) => {
                    setField("level", val)
                    clearError("level")
                  }}
                  disabled={!selectedLanguage || isRecoverMode || isLevelDisabled}
                  placeholder={c.levelPlaceholder || "Eg. A1, B2..."}
                  dropdownClassName="w-full"
                  trigger={(isOpen, selectedOption, toggle) => (
                    <button
                      id="class-level"
                      type="button"
                      onClick={toggle}
                      aria-invalid={Boolean(errors.level)}
                      aria-describedby={errors.level ? "class-level-error" : undefined}
                      disabled={!selectedLanguage || isRecoverMode || isLevelDisabled}
                      className={`w-full h-11 px-4 rounded-xl flex items-center justify-between gap-2 transition bg-white dark:bg-[#222222] border text-gray-800 dark:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600 focus:border-[#990011] dark:focus:border-[#FF6B6B] cursor-pointer text-sm font-semibold disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-gray-100/70 dark:disabled:bg-[#2A2A2A] ${errors.level ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F]"
                        }`}
                    >
                      <span className={level ? "text-gray-800 dark:text-gray-100 font-semibold truncate" : "text-gray-400 dark:text-gray-400 font-normal truncate"}>
                        {selectedOption?.label || level || (c.levelPlaceholder || "Eg. A1, B2...")}
                      </span>
                      <ChevronDown size={14} className={`text-gray-400 dark:text-gray-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  )}
                />
                {errors.level && (
                  <p id="class-level-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {cc.levelRequired || cc.toastSelectLevel || "Vui lòng chọn trình độ."}
                  </p>
                )}
              </div>
            </div>

            {/* Number of Sessions & Capacity Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Number of Sessions */}
              <div className="flex flex-col gap-2">
                <label htmlFor="class-sessions" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.numberOfSessions} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span></label>
                <div className={`flex items-center bg-white dark:bg-[#222222] border ${errors.sessions ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-600 focus-within:border-[#990011] dark:focus-within:border-[#FF6B6B]"} rounded-xl overflow-hidden h-11 transition-all ${isStructureLocked ? "opacity-75 bg-gray-100/70 dark:bg-[#2A2A2A]" : ""}`}>
                  <button
                    type="button"
                    onClick={() => setField("sessions", Math.max(1, (parseInt(sessions, 10) || 1) - 1))}
                    disabled={recurrence.endCondition === "until" || recurrence.frequency === "single" || isStructureLocked}
                    className="w-12 h-full bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white flex items-center justify-center transition-all font-bold select-none active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    id="class-sessions"
                    type="number"
                    aria-invalid={Boolean(errors.sessions)}
                    aria-describedby={errors.sessions ? "class-sessions-error" : undefined}
                    value={recurrence.endCondition === "until" || recurrence.frequency === "single" ? effectiveSessions : sessions}
                    disabled={recurrence.endCondition === "until" || recurrence.frequency === "single" || isStructureLocked}
                    onChange={(e) => {
                      setField("sessions", Math.max(1, parseInt(e.target.value, 10) || 1))
                      clearError("sessions")
                    }}
                    className="flex-1 h-full text-center bg-transparent border-none outline-none font-bold text-sm text-gray-800 dark:text-gray-100 focus:bg-white dark:focus:bg-[#222222] disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => setField("sessions", (parseInt(sessions, 10) || 0) + 1)}
                    disabled={recurrence.endCondition === "until" || recurrence.frequency === "single" || isStructureLocked}
                    className="w-12 h-full bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white flex items-center justify-center transition-all font-bold select-none active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                {errors.sessions && (
                  <p id="class-sessions-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {cc.sessionsRequired || cc.toastEnterSessions || "Vui lòng nhập số buổi hợp lệ."}
                  </p>
                )}
              </div>

              {/* Capacity */}
              <div className="flex flex-col gap-2">
                <label htmlFor="class-capacity" className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.capacity} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span></label>
                <div className={`flex items-center bg-white dark:bg-[#222222] border ${errors.capacity ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-600 focus-within:border-[#990011] dark:focus-within:border-[#FF6B6B]"} rounded-xl overflow-hidden h-11 transition-all ${isClassArchivedOrFinished ? "opacity-75 bg-gray-100/70 dark:bg-[#2A2A2A]" : ""}`}>
                  <button
                    type="button"
                    disabled={isClassArchivedOrFinished || (isEditMode && capacityBounds && (parseInt(capacity, 10) || 0) <= capacityBounds.min)}
                    onClick={() => {
                      const minCap = isEditMode && capacityBounds ? capacityBounds.min : 1
                      setField("capacity", Math.max(minCap, (parseInt(capacity, 10) || minCap) - 1))
                    }}
                    className="w-12 h-full bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white flex items-center justify-center transition-all font-bold select-none active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    id="class-capacity"
                    type="number"
                    min={isEditMode && capacityBounds ? capacityBounds.min : 1}
                    max={isEditMode && capacityBounds?.max != null ? capacityBounds.max : undefined}
                    disabled={isClassArchivedOrFinished}
                    aria-invalid={Boolean(errors.capacity)}
                    aria-describedby={errors.capacity ? "class-capacity-error" : undefined}
                    value={capacity}
                    onChange={(e) => {
                      setField("capacity", Math.max(1, parseInt(e.target.value, 10) || 1))
                      clearError("capacity")
                    }}
                    className="flex-1 h-full text-center bg-transparent border-none outline-none font-bold text-sm text-gray-800 dark:text-gray-100 focus:bg-white dark:focus:bg-[#222222] disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    disabled={isClassArchivedOrFinished || (isEditMode && capacityBounds?.max != null && (parseInt(capacity, 10) || 0) >= capacityBounds.max)}
                    onClick={() => {
                      const nextCap = (parseInt(capacity, 10) || 0) + 1
                      const capped = isEditMode && capacityBounds?.max != null ? Math.min(capacityBounds.max, nextCap) : nextCap
                      setField("capacity", capped)
                    }}
                    className="w-12 h-full bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white flex items-center justify-center transition-all font-bold select-none active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                {isEditMode && capacityBounds && (
                  <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    {capacityBounds.max != null
                      ? (cc.capacityTierHint || "Allowed capacity in current tier: {{min}} – {{max}} students.")
                          .replace("{{min}}", String(capacityBounds.min))
                          .replace("{{max}}", String(capacityBounds.max))
                      : (cc.capacityTierMinOnlyHint || "Minimum allowed capacity: {{min}} students.")
                          .replace("{{min}}", String(capacityBounds.min))}
                  </p>
                )}
                {errors.capacity && (
                  <p id="class-capacity-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {cc.capacityRequired || cc.toastEnterCapacity || "Vui lòng nhập sĩ số hợp lệ."}
                  </p>
                )}
              </div>
            </div>

            {/* Attendance Requirements Block */}
            <div className={`bg-white dark:bg-[#222222] rounded-2xl p-4 sm:p-5 border border-border dark:border-[#3F3F3F] flex flex-col md:flex-row gap-4 sm:gap-6 md:gap-8 items-stretch justify-between ${isEditMode ? "opacity-75 bg-slate-50/50 dark:bg-[#1f1f1f]" : ""}`}>
              {/* Left Column: Minimum Attendance Rate */}
              <div className="flex-1 flex flex-col gap-3 justify-center">
                {/* Header row */}
                <div className="flex items-center gap-2">
                  <div
                    role="checkbox"
                    tabIndex={isEditMode ? -1 : 0}
                    aria-checked={requireMinAttendance}
                    onClick={() => !isEditMode && setField("requireMinAttendance", !requireMinAttendance)}
                    onKeyDown={(e) => {
                      if (!isEditMode && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault()
                        setField("requireMinAttendance", !requireMinAttendance)
                      }
                    }}
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-all ${isEditMode
                      ? "cursor-not-allowed opacity-60 bg-gray-100 dark:bg-[#2A2A2A] border-gray-300 dark:border-[#3F3F3F] text-gray-500"
                      : requireMinAttendance
                        ? "bg-[#990011] dark:bg-[#B20514] border-[#990011] dark:border-[#B20514] text-white cursor-pointer"
                        : "bg-white dark:bg-[#2A2A2A] border-gray-300 dark:border-[#3F3F3F] hover:border-gray-400 cursor-pointer"
                      }`}
                  >
                    {requireMinAttendance && <Check size={14} strokeWidth={3} />}
                  </div>
                  <span
                    onClick={() => !isEditMode && setField("requireMinAttendance", !requireMinAttendance)}
                    className={`font-bold text-sm text-gray-800 dark:text-gray-200 select-none flex-1 ${isEditMode ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                  >
                    {cc.requireMinAttendanceLabel || "Yêu cầu tỷ lệ tham dự tối thiểu"}
                  </span>
                  <InfoTooltip
                    text={cc.requireMinAttendanceTooltip || "Học viên cần tham dự tối thiểu tỷ lệ số buổi này để đủ điều kiện hoàn thành lớp học."}
                    placement="top-right"
                    ariaLabel={cc.requireMinAttendanceLabel || "Yêu cầu tỷ lệ tham dự tối thiểu"}
                  />
                </div>

                {/* Content row */}
                <div className="flex flex-row items-center justify-between sm:justify-start gap-3 sm:gap-4 pt-1">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {cc.minAttendanceRateLabel || "Tỷ lệ tham dự tối thiểu"}
                  </span>
                  <div className={`flex items-center border rounded-xl overflow-hidden bg-white dark:bg-[#1A1A1A] h-10 w-28 sm:w-32 shrink-0 transition-all ${(!isEditMode && requireMinAttendance) ? "border-gray-300 dark:border-[#3F3F3F] hover:border-gray-400 focus-within:border-[#990011] dark:focus-within:border-[#FF6B6B]" : "border-gray-200 dark:border-[#333333] bg-gray-50 dark:bg-[#2A2A2A] opacity-60 cursor-not-allowed"
                    }`}>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      disabled={isEditMode || !requireMinAttendance}
                      value={minAttendanceRate}
                      onChange={(e) => {
                        if (isEditMode) return
                        const val = Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0))
                        setField("minAttendanceRate", val)
                      }}
                      className="w-full h-full px-3 text-center font-bold text-sm text-gray-800 dark:text-gray-100 outline-none bg-transparent disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <div className="h-full bg-gray-50 dark:bg-[#2A2A2A] border-l border-gray-200 dark:border-[#3F3F3F] px-3 flex items-center justify-center text-xs font-bold text-gray-500 dark:text-gray-400 shrink-0 select-none">
                      %
                    </div>
                  </div>
                </div>
              </div>

              {/* Divider for md screens and mobile */}
              <div className="hidden md:block w-px bg-border dark:bg-[#3F3F3F] self-stretch" />
              <div className="block md:hidden border-t border-border/80 dark:border-[#3F3F3F] my-0.5" />

              {/* Right Column: Attendance Calculation Type */}
              <div className="flex-1 flex flex-col gap-3 justify-center">
                {/* Header row */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-gray-800 dark:text-gray-200 flex-1">
                    {cc.requireAttendanceTypeLabel || "Yêu cầu Lần tham dự"}
                  </span>
                  <InfoTooltip
                    text={cc.requireAttendanceTypeTooltip || "Quy định cách tính khi học viên vào lớp muộn: có tính vào buổi tham dự hay không."}
                    placement="top-right"
                    ariaLabel={cc.requireAttendanceTypeLabel || "Yêu cầu Lần tham dự"}
                  />
                </div>

                {/* Radio options */}
                <div className="flex flex-col gap-2.5 pt-1">
                  <label
                    onClick={() => {
                      if (isEditMode) return
                      setField("lateAttendancePolicy", "CountLate")
                      setField("includeLateAttendance", true)
                    }}
                    className={`flex items-center gap-2.5 select-none group ${isEditMode ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                  >
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${(lateAttendancePolicy === "CountLate" || includeLateAttendance)
                      ? "border-[#990011] dark:border-[#FF6B6B] bg-white dark:bg-[#222222]"
                      : "border-gray-300 dark:border-[#3F3F3F] group-hover:border-gray-400 bg-white dark:bg-[#222222]"
                      }`}>
                      {(lateAttendancePolicy === "CountLate" || includeLateAttendance) && <div className="w-2 h-2 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />}
                    </div>
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white">
                      {cc.includeLateAttendanceOption || "Tính cả lần tham dự muộn"}
                    </span>
                  </label>

                  <label
                    onClick={() => {
                      if (isEditMode) return
                      setField("lateAttendancePolicy", "IgnoreLate")
                      setField("includeLateAttendance", false)
                    }}
                    className={`flex items-center gap-2.5 select-none group ${isEditMode ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                  >
                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${(lateAttendancePolicy === "IgnoreLate" || !includeLateAttendance)
                      ? "border-[#990011] dark:border-[#FF6B6B] bg-white dark:bg-[#222222]"
                      : "border-gray-300 dark:border-[#3F3F3F] group-hover:border-gray-400 bg-white dark:bg-[#222222]"
                      }`}>
                      {(lateAttendancePolicy === "IgnoreLate" || !includeLateAttendance) && <div className="w-2 h-2 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />}
                    </div>
                    <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white">
                      {cc.excludeLateAttendanceOption || "Không tính lần tham dự muộn"}
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {/* Row 1: Thời gian tuyển sinh (Admission Period) */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {cc.admissionPeriod || "Thời gian tuyển sinh"} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span>
              </label>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="flex-1 min-w-0">
                  <DateTimePicker
                    dateValue={admissionStart}
                    timeValue={admissionStartHours}
                    disabled={isEnrollmentDateLocked}
                    onChange={(dateStr, timeStr) => {
                      setField("admissionStart", dateStr)
                      setField("admissionStartHours", timeStr)
                      clearError("admissionStart")
                    }}
                    color="#990011"
                    error={Boolean(errors.admissionStart)}
                    className="w-full"
                  />
                </div>
                <span className="text-gray-400 dark:text-gray-400 font-bold select-none text-base shrink-0 px-0.5">—</span>
                <div className="flex-1 min-w-0">
                  <DateTimePicker
                    dateValue={admissionEnd}
                    timeValue={admissionEndHours}
                    disabled={isEnrollmentDateLocked}
                    onChange={(dateStr, timeStr) => {
                      setField("admissionEnd", dateStr)
                      setField("admissionEndHours", timeStr)
                      clearError("admissionEnd")
                    }}
                    color="#990011"
                    error={Boolean(errors.admissionEnd)}
                    className="w-full"
                  />
                </div>
              </div>
              {isEditMode && isEnrollmentDateLocked && (
                <p className="flex items-start gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  <Info size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{cc.enrollmentDateLockedNote || "Enrollment dates are locked because this class is currently teaching."}</span>
                </p>
              )}
              {(errors.admissionStart || errors.admissionEnd) && (
                <p id="class-admission-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.admissionRequired || cc.toastAdmissionAndStart || "Vui lòng chọn thời gian tuyển sinh."}
                </p>
              )}
            </div>

            {/* Row 2: Thời gian bắt đầu & Thời gian lưu trữ lớp sau kết thúc */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 sm:gap-3">
              {/* Col 1: Thời gian bắt đầu */}
              <div ref={startDateSectionRef} className="flex-1 min-w-0 flex flex-col gap-2">
                <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  {cc.startDate || "Thời gian bắt đầu"} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span>
                </label>
                <DateTimePicker
                  dateValue={startDate}
                  timeValue={startDateHours}
                  disabled={isStructureLocked}
                  onChange={(dateStr, timeStr) => {
                    setField("startDate", dateStr)
                    setField("startDateHours", timeStr)
                    clearError("startDate")
                    clearError("startDateMismatch")
                  }}
                  color="#990011"
                  error={Boolean(errors.startDate || startDateWeekdayMismatch)}
                  className="w-full"
                />
                {errors.startDate && !startDateWeekdayMismatch && !errors.startDateMismatch && (
                  <p id="class-start-date-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {cc.startDateRequired || cc.toastAdmissionAndStart || "Vui lòng chọn ngày bắt đầu lớp học."}
                  </p>
                )}
                {(startDateWeekdayMismatch || errors.startDateMismatch) && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-red-600 dark:text-red-400"
                  >
                    {cc.startDateWeekdayMismatch ||
                      "Start date must fall on one of the selected teaching days."}
                  </p>
                )}
              </div>

              {/* Invisible spacer to match the dash in Row 1 */}
              <span className="hidden sm:flex invisible font-bold select-none text-base shrink-0 px-0.5 pointer-events-none">—</span>

              {/* Col 2: Thời gian lưu trữ lớp sau kết thúc */}
              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  {cc.retentionPeriod || "Thời gian lưu trữ lớp sau kết thúc"}
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex items-center bg-white dark:bg-[#222222] border border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-600 focus-within:border-[#990011] dark:focus-within:border-[#FF6B6B] rounded-xl overflow-hidden h-11 transition-all">
                    <button
                      type="button"
                      disabled={(parseInt(retentionDays, 10) || 0) <= 0}
                      onClick={() => setField("retentionDays", Math.max(0, (parseInt(retentionDays, 10) || 0) - 1))}
                      className="w-12 h-full bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white flex items-center justify-center transition-all font-bold select-none active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={retentionDays ?? 10}
                      onChange={(e) => {
                        const val = Math.min(10, Math.max(0, parseInt(e.target.value, 10) || 0))
                        setField("retentionDays", val)
                      }}
                      className="flex-1 h-full text-center bg-transparent border-none outline-none font-bold text-sm text-gray-800 dark:text-gray-100 focus:bg-white dark:focus:bg-[#222222] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      disabled={(parseInt(retentionDays, 10) || 0) >= 10}
                      onClick={() => setField("retentionDays", Math.min(10, (parseInt(retentionDays, 10) || 0) + 1))}
                      className="w-12 h-full bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white flex items-center justify-center transition-all font-bold select-none active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <span className="text-sm font-semibold text-gray-700 dark:text-gray-300 select-none shrink-0">
                    {cc.daysUnit || "ngày"}
                  </span>
                </div>
              </div>
            </div>

            {/* Teaching Schedule */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.teachingSchedule}</label>
              {!isEditMode && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white dark:bg-[#222222] rounded-2xl p-4 border border-border dark:border-[#3F3F3F]">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex flex-col gap-2">
                  {cc.recurrenceFrequency || "Repeat"}
                  <Dropdown value={recurrence.frequency} options={[{ value: "weekly", label: cc.selectedWeekdays || "On selected weekdays" }, { value: "daily", label: cc.daily || "Daily" }, { value: "single", label: cc.singleClass || "One-off class" }]}
                    dropdownClassName="w-full"
                    onChange={frequency => {
                      setField("recurrence", { ...recurrence, frequency })
                      if (frequency === "daily") setField("checkedDays", Object.fromEntries(DAYS_OF_WEEK.map(day => [day.key, true])))
                      if (frequency === "single" && startDate) {
                        try {
                          const dayKey = RECURRENCE_DAYS[parseCalendarDate(startDate).getUTCDay()]
                          setField("checkedDays", Object.fromEntries(DAYS_OF_WEEK.map(day => [day.key, day.key === dayKey])))
                        } catch {
                          // Ignore an incomplete start date until it is valid.
                        }
                      }
                    }} />
                </label>
                {recurrence.frequency !== "single" && <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex flex-col gap-2">
                  {cc.repeatEvery || "Repeat every"} ({recurrence.frequency === "daily" ? (cc.recurrenceDaysUnit || "days") : (cc.weeksUnit || "weeks")})
                  <input type="number" min="1" max={recurrence.frequency === "daily" ? 52 : 4} value={recurrence.interval} onChange={event => setField("recurrence", { ...recurrence, interval: event.target.value })} className="h-11 px-4 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] text-gray-800 dark:text-gray-100 text-sm" />
                </label>}
                {recurrence.frequency !== "single" && <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex flex-col gap-2">
                  {cc.recurrenceEnds || "Ends"}
                  <Dropdown value={recurrence.endCondition} options={[{ value: "count", label: cc.afterSessions || "After the number of sessions above" }, { value: "until", label: cc.onDate || "On a date (inclusive)" }]} onChange={endCondition => setField("recurrence", { ...recurrence, endCondition })} dropdownClassName="w-full" />
                </label>}
                {recurrence.frequency !== "single" && recurrence.endCondition === "until" && <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex flex-col gap-2">
                  {cc.recurrenceEndDate || "Last teaching date"}
                  <DatePicker selected={parseLocalDateString(recurrence.endDate)} onChange={date => setField("recurrence", { ...recurrence, endDate: toLocalDateString(date) })} minDate={parseLocalDateString(startDate)} />
                </label>}
                <p className="text-xs text-gray-500 dark:text-gray-400 sm:col-span-2">{cc.scheduleTimezone || "Schedule time zone"}: {userTimeZone}</p>
                {recurrenceEndDateInvalid && <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400 sm:col-span-2">{cc.recurrenceEndDateInvalid || "Recurrence end date must be on or after the start date."}</p>}
              </div>}

              {/* Outer Gray Container */}
              <div className={`bg-white dark:bg-[#222222] rounded-2xl p-4 border ${errors.checkedDays || startDateWeekdayMismatch ? "border-red-500 ring-2 ring-red-200 dark:ring-red-900/30" : "border-border dark:border-[#3F3F3F]"} flex flex-col gap-4 ${isStructureLocked ? "opacity-75" : ""}`}>
                {isEditMode && isStructureLocked && (
                  <div role="note" className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-700/40 bg-amber-50/70 dark:bg-amber-900/20 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                    <Info size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {hasConfirmedEnrollments
                        ? (cc.cannotChangeScheduleDirectly || cc.scheduleLockedNote || "The schedule cannot be modified directly because students have already enrolled.")
                        : (cc.scheduleLockedNote || cc.scheduleLocked || "Teaching schedule cannot be changed for this class.")}
                    </span>
                  </div>
                )}
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
                  {cc.chooseDays || "Choose days of the week"}
                </span>

                {/* Day selector boxes */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center bg-gray-50/50 dark:bg-[#1A1A1A] p-1.5 rounded-xl border border-border dark:border-[#3F3F3F]">
                  {DAYS_OF_WEEK.map((day) => {
                    const isChecked = checkedDays[day.key]
                    const isDayDisabled = isStructureLocked || (!isEditMode && recurrence.frequency === "daily")
                    return (
                      <button
                        type="button"
                        key={day.key}
                        aria-pressed={isChecked}
                        disabled={isDayDisabled}
                        onClick={() => {
                          if (!isDayDisabled) {
                            handleToggleDay(day.key)
                            clearError("startDateMismatch")
                          }
                        }}
                        className={`flex flex-col gap-1.5 sm:gap-2 py-2 select-none transition-all rounded-lg ${isDayDisabled ? "cursor-not-allowed" : "cursor-pointer"} ${isChecked ? "bg-[#990011] dark:bg-[#B20514] text-white" : "bg-transparent hover:bg-white dark:hover:bg-[#2A2A2A] disabled:hover:bg-transparent"
                          }`}
                      >
                        <span className={`text-[10px] font-black uppercase tracking-wider ${isChecked ? "text-white" : "text-gray-400 dark:text-gray-400"}`}>
                          {cc.days?.[day.key]?.short || cc.days?.[day.key]?.code || day.label}
                        </span>
                        <div className="flex justify-center">
                          <div className={`w-3 h-3 rounded-full border flex items-center justify-center transition-all ${isChecked
                            ? "bg-white border-white dark:bg-[#1A1A1A] dark:border-[#1A1A1A]"
                            : "border-gray-300 dark:border-gray-600 bg-white dark:bg-[#222222]"
                            }`}>
                            {isChecked && <div className="w-1 h-1 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Detailed schedule sub-label */}
                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">
                  {cc.detailedSchedule || "Detailed schedule slots"}
                </span>

                {/* Time slots detailed grid */}
                <div className="flex flex-col gap-3">
                  {DAYS_OF_WEEK.map((day) => {
                    const isChecked = checkedDays[day.key]
                    if (!isChecked) return null

                    return (
                      <div key={day.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 first:pt-0 border-t border-border dark:border-[#3F3F3F] first:border-t-0">
                        {/* Day badge & label */}
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#990011] dark:bg-[#B20514] text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0">
                            {cc.days?.[day.key]?.code || cc.days?.[day.key]?.short || day.code}
                          </div>
                          <span className="text-sm font-bold text-gray-800 dark:text-gray-200">
                            {cc.days?.[day.key]?.full || day.fullName}
                          </span>
                        </div>

                        {/* Start and end times */}
                        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                          <DatePicker
                            value={timeSlots[day.key].start}
                            disabled={isStructureLocked}
                            onChange={(val) => handleTimeChange(day.key, "start", val || "")}
                            mode="time"
                            color="#990011"
                            placeholder="--:--"
                            className="flex-1 sm:flex-initial sm:w-28"
                          />
                          <span className="text-gray-300 dark:text-gray-600 font-bold text-xs flex-shrink-0">-</span>
                          <DatePicker
                            value={timeSlots[day.key].end}
                            disabled={isStructureLocked}
                            onChange={(val) => handleTimeChange(day.key, "end", val || "")}
                            mode="time"
                            color="#990011"
                            placeholder="--:--"
                            className="flex-1 sm:flex-initial sm:w-28"
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              {errors.checkedDays && (
                <p id="class-days-error" role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.daysRequired || cc.toastSelectSchedule || "Vui lòng chọn ít nhất một ngày dạy."}
                </p>
              )}
              {invalidTimeSlotDays.length > 0 && (
                <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {cc.toastInvalidScheduleTime || "Each class must end after it starts."}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Description, Fees & Invite (Span 2 of 5) */}
          <div className="xl:col-span-2 flex flex-col gap-5">

            {/* Class Thumbnail */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                {cc.thumbnailLabel || c.avatarLabel || "Thumbnail"}
              </label>
              <div
                role="button"
                tabIndex={0}
                onClick={handleThumbnailClick}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    handleThumbnailClick()
                  }
                }}
                className="group relative border border-dashed border-border dark:border-[#3F3F3F] rounded-2xl p-4 bg-white dark:bg-[#222222] hover:border-gray-300 dark:hover:border-gray-500 hover:bg-gray-50/80 dark:hover:bg-[#2A2A2A] flex flex-col items-center justify-center text-center min-h-[150px] cursor-pointer transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleThumbnailFileChange}
                />
                {safeThumbnailPreviewUrl && !thumbnailError ? (
                  <div className="relative w-full max-h-[190px] flex justify-center overflow-hidden rounded-xl">
                    <img
                      src={safeThumbnailPreviewUrl}
                      alt="Class thumbnail preview"
                      onError={() => setFailedThumbnailUrl(safeThumbnailPreviewUrl)}
                      className="object-contain max-h-[180px]"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 group-focus:opacity-100 flex items-center justify-center text-white font-semibold text-sm transition-opacity rounded-xl">
                      {cc.changeThumbnail || "Change image"}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-[#2A2A2A] flex items-center justify-center text-gray-400 dark:text-gray-400 group-hover:scale-105 transition-transform">
                      <Upload size={20} />
                    </div>
                    <div className="text-xs text-gray-400 dark:text-gray-400 font-semibold space-y-1">
                      <p>{c.avatarDesc1 || "Supports PNG, JPEG, and WebP."}</p>
                      <p>{c.avatarDesc2 || "File size must be under 5MB"}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Class Description TinyMCE Editor */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.classDescription || "Mô tả lớp học"}</label>
              <Editor
                key={`tinymce-${resolvedTheme}`}
                tinymceScriptSrc="/tinymce/tinymce.min.js"
                value={description}
                disabled={isRecoverMode}
                onEditorChange={(newContent) => {
                  setField("description", newContent)
                  clearError("description")
                }}
                init={{
                  height: 220,
                  menubar: false,
                  statusbar: false,
                  plugins: ["autolink", "lists", "link", "charmap", "emoticons"],
                  toolbar:
                    "bold italic underline strikethrough | emoticons link | bullist numlist | removeformat",
                  placeholder: cc.placeholderDescription || "Enter class description (optional)",
                  ...getTinyMceThemeInit(isDark),
                  readonly: isRecoverMode,
                }}
              />
            </div>

            {/* Fee & Actual amount Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.feePerStudent} <span className="text-[#990011] dark:text-[#FF6B6B]">*</span></label>
                <div className="relative">
                  <input
                    type="text"
                    disabled={isPriceLocked || isRecoverMode}
                    value={fee ? parseInt(fee).toLocaleString("vi-VN") : ""}
                    onChange={(e) => formatFeeInput(e.target.value)}
                    placeholder="850.000"
                    className={`w-full h-11 pl-4 pr-12 bg-white dark:bg-[#222222] border rounded-xl outline-none text-sm font-extrabold text-gray-800 dark:text-gray-100 transition-all placeholder:text-gray-400 dark:placeholder:text-gray-500 disabled:opacity-75 disabled:cursor-not-allowed disabled:bg-gray-100/70 dark:disabled:bg-[#2A2A2A] ${!(isEditMode && isPriceLocked) && feeNum < minFee ? "border-[#e11d48]" : "border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-gray-600 focus:border-[#990011] dark:focus:border-[#FF6B6B]"}`}
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-400 font-extrabold text-xs">VND</span>
                </div>
                {isEditMode && isPriceLocked && (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    {cc.priceLockedNote || cc.priceLocked || "Tuition fee is locked because students have already enrolled."}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider">{cc.actualAmount}</label>
                <div className="relative">
                  <input
                    type="text"
                    value={amountReceived}
                    disabled
                    className="w-full h-11 pl-4 pr-12 bg-primaryBg/40 dark:bg-[#2A2A2A] border border-transparent rounded-xl text-sm font-extrabold text-gray-500 dark:text-gray-400 cursor-not-allowed"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 font-extrabold text-xs">VND</span>
                </div>
              </div>
            </div>

            {/* Platform Fee info message */}
            <CommissionNotice
              language={language}
              message={labelCommissionNote}
              linkLabel={cc.commissionPolicyLink || "Xem chi tiết điều kiện"}
            />

            {/* Minimum Tuition Fee warning message */}
            {!(isEditMode && isPriceLocked) && feeNum < minFee && (
              <div className="flex gap-2 text-[10px] text-[#e11d48] dark:text-[#FDA4AF] font-bold items-start bg-rose-50/40 dark:bg-[#e11d48]/10 p-2.5 rounded-xl border border-[#fda4af] dark:border-[#e11d48]/30">
                <Info size={13} className="text-[#e11d48] dark:text-[#FDA4AF] flex-shrink-0 mt-0.5" />
                <span>
                  {(cc.minTuitionFeeNote || "Mức học phí tối thiểu cho cấu hình lớp học này là {{minFee}} VNĐ. Vui lòng điều chỉnh lại!")
                    .replace("{{minFee}}", formatCurrency(minFee))}
                </span>
              </div>
            )}

            {!isEditMode && <ClassCreationOptions state={state} setField={setField} />}
            {/* Calendar & Schedule Preview */}
            {(
              <ClassScheduleCalendarPreview
                startDate={startDate}
                sessions={sessions}
                checkedDays={checkedDays}
                timeSlots={timeSlots}
                editingClassId={id}
                isEditMode={isEditMode}
                occurrenceDates={isEditMode ? undefined : recurrenceResult.dates}
              />
            )}
          </div>
        </div>

        {/* BOTTOM ACTION BAR */}
        <div className={`mb-4 flex flex-col sm:flex-row ${isEditMode ? "justify-end" : "justify-between"} items-stretch sm:items-center gap-4 sm:gap-6 pt-6 border-t border-border dark:border-[#3F3F3F] mt-auto w-full`}>
          {/* Left Side: Fee detail (only shown when creating a new class) */}
          {!isEditMode && (
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <InfoTooltip
                content={feeTiersTooltipContent}
                placement="top-left"
                trigger={
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors ${feeDetails.openingFee > 0
                      ? "bg-[#990011]/10 dark:bg-[#FF6B6B]/20 text-[#990011] dark:text-[#FF6B6B] hover:bg-[#990011]/20 dark:hover:bg-[#FF6B6B]/30"
                      : "bg-[#15803D]/10 dark:bg-[#15803D]/20 text-[#15803D] dark:text-[#86EFAC] hover:bg-[#15803D]/20"
                      }`}
                    title={cc.classOpeningFeeTooltipTitle || "Quy tắc tính phí mở lớp và hoa hồng"}
                  >
                    <Info size={17} />
                  </div>
                }
              />
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-gray-400 dark:text-gray-400 uppercase tracking-widest leading-none">
                    {cc.classOpeningFee || "CLASS OPENING FEE"}
                  </span>
                  <InfoTooltip
                    content={feeTiersTooltipContent}
                    placement="top-left"
                    size={13}
                    ariaLabel={cc.classOpeningFeeTooltipTitle || "Quy tắc tính phí mở lớp và hoa hồng"}
                  />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {feeDetails.openingFee > 0 ? (
                    <span className="text-gray-950 dark:text-white font-black text-xl leading-none">
                      {formatCurrencyVND(feeDetails.openingFee)}
                    </span>
                  ) : (
                    <>
                      <span className="text-[#15803D] dark:text-[#86EFAC] font-black text-xl leading-none">
                        {formatCurrencyVND(0)}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E8F8F0] dark:bg-[#15803D]/20 text-[#15803D] dark:text-[#86EFAC] border border-[#15803D]/20 dark:border-[#15803D]/40">
                        {cc.free || "Miễn phí"}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Right Side: Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
            {/* Secondary actions on mobile: Delete & Cancel in a row */}
            <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              {isEditMode && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  disabled={isFormBusy}
                  className="flex-1 sm:flex-initial h-11 px-5 bg-[#e11d48] hover:bg-[#be123c] text-white font-bold text-xs rounded-full transition-all active:scale-95 shadow-sm hover:shadow-md flex items-center gap-1.5 justify-center disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Trash2 size={13} />
                  <span>{cc.deleteClass || "Delete Class"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => confirmLeave(() => navigate("/workspace/classes/all-classes"))}
                disabled={isFormBusy}
                className="flex-1 sm:flex-initial h-11 px-6 border border-[#990011] dark:border-[#FF6B6B] text-[#990011] dark:text-[#FF6B6B] hover:bg-red-50/50 dark:hover:bg-[#FF6B6B]/10 font-bold text-xs rounded-full transition-all active:scale-95 flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                {cc.cancel}
              </button>
            </div>

            {/* Primary Action Button: full-width on bottom for mobile */}
            <button
              type="submit"
              disabled={isFormBusy || (isEditMode && isClassArchivedOrFinished)}
              className="w-full sm:w-auto h-11 px-7 bg-[#990011] hover:bg-[#80000e] dark:bg-[#B20514] dark:hover:bg-[#990011] text-white font-bold text-xs rounded-full transition-all active:scale-95 shadow-sm hover:shadow-md flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isEditMode
                ? (cc.saveChanges || "Save Changes")
                : (feeDetails.openingFee > 0
                  ? (cc.confirmPay || "Confirm & Pay")
                  : (cc.createClass || "Create Class"))}
            </button>
          </div>
        </div>

      </form>

      <ConfirmationModal
        open={showDeleteModal}
        onClose={() => {
          if (!isDeleting) setShowDeleteModal(false)
        }}
        onConfirm={handleDeleteClass}
        isPending={isDeleting}
        title={cc.deleteClass || "Delete Class"}
        message={cc.confirmDeleteClassMsg || "Are you sure you want to delete this class? This action cannot be undone."}
        confirmText={cc.deleteConfirmButton || "Delete"}
        cancelText={cc.cancel || "Cancel"}
      />

      {desktopPaymentState && (
        <DesktopPaymentWaitingModal
          open
          checkoutUrl={desktopPaymentState.checkoutUrl}
          orderCode={desktopPaymentState.orderCode}
          onClose={() => setDesktopPaymentState(null)}
          onPaid={() => {
            setDesktopPaymentState(null)
            toast.success(cc.toastCreateSuccess || "Class created successfully!")
            navigate("/workspace/classes/all-classes")
          }}
          onManualVerify={() => {
            setDesktopPaymentState(null)
            navigate("/workspace/classes/all-classes")
          }}
        />
      )}

    </div>
  )
}

export default CreateClassPage

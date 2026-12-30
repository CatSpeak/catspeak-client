import { describe, expect, it } from "vitest"

import viCourses from "./vi/courses"
import enCourses from "./en/courses"
import jaCourses from "./ja/courses"
import zhCourses from "./zh/courses"

import viCommon from "./vi/common"
import enCommon from "./en/common"
import jaCommon from "./ja/common"
import zhCommon from "./zh/common"

import viRecordings from "./vi/recordings"
import enRecordings from "./en/recordings"
import jaRecordings from "./ja/recordings"
import zhRecordings from "./zh/recordings"

import viRooms from "./vi/components/rooms"
import enRooms from "./en/components/rooms"
import jaRooms from "./ja/components/rooms"
import zhRooms from "./zh/components/rooms"

import viCatSpeak from "./vi/pages/catSpeak"
import enCatSpeak from "./en/pages/catSpeak"
import jaCatSpeak from "./ja/pages/catSpeak"
import zhCatSpeak from "./zh/pages/catSpeak"

import viProfile from "./vi/pages/profile"
import enProfile from "./en/pages/profile"
import jaProfile from "./ja/pages/profile"
import zhProfile from "./zh/pages/profile"

import viBilling from "../../../features/billing/i18n/vi"
import enBilling from "../../../features/billing/i18n/en"
import jaBilling from "../../../features/billing/i18n/ja"
import zhBilling from "../../../features/billing/i18n/zh"

import viPoints from "../../../features/points-and-offers/i18n/vi"
import enPoints from "../../../features/points-and-offers/i18n/en"
import jaPoints from "../../../features/points-and-offers/i18n/ja"
import zhPoints from "../../../features/points-and-offers/i18n/zh"

import { vi as viVouchers } from "../../../features/vouchers/i18n/vi"
import { en as enVouchers } from "../../../features/vouchers/i18n/en"
import { ja as jaVouchers } from "../../../features/vouchers/i18n/ja"
import { zh as zhVouchers } from "../../../features/vouchers/i18n/zh"

import viChat from "../../../features/chat/i18n/vi"
import enChat from "../../../features/chat/i18n/en"
import jaChat from "../../../features/chat/i18n/ja"
import zhChat from "../../../features/chat/i18n/zh"

const flatten = (node, prefix = "", out = []) => {
  if (Array.isArray(node)) {
    out.push(prefix)
    return out
  }
  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      flatten(value, prefix ? `${prefix}.${key}` : key, out)
    }
    return out
  }
  out.push(prefix)
  return out
}

const keySet = (node) => new Set(flatten(node))
const getValue = (node, path) =>
  path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), node)

const VIETNAMESE_DIACRITICS = /[ạảãấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđ]/i

const modules = [
  ["courses", { vi: viCourses, en: enCourses, ja: jaCourses, zh: zhCourses }],
  ["common", { vi: viCommon, en: enCommon, ja: jaCommon, zh: zhCommon }],
  ["recordings", { vi: viRecordings, en: enRecordings, ja: jaRecordings, zh: zhRecordings }],
  ["components/rooms", { vi: viRooms, en: enRooms, ja: jaRooms, zh: zhRooms }],
  ["pages/catSpeak", { vi: viCatSpeak, en: enCatSpeak, ja: jaCatSpeak, zh: zhCatSpeak }],
  ["pages/profile", { vi: viProfile, en: enProfile, ja: jaProfile, zh: zhProfile }],
  ["billing", { vi: viBilling, en: enBilling, ja: jaBilling, zh: zhBilling }],
  ["points-and-offers", { vi: viPoints, en: enPoints, ja: jaPoints, zh: zhPoints }],
  ["vouchers", { vi: viVouchers, en: enVouchers, ja: jaVouchers, zh: zhVouchers }],
  ["chat", { vi: viChat, en: enChat, ja: jaChat, zh: zhChat }],
]

describe("i18n key parity across vi / en / ja / zh", () => {
  for (const [name, locales] of modules) {
    it(`${name} exposes the same keys in all four locales`, () => {
      const reference = keySet(locales.vi)
      for (const locale of ["en", "ja", "zh"]) {
        const current = keySet(locales[locale])
        const missing = [...reference].filter((key) => !current.has(key))
        const extra = [...current].filter((key) => !reference.has(key))
        expect(missing, `${locale} missing keys in ${name}`).toEqual([])
        expect(extra, `${locale} extra keys in ${name}`).toEqual([])
      }
    })
  }
})

describe("required CatSpeak keys", () => {
  const requiredCoursesKeys = [
    "finishedStatus",
    "enrollmentClosed",
    "instructorLabel",
    "grading.quizStatusPassed",
    "grading.quizStatusFailed",
    "grading.gradingTitle",
    "grading.pendingRelease",
    "createCourse.unsavedChangesPrompt",
    "createCourse.courseNameRequired",
    "createCourse.languageRequired",
    "createClass.unsavedChangesPrompt",
    "createClass.classNameRequired",
    "createClass.languageRequired",
    "createClass.levelRequired",
    "createClass.sessionsRequired",
    "createClass.capacityRequired",
    "createClass.admissionRequired",
    "createClass.startDateRequired",
    "createClass.daysRequired",
    "createAssignment.unsavedChangesPrompt",
    "createExam.unsavedChangesPrompt",
    "classroomGuard.classFinishedTitle",
    "classroomGuard.classFinishedDesc",
    "classroomGuard.classArchivedBanner",
    "classroomGuard.retry",
    "classroomGuard.loadError",
    "learnerDashboardHeader.title",
    "learnerDashboardHeader.subtitle",
    "learnerDashboardHeader.refresh",
    "learnerDashboardHeader.refreshDashboard",
    "learnerDashboardHeader.teacherWorkspace",
    "learnerDashboardHeader.switchToTeacherWorkspace",
    "lectureHall.postDetail.title",
    "lectureHall.postDetail.loadError",
    "lectureHall.postDetail.retry",
  ]

  it("courses + vouchers ship the required Session 3/4 keys in all locales", () => {
    for (const [locale, courses] of Object.entries({ vi: viCourses, en: enCourses, ja: jaCourses, zh: zhCourses })) {
      for (const key of requiredCoursesKeys) {
        expect(getValue(courses, key), `${locale} courses.${key}`).toBeTruthy()
      }
    }
    for (const [locale, vouchers] of Object.entries({ vi: viVouchers, en: enVouchers, ja: jaVouchers, zh: zhVouchers })) {
      expect(getValue(vouchers, "vouchers.form.unsavedChangesPrompt"), `${locale} vouchers.form.unsavedChangesPrompt`).toBeTruthy()
    }
  })

  it("billing result states and points badge labels exist in all locales", () => {
    for (const [locale, billing] of Object.entries({ vi: viBilling, en: enBilling, ja: jaBilling, zh: zhBilling })) {
      for (const key of ["failedTitle", "failedSubtitle", "refundedTitle", "refundedSubtitle", "cancelledTitle", "cancelledSubtitle", "pendingTitle", "pendingSubtitle"]) {
        expect(getValue(billing, `billing.result.${key}`), `${locale} billing.${key}`).toBeTruthy()
      }
    }
    for (const [locale, points] of Object.entries({ vi: viPoints, en: enPoints, ja: jaPoints, zh: zhPoints })) {
      for (const key of ["badgeUnused", "badgeUsed", "badgeExpired"]) {
        expect(getValue(points, `pointsAndOffers.vault.item.${key}`), `${locale} points.${key}`).toBeTruthy()
      }
      expect(getValue(points, "pointsAndOffers.cards.percentDiscountBadge")).toContain("{{percent}}")
      expect(getValue(points, "pointsAndOffers.cards.validDays")).toContain("{{days}}")
    }
  })

  it("rooms waiting/video-call keys needed by Session 6 exist", () => {
    const keys = [
      "waitingScreen.roomFull",
      "waitingScreen.joinNow",
      "waitingScreen.copyLink",
      "waitingScreen.editName",
      "waitingScreen.namePlaceholder",
      "videoCall.provider.connecting",
      "videoCall.provider.connectingLongWait",
      "videoCall.waitingQueue.waitingTitle",
      "videoCall.waitingQueue.requestSent",
      "videoCall.waitingQueue.roomApprovalRequired",
      "videoCall.waitingQueue.approvedToast",
    ]
    for (const [locale, rooms] of Object.entries({ vi: viRooms, en: enRooms, ja: jaRooms, zh: zhRooms })) {
      for (const key of keys) {
        expect(getValue(rooms, key), `${locale} rooms.${key}`).toBeTruthy()
      }
    }
  })

  it("ADR-0022 network, banner, and screenShareMode keys exist in all locales", () => {
    const keys = [
      "videoCall.network.buttonLabel",
      "videoCall.network.popoverTitle",
      "videoCall.network.rttLabel",
      "videoCall.network.uplinkLabel",
      "videoCall.network.downlinkLabel",
      "videoCall.network.tierBadge",
      "videoCall.network.tabPaused",
      "videoCall.network.statusExcellent",
      "videoCall.network.statusGood",
      "videoCall.network.statusPoor",
      "videoCall.network.statusLost",
      "videoCall.network.statusUnknown",
      "videoCall.network.participantDegraded",
      "videoCall.network.presenterWeak",
      "videoCall.banners.cpuNotice",
      "videoCall.banners.disableEffects",
      "videoCall.banners.cameraAutoPaused",
      "videoCall.banners.reEnableCamera",
      "videoCall.banners.uplinkNotice",
      "videoCall.banners.downlinkNotice",
      "videoCall.banners.vpnWarpHint",
      "videoCall.screenShareMode.slidesLabel",
      "videoCall.screenShareMode.videoLabel",
      "videoCall.screenShareMode.slidesTooltip",
      "videoCall.screenShareMode.videoTooltip",
      "videoCall.screenShareMode.settingTitle",
      "videoCall.screenShareMode.settingDesc",
    ]
    for (const [locale, rooms] of Object.entries({ vi: viRooms, en: enRooms, ja: jaRooms, zh: zhRooms })) {
      for (const key of keys) {
        expect(getValue(rooms, key), `${locale} rooms.${key}`).toBeTruthy()
      }
    }
  })

  it("review error codes exist in all locales", () => {
    for (const [locale, profile] of Object.entries({ vi: viProfile, en: enProfile, ja: jaProfile, zh: zhProfile })) {
      for (const code of ["REVIEW_ALREADY_EXISTS", "REVIEW_NOT_ELIGIBLE", "INVALID_REVIEW_SCORE", "REVIEW_COMMENT_TOO_LONG"]) {
        expect(getValue(profile, `review.errorCodes.${code}`), `${locale} profile.review.${code}`).toBeTruthy()
      }
      expect(getValue(profile, "review.submitting"), `${locale} review.submitting`).toBeTruthy()
    }
    expect(getValue(jaProfile, "review.popup.shareText")).toBeTruthy()
    expect(getValue(jaProfile, "review.popup.copySuccess")).toBeTruthy()
    expect(getValue(jaProfile, "review.popup.copyError")).toBeTruthy()
    expect(getValue(jaProfile, "review.popup.defaultCourseName")).toBeTruthy()
    expect(getValue(jaProfile, "review.popup.defaultStudentName")).toBeTruthy()
  })

  it("newly localized keys carry no Vietnamese text in en / ja / zh", () => {
    const keys = ["finishedStatus", "enrollmentClosed", "instructorLabel", "grading.gradingTitle", "grading.pendingRelease", "classroomGuard.classArchivedBanner"]
    for (const [locale, courses] of Object.entries({ en: enCourses, ja: jaCourses, zh: zhCourses })) {
      for (const key of keys) {
        expect(VIETNAMESE_DIACRITICS.test(getValue(courses, key) || ""), `${locale} ${key}`).toBe(false)
      }
    }
  })
})

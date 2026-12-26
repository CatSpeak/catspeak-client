import { describe, expect, it } from "vitest"

import viCourses from "../../../shared/i18n/locales/vi/courses"
import enCourses from "../../../shared/i18n/locales/en/courses"
import jaCourses from "../../../shared/i18n/locales/ja/courses"
import zhCourses from "../../../shared/i18n/locales/zh/courses"

const locales = {
  vi: viCourses,
  en: enCourses,
  ja: jaCourses,
  zh: zhCourses,
}

const getValue = (node, path) =>
  path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), node)

const newCourseDetailKeys = [
  "studentCourseDetail.tabOpenClasses",
  "studentCourseDetail.noOpenClasses",
  "studentCourseDetail.noOpenClassesDesc",
  "studentCourseDetail.classesCount",
  "publicClass.alreadyEnrolledInCourse",
  "publicClass.retry",
  "publicClass.backToCatalog",
  "publicClass.loadErrorTitle",
  "publicClass.loadErrorDesc",
]

const classesCountLabels = {
  vi: "Lớp đã dạy",
  en: "Classes taught",
  zh: "已授课程班",
  ja: "担当クラス",
}

const newCreateClassKeys = [
  "createClass.cannotChangeScheduleDirectly",
  "createClass.scheduleLockedNote",
  "createClass.enrollmentDateLockedNote",
  "createClass.languageLocked",
  "createClass.totalSessionsLocked",
  "createClass.cannotChangeStartDate",
  "createClass.cannotChangeEnrollmentDate",
  "createClass.cannotChangeCourse",
  "createClass.courseInheritanceViolation",
  "createClass.capacityBelowEnrolled",
  "createClass.slotHoldViolation",
  "createClass.slotTierViolation",
  "createClass.capacityTierHint",
  "createClass.capacityTierMinOnlyHint",
  "createClass.classArchived",
  "createClass.archivedClassBanner",
  "createClass.invalidTuitionFee",
  "createClass.invalidTimezone",
  "createClass.courseNotFound",
  "createClass.classNotFound",
  "createClass.forbiddenAction",
  "createClass.rateLimitExceeded",
]

describe("TASK-187: courses locale parity", () => {
  it("ships every new key in all four locales", () => {
    for (const [locale, courses] of Object.entries(locales)) {
      for (const key of newCourseDetailKeys) {
        expect(getValue(courses, key), `${locale} ${key}`).toBeTruthy()
      }
    }
  })

  it("ships every createClass lock/error key in all four locales", () => {
    for (const [locale, courses] of Object.entries(locales)) {
      for (const key of newCreateClassKeys) {
        expect(getValue(courses, key), `${locale} ${key}`).toBeTruthy()
      }
    }
  })

  it("uses the backend-aligned 'classes taught' label in each locale", () => {
    for (const [locale, label] of Object.entries(classesCountLabels)) {
      expect(getValue(locales[locale], "studentCourseDetail.classesCount")).toBe(
        label,
      )
    }
  })
})

import { describe, expect, it } from "vitest"
import viProfile from "@/shared/i18n/locales/vi/pages/profile"
import enProfile from "@/shared/i18n/locales/en/pages/profile"
import jaProfile from "@/shared/i18n/locales/ja/pages/profile"
import zhProfile from "@/shared/i18n/locales/zh/pages/profile"
import viCommon from "@/shared/i18n/locales/vi/common"
import enCommon from "@/shared/i18n/locales/en/common"
import jaCommon from "@/shared/i18n/locales/ja/common"
import zhCommon from "@/shared/i18n/locales/zh/common"
import viBankAccounts from "@/features/bank-accounts/i18n/vi"
import enBankAccounts from "@/features/bank-accounts/i18n/en"
import jaBankAccounts from "@/features/bank-accounts/i18n/ja"
import zhBankAccounts from "@/features/bank-accounts/i18n/zh"
import viHeader from "@/shared/i18n/locales/vi/components/header"
import jaRooms from "@/shared/i18n/locales/ja/components/rooms"
import { getTimezoneOptions } from "@/shared/constants/timezones"

const LOCALES = ["vi", "en", "ja", "zh"]
const VI_DIACRITICS =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i

const profileDicts = {
  vi: viProfile,
  en: enProfile,
  ja: jaProfile,
  zh: zhProfile,
}

const commonDicts = {
  vi: viCommon,
  en: enCommon,
  ja: jaCommon,
  zh: zhCommon,
}

const bankAccountDicts = {
  vi: viBankAccounts,
  en: enBankAccounts,
  ja: jaBankAccounts,
  zh: zhBankAccounts,
}

const flattenKeys = (value, prefix = "") => {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      flattenKeys(item, `${prefix}[${index}]`),
    )
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      flattenKeys(child, prefix ? `${prefix}.${key}` : key),
    )
  }
  return [prefix]
}

const expectExactKeyParity = (label, dicts) => {
  const referenceKeys = flattenKeys(dicts.vi).sort()
  expect(referenceKeys.length, `${label} should have leaf keys`).toBeGreaterThan(
    0,
  )
  for (const lang of LOCALES) {
    expect(dicts[lang], `${lang}.${label}`).toBeDefined()
  }
  for (const lang of ["en", "ja", "zh"]) {
    expect(
      flattenKeys(dicts[lang]).sort(),
      `${lang}.${label} leaf keys`,
    ).toEqual(referenceKeys)
  }
}

const PERSONAL_INFO_KEYS = [
  "avatarTitle",
  "changeAvatar",
  "avatarHint",
  "avatarSizeLimit",
  "accountCredentialsTitle",
  "fullName",
  "enterFullName",
  "teacherManagedNotice",
  "emailVerified",
  "emailUnverified",
  "phoneLinked",
  "phoneNotAdded",
  "bankVerified",
  "bankPending",
  "bankNotUpdated",
  "usernameSectionTitle",
  "usernameCooldownRemaining",
  "usernameAvailable",
  "forgotPasswordHint",
  "resetPasswordLink",
]

const INSTRUCTOR_KEYS = [
  "notSet",
  "teachingMottoEmpty",
  "teachingMethodsEmpty",
  "educationCount",
  "experienceCount",
  "certsCount",
  "saveChanges",
  "cancel",
  "saving",
  "deleteItem",
  "addItem",
  "currentlyWorkingHere",
  "certifyPrefix",
  "platformPolicy",
  "idCardVerified",
  "idCardPending",
  "idCardNotUpdated",
  "completionTitle",
  "completionPercent",
  "completionIntroduction",
  "completionBankAccount",
  "completionIdCard",
  "completionIntroVideo",
  "completionCompetencies",
  "videoUploadedTitle",
  "videoDropzoneGuidance",
  "addLanguageAllAdded",
  "changePhoneEmailOtpHint",
  "fullNameKycNote",
  "approvedDateOfBirthInvalid",
  "approvedDateOfBirthAge",
  "competencyHeadlinePlaceholder",
  "competencyCertScoreDetailsPlaceholder",
  "competencyEduGradePlaceholder",
  "competencyExpYearsPlaceholder",
  "competencyExpLocationPlaceholder",
  "competencyExpDescriptionPlaceholder",
  "competencyMethodsDescriptionPlaceholder",
  "idCardUploadCta",
  "idCardZoomAria",
  "credentialPreviewAria",
  "uploadPhoto",
  "replacePhoto",
]

const COMMON_KEYS = [
  "close",
  "clearSearch",
  "showPassword",
  "hidePassword",
]

const BANK_MODAL_KEYS = ["stepEnterDetails", "stepConfirm", "stepVerifyOtp"]

const ticketKeyGroups = [
  {
    label: "profile.personalInfo",
    resolve: (lang) => profileDicts[lang].personalInfo,
    keys: PERSONAL_INFO_KEYS,
  },
  {
    label: "profile.instructor",
    resolve: (lang) => profileDicts[lang].instructor,
    keys: INSTRUCTOR_KEYS,
  },
  {
    label: "common.common",
    resolve: (lang) => commonDicts[lang].common,
    keys: COMMON_KEYS,
  },
  {
    label: "bankAccounts.bankAccounts.modal",
    resolve: (lang) => bankAccountDicts[lang].bankAccounts.modal,
    keys: BANK_MODAL_KEYS,
  },
]

const assertCanonicalTeacher = (label, value) => {
  expect(typeof value, label).toBe("string")
  expect(value, label).toMatch(/giáo viên/i)
  expect(value, label).not.toMatch(/giảng viên/i)
}

describe("Settings i18n parity", () => {
  it("pages/profile has exact 4-locale leaf key parity", () => {
    expectExactKeyParity("pages/profile", profileDicts)
  })

  it("common has exact 4-locale leaf key parity", () => {
    expectExactKeyParity("common", commonDicts)
  })

  it("bank-accounts i18n has exact 4-locale leaf key parity", () => {
    expectExactKeyParity("bank-accounts", bankAccountDicts)
  })

  it.each(ticketKeyGroups.map((group) => [group.label, group]))(
    "Ticket 02 keys exist and are non-empty in %s for vi, en, ja, zh",
    (_label, group) => {
      for (const lang of LOCALES) {
        const section = group.resolve(lang)
        expect(section, `${lang}.${group.label}`).toBeDefined()
        for (const key of group.keys) {
          const value = section?.[key]
          expect(typeof value, `${lang}.${group.label}.${key}`).toBe("string")
          expect(
            value.trim().length,
            `${lang}.${group.label}.${key} must be non-empty`,
          ).toBeGreaterThan(0)
        }
      }
    },
  )

  it("en, ja and zh Ticket 02 values contain no Vietnamese diacritics", () => {
    for (const lang of ["en", "ja", "zh"]) {
      for (const group of ticketKeyGroups) {
        const section = group.resolve(lang)
        expect(section, `${lang}.${group.label}`).toBeDefined()
        for (const key of group.keys) {
          const value = section?.[key]
          expect(typeof value, `${lang}.${group.label}.${key}`).toBe("string")
          expect(
            VI_DIACRITICS.test(value),
            `${lang}.${group.label}.${key} has Vietnamese diacritics: ${value}`,
          ).toBe(false)
        }
      }
    }
  })

  it("ja timezone options have no Vietnamese diacritics and label Ho Chi Minh with UTC+7", () => {
    const options = getTimezoneOptions("ja")
    expect(options.length).toBeGreaterThan(0)
    const hoChiMinh = options.find(
      (option) => option.value === "Asia/Ho_Chi_Minh",
    )
    expect(hoChiMinh).toBeDefined()
    expect(hoChiMinh.label).toContain("UTC+7")
    expect(hoChiMinh.label).not.toMatch(VI_DIACRITICS)
    for (const option of options) {
      expect(
        VI_DIACRITICS.test(option.label),
        `ja timezone ${option.value} has Vietnamese diacritics: ${option.label}`,
      ).toBe(false)
    }
  })
})

describe("Settings i18n copy regressions", () => {
  it("ja rooms copy uses 参加者 and not 参加者会", () => {
    const json = JSON.stringify(jaRooms)
    expect(json).toContain("参加者")
    expect(json).not.toContain("参加者会")
  })

  it("en profile instructor labels use the corrected English copy", () => {
    expect(enProfile.instructor.idCard).toBe("ID Card")
    expect(enProfile.instructor.introduceYourself).not.toBe(
      "Introduce yourself here",
    )
    expect(enProfile.instructor.uploadVideo).not.toContain(
      "video introduce yourself",
    )
  })

  it("ja profile instructor labels use the corrected Japanese copy", () => {
    expect(jaProfile.instructor.introduceYourself).toBe("自己紹介")
    expect(jaProfile.instructor.uploadVideo).toBe("自己紹介動画")
  })

  it("vi profile copy uses canonical Giáo viên and never giảng viên", () => {
    assertCanonicalTeacher("sidebar.instructor", viProfile.sidebar.instructor)
    assertCanonicalTeacher("sidebar.lecturer", viProfile.sidebar.lecturer)
    assertCanonicalTeacher("instructor.title", viProfile.instructor.title)
    assertCanonicalTeacher(
      "instructor.notAppliedDescription",
      viProfile.instructor.notAppliedDescription,
    )
    assertCanonicalTeacher(
      "instructor.statusApprovedDesc",
      viProfile.instructor.statusApprovedDesc,
    )
    assertCanonicalTeacher(
      "instructor.switchToTeacherDesc",
      viProfile.instructor.switchToTeacherDesc,
    )
    assertCanonicalTeacher(
      "personalInfo.teacherManagedNotice",
      viProfile.personalInfo.teacherManagedNotice,
    )
    for (const [label, section] of [
      ["completedClass", viProfile.completedClass],
      ["teacherProfile", viProfile.teacherProfile],
      ["friends", viProfile.friends],
    ]) {
      expect(section, label).toBeTruthy()
      const json = JSON.stringify(section)
      expect(json, label).toMatch(/giáo viên/i)
      expect(json, label).not.toMatch(/giảng viên/i)
    }
  })

  it("vi common copy uses canonical Giáo viên and never giảng viên", () => {
    assertCanonicalTeacher(
      "nav.becomeInstructor",
      viCommon.nav.becomeInstructor,
    )
    assertCanonicalTeacher(
      "uploadWidget.instructorTaskTitle",
      viCommon.uploadWidget.instructorTaskTitle,
    )
    assertCanonicalTeacher(
      "notifications.instructor_profile_approved.title",
      viCommon.notifications.instructor_profile_approved.title,
    )
    assertCanonicalTeacher(
      "notifications.instructor_profile_rejected.title",
      viCommon.notifications.instructor_profile_rejected.title,
    )
    assertCanonicalTeacher(
      "notifications.instructor_profile_rejected.defaultReason",
      viCommon.notifications.instructor_profile_rejected.defaultReason,
    )
    assertCanonicalTeacher(
      "notifications.instructor_profile_request_edit.defaultNote",
      viCommon.notifications.instructor_profile_request_edit.defaultNote,
    )
    const inviteDropdownJson = JSON.stringify(viCommon.inviteDropdown)
    expect(inviteDropdownJson, "inviteDropdown").toMatch(/giáo viên/i)
    expect(inviteDropdownJson, "inviteDropdown").not.toMatch(/giảng viên/i)
  })

  it("vi header copy uses canonical Giáo viên and never giảng viên", () => {
    assertCanonicalTeacher("teacherRole", viHeader.teacherRole)
    assertCanonicalTeacher("noPermissionTeacher", viHeader.noPermissionTeacher)
  })

  it("vi bank-accounts copy uses canonical Giáo viên and never giảng viên", () => {
    const json = JSON.stringify(viBankAccounts.bankAccounts)
    expect(json).toMatch(/giáo viên/i)
    expect(json).not.toMatch(/giảng viên/i)
  })
})

describe("Ticket 05 settings i18n keys", () => {
  const ticket05NavKeys = [
    "emailNotifyUpdateFailed",
    "unsubMissingEmail",
    "unsubSuccess",
    "unsubError",
  ]

  const ticket05InstructorKeys = [
    "dismiss",
    "updateSuccess",
    "updateError",
    "submitError",
    "delete",
    "deleteVideoTitle",
    "deleteVideoConfirm",
    "deleteCredentialTitle",
    "deleteCredentialConfirm",
    "removeLanguageAria",
    "removeCredentialAria",
    "previewCredentialAria",
    "uploadIdFrontAria",
    "uploadIdBackAria",
  ]

  it.each(LOCALES)(
    "common.js nav Ticket 05 keys are present and non-empty in %s",
    (lang) => {
      const nav = commonDicts[lang]?.nav
      expect(nav, `${lang}.common.nav`).toBeTruthy()
      for (const key of ticket05NavKeys) {
        expect(typeof nav[key], `${lang}.common.nav.${key}`).toBe("string")
        expect(nav[key].trim(), `${lang}.common.nav.${key}`).not.toBe("")
      }
    },
  )

  it.each(LOCALES)(
    "pages/profile.js instructor Ticket 05 keys are present and non-empty in %s",
    (lang) => {
      const instructor = profileDicts[lang]?.instructor
      expect(instructor, `${lang}.profile.instructor`).toBeTruthy()
      for (const key of ticket05InstructorKeys) {
        expect(typeof instructor[key], `${lang}.profile.instructor.${key}`).toBe(
          "string",
        )
        expect(
          instructor[key].trim(),
          `${lang}.profile.instructor.${key}`,
        ).not.toBe("")
      }
    },
  )

  it.each(LOCALES)(
    "profile.instructor competency empty states include the add button labels in %s",
    (lang) => {
      const instructor = profileDicts[lang]?.instructor
      expect(instructor, `${lang}.profile.instructor`).toBeTruthy()
      const pairs = [
        ["competencyCertsEmpty", "addCertificate"],
        ["competencyEducationEmpty", "addEducation"],
        ["competencyExperienceEmpty", "addExperience"],
      ]
      for (const [emptyKey, addKey] of pairs) {
        const empty = instructor[emptyKey]
        const addLabel = instructor[addKey]
        expect(typeof empty, `${lang}.profile.instructor.${emptyKey}`).toBe(
          "string",
        )
        expect(typeof addLabel, `${lang}.profile.instructor.${addKey}`).toBe(
          "string",
        )
        expect(
          empty.trim().length,
          `${lang}.profile.instructor.${emptyKey} must be non-empty`,
        ).toBeGreaterThan(0)
        expect(
          addLabel.trim().length,
          `${lang}.profile.instructor.${addKey} must be non-empty`,
        ).toBeGreaterThan(0)
        expect(empty, `${lang}.profile.instructor.${emptyKey}`).toContain(
          addLabel,
        )
      }
    },
  )

  it.each(LOCALES)(
    "profile.instructor.videoNote states 50MB and never 500MB in %s",
    (lang) => {
      const note = profileDicts[lang]?.instructor?.videoNote
      expect(typeof note, `${lang}.profile.instructor.videoNote`).toBe("string")
      expect(note).toContain("50MB")
      expect(note).not.toContain("500MB")
    },
  )
})

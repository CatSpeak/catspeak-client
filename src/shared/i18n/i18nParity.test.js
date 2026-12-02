import { describe, expect, it } from "vitest"
import { landingTranslations } from "@/features/landing/i18n"
import { aiTutorTranslations } from "@/features/ai-tutor/i18n"
import { materialsTranslations } from "@/features/materials/i18n"
import enAuth from "@/shared/i18n/locales/en/pages/auth"
import enCatSpeak from "@/shared/i18n/locales/en/pages/catSpeak"
import enCommon from "@/shared/i18n/locales/en/common"
import enFooter from "@/shared/i18n/locales/en/components/footer"
import enPlanUsage from "@/shared/i18n/locales/en/pages/planUsage"
import enPolicy from "@/shared/i18n/locales/en/pages/policy"
import jaAuth from "@/shared/i18n/locales/ja/pages/auth"
import jaCatSpeak from "@/shared/i18n/locales/ja/pages/catSpeak"
import jaCommon from "@/shared/i18n/locales/ja/common"
import jaFooter from "@/shared/i18n/locales/ja/components/footer"
import jaPlanUsage from "@/shared/i18n/locales/ja/pages/planUsage"
import jaPolicy from "@/shared/i18n/locales/ja/pages/policy"
import viAuth from "@/shared/i18n/locales/vi/pages/auth"
import viCatSpeak from "@/shared/i18n/locales/vi/pages/catSpeak"
import viCommon from "@/shared/i18n/locales/vi/common"
import viFooter from "@/shared/i18n/locales/vi/components/footer"
import viPlanUsage from "@/shared/i18n/locales/vi/pages/planUsage"
import viPolicy from "@/shared/i18n/locales/vi/pages/policy"
import zhAuth from "@/shared/i18n/locales/zh/pages/auth"
import zhCatSpeak from "@/shared/i18n/locales/zh/pages/catSpeak"
import zhCommon from "@/shared/i18n/locales/zh/common"
import zhFooter from "@/shared/i18n/locales/zh/components/footer"
import zhPlanUsage from "@/shared/i18n/locales/zh/pages/planUsage"
import zhPolicy from "@/shared/i18n/locales/zh/pages/policy"
import viRooms from "@/shared/i18n/locales/vi/components/rooms"
import enRooms from "@/shared/i18n/locales/en/components/rooms"
import zhRooms from "@/shared/i18n/locales/zh/components/rooms"
import jaRooms from "@/shared/i18n/locales/ja/components/rooms"
import viWorkshops from "@/shared/i18n/locales/vi/components/workshops"
import enWorkshops from "@/shared/i18n/locales/en/components/workshops"
import zhWorkshops from "@/shared/i18n/locales/zh/components/workshops"
import jaWorkshops from "@/shared/i18n/locales/ja/components/workshops"
import viCalendar from "@/shared/i18n/locales/vi/pages/calendar"
import enCalendar from "@/shared/i18n/locales/en/pages/calendar"
import zhCalendar from "@/shared/i18n/locales/zh/pages/calendar"
import jaCalendar from "@/shared/i18n/locales/ja/pages/calendar"
import viRecordings from "@/shared/i18n/locales/vi/recordings"
import enRecordings from "@/shared/i18n/locales/en/recordings"
import zhRecordings from "@/shared/i18n/locales/zh/recordings"
import jaRecordings from "@/shared/i18n/locales/ja/recordings"
import viProfile from "@/shared/i18n/locales/vi/pages/profile"
import enProfile from "@/shared/i18n/locales/en/pages/profile"
import zhProfile from "@/shared/i18n/locales/zh/pages/profile"
import jaProfile from "@/shared/i18n/locales/ja/pages/profile"
import viCourses from "@/shared/i18n/locales/vi/courses"
import enCourses from "@/shared/i18n/locales/en/courses"
import zhCourses from "@/shared/i18n/locales/zh/courses"
import jaCourses from "@/shared/i18n/locales/ja/courses"
import { billingTranslations } from "@/features/billing/i18n"
import { profileTranslations } from "@/features/profile/i18n"

const dicts = {
  rooms: { vi: viRooms, en: enRooms, zh: zhRooms, ja: jaRooms },
  recordings: {
    vi: viRecordings,
    en: enRecordings,
    zh: zhRecordings,
    ja: jaRecordings,
  },
  footer: { vi: viFooter, en: enFooter, zh: zhFooter, ja: jaFooter },
  auth: { vi: viAuth, en: enAuth, zh: zhAuth, ja: jaAuth },
  policy: { vi: viPolicy, en: enPolicy, zh: zhPolicy, ja: jaPolicy },
  planUsage: {
    vi: viPlanUsage,
    en: enPlanUsage,
    zh: zhPlanUsage,
    ja: jaPlanUsage,
  },
  common: { vi: viCommon, en: enCommon, zh: zhCommon, ja: jaCommon },
  catSpeak: {
    vi: viCatSpeak,
    en: enCatSpeak,
    zh: zhCatSpeak,
    ja: jaCatSpeak,
  },
  materials: materialsTranslations,
  workshops: {
    vi: viWorkshops,
    en: enWorkshops,
    zh: zhWorkshops,
    ja: jaWorkshops,
  },
  calendar: {
    vi: viCalendar,
    en: enCalendar,
    zh: zhCalendar,
    ja: jaCalendar,
  },
  landing: {
    vi: landingTranslations.vi.landing,
    en: landingTranslations.en.landing,
    zh: landingTranslations.zh.landing,
    ja: landingTranslations.ja.landing,
  },
  aiTutor: aiTutorTranslations,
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

const missingKeys = (reference, other) => {
  const otherKeys = new Set(flattenKeys(other))
  return flattenKeys(reference).filter((key) => !otherKeys.has(key))
}

const assertParity = (label, path) => {
  const reference = path ? dicts[label].vi[path] : dicts[label].vi
  expect(reference, `vi.${label}.${path}`).toBeDefined()
  for (const lang of ["en", "zh", "ja"]) {
    const other = path ? dicts[label][lang][path] : dicts[label][lang]
    expect(other, `${lang}.${label}.${path}`).toBeDefined()
    expect(missingKeys(reference, other), `${lang}.${label}.${path}`).toEqual(
      [],
    )
  }
}

describe("ISS-11/35/48/69/75: i18n keys exist in vi, en, zh and ja", () => {
  it("rooms dictionary is complete in every language", () => {
    assertParity("rooms")
  })

  it("recordings dictionary is complete in every language", () => {
    assertParity("recordings")
  })

  it("footer dictionary is complete in every language", () => {
    assertParity("footer")
  })

  it("ai-tutor dictionary is complete in every language", () => {
    assertParity("aiTutor")
  })

  it.each([
    "trust",
    "achievements",
    "learningBarriers",
    "solution",
    "coreFeatures",
    "howItWorks",
    "targetAudience",
    "methodComparison",
    "contactSection",
    "contactForm",
    "partnerNetwork",
    "hero",
  ])("landing.%s is complete", (section) => {
    assertParity("landing", section)
  })

  it.each([
    "verifyEmailTitle",
    "verifyEmailOtpSubtitle",
    "emailVerifiedTitle",
    "emailVerifiedSubtitle",
    "backToHome",
    "verifying",
    "validationEmailRequired",
    "validationOtpLength",
    "verifyOtpFailed",
    "otpResentSuccess",
    "sendOtpFailed",
    "otpLabel",
    "otpPlaceholder",
    "emailLabel",
    "verifyOtpButton",
    "resendOtp",
  ])("auth.%s is translated", (key) => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(dicts.auth[lang][key], `${lang}.auth.${key}`).toBeTruthy()
    }
  })

  it("policy.backToTop is translated", () => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(dicts.policy[lang].backToTop, `${lang}.policy.backToTop`).toBeTruthy()
    }
  })

  it("planUsage tab and error labels are translated", () => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(dicts.planUsage[lang].tabUsage, `${lang}.tabUsage`).toBeTruthy()
      expect(dicts.planUsage[lang].errorTitle, `${lang}.errorTitle`).toBeTruthy()
    }
  })

  it("common.organization and comingSoon CTA keys are translated", () => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      const common = dicts.common[lang]
      expect(common.organization.badge, `${lang}.organization.badge`).toBeTruthy()
      expect(common.organization.title, `${lang}.organization.title`).toBeTruthy()
      expect(
        common.organization.description,
        `${lang}.organization.description`,
      ).toBeTruthy()
      expect(
        common.comingSoon.faqCta,
        `${lang}.comingSoon.faqCta`,
      ).toBeTruthy()
      expect(
        common.comingSoon.goToDashboard,
        `${lang}.comingSoon.goToDashboard`,
      ).toBeTruthy()
    }
  })

  it("billing unlock badge is translated in vi, en, zh and ja", () => {
    const expected = {
      vi: "Mở khóa {{featureName}}",
      en: "Unlocks {{featureName}}",
      zh: "解锁 {{featureName}}",
      ja: "{{featureName}}をアンロック",
    }
    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(
        billingTranslations[lang].billing.pricing.unlocksFeature,
        `${lang}.billing.pricing.unlocksFeature`,
      ).toBe(expected[lang])
    }
  })

  it("reels detail save/saved labels are translated", () => {
    const expected = {
      vi: ["Lưu", "Đã lưu"],
      en: ["Save", "Saved"],
      zh: ["保存", "已保存"],
      ja: ["保存", "保存済み"],
    }
    for (const lang of ["vi", "en", "zh", "ja"]) {
      const detail = dicts.catSpeak[lang].reels.detail
      expect([detail.save, detail.saved], `${lang}.reels.detail`).toEqual(
        expected[lang],
      )
    }
  })

  it("materials upload labels are translated", () => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(
        dicts.materials[lang].materials.upload,
        `${lang}.materials.upload`,
      ).toBeTruthy()
      expect(
        dicts.materials[lang].materials.publicShareOnUpload,
        `${lang}.materials.publicShareOnUpload`,
      ).toBeTruthy()
    }
  })

  it("workshops.communityMeeting is complete in every language", () => {
    assertParity("workshops", "communityMeeting")
  })

  it.each([
    "postedBy",
    "createEventRestrictedTitle",
    "createEventRestrictedDesc",
    "becomeInstructorCta",
    "close",
    "loadEventsError",
    "retry",
  ])("calendar.%s is translated", (key) => {
    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(dicts.calendar[lang][key], `${lang}.calendar.${key}`).toBeTruthy()
    }
  })
})

describe("Teacher profile & personal bio i18n parity", () => {
  const profileDicts = {
    vi: viProfile,
    en: enProfile,
    zh: zhProfile,
    ja: jaProfile,
  }
  const courseDicts = {
    vi: viCourses,
    en: enCourses,
    zh: zhCourses,
    ja: jaCourses,
  }

  const getPath = (value, path) =>
    path.split(".").reduce((current, key) => current?.[key], value)

  it.each([
    "teacherProfile.addFriend",
    "teacherProfile.roleFilter",
    "teacherProfile.decline",
    "teacherProfile.weekdays.mon",
    "teacherProfile.weekdays.sun",
    "personalInfo.saving",
    "personalInfo.cropAvatarTitle",
    "personalInfo.cropCoverTitle",
    "teacherProfile.chooseClass",
    "teacherProfile.completedNotPublic",
    "home.postsError",
    "home.retry",
    "home.loadingMore",
  ])("profile.%s exists in all four locales", (path) => {
    for (const [lang, dict] of Object.entries(profileDicts)) {
      const value = getPath(dict, path)
      expect(typeof value, `${lang}.${path}`).toBe("string")
      expect(value.length, `${lang}.${path}`).toBeGreaterThan(0)
    }
  })

  it.each([
    "starsCount",
    "allStars",
    "sortNewest",
    "sortHighest",
    "sortLowest",
    "searchReviewsPlaceholder",
    "classLabel",
    "loadingMoreReviews",
    "reviewLikeError",
    "studentCourseDetail.yearsExperience",
    "student.teacherReviewSingular",
    "student.teacherStudentSingular",
    "student.teacherOpenClassSingular",
    "student.studentsUnit",
    "student.studentUnitSingular",
    "student.classesOpen",
    "student.classOpenSingular",
    "student.classesUnit",
    "student.classUnitSingular",
  ])("courses.%s exists in all four locales", (path) => {
    for (const [lang, dict] of Object.entries(courseDicts)) {
      const value = getPath(dict, path)
      expect(typeof value, `${lang}.${path}`).toBe("string")
      expect(value.length, `${lang}.${path}`).toBeGreaterThan(0)
    }
  })

  const featureProfileDicts = {
    vi: profileTranslations.vi.profile,
    en: profileTranslations.en.profile,
    zh: profileTranslations.zh.profile,
    ja: profileTranslations.ja.profile,
  }

  it.each([
    "social.message",
    "friends.countsError",
    "friends.retry",
    "bio.collapse",
    "bio.expand",
    "instructor.addIntroPrompt",
  ])("features profile.%s exists in all four locales", (path) => {
    for (const [lang, dict] of Object.entries(featureProfileDicts)) {
      const value = getPath(dict, path)
      expect(typeof value, `${lang}.profile.${path}`).toBe("string")
      expect(value.length, `${lang}.profile.${path}`).toBeGreaterThan(0)
    }
  })

  it("keeps the {{count}} placeholder in every starsCount translation", () => {
    for (const [lang, dict] of Object.entries(courseDicts)) {
      expect(dict.starsCount, `${lang}.courses.starsCount`).toContain(
        "{{count}}",
      )
    }
  })
})

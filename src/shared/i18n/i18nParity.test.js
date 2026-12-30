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
import viTrustScore from "@/shared/i18n/locales/vi/trustScore"
import enTrustScore from "@/shared/i18n/locales/en/trustScore"
import zhTrustScore from "@/shared/i18n/locales/zh/trustScore"
import jaTrustScore from "@/shared/i18n/locales/ja/trustScore"
import viCourses from "@/shared/i18n/locales/vi/courses"
import enCourses from "@/shared/i18n/locales/en/courses"
import zhCourses from "@/shared/i18n/locales/zh/courses"
import jaCourses from "@/shared/i18n/locales/ja/courses"
import viPointsAndOffers from "@/features/points-and-offers/i18n/vi"
import enPointsAndOffers from "@/features/points-and-offers/i18n/en"
import zhPointsAndOffers from "@/features/points-and-offers/i18n/zh"
import jaPointsAndOffers from "@/features/points-and-offers/i18n/ja"
import { billingTranslations } from "@/features/billing/i18n"
import { profileTranslations } from "@/features/profile/i18n"
import { lobbyCopy } from "@/features/video-call/lobby/copy"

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
  trustScore: {
    vi: viTrustScore,
    en: enTrustScore,
    zh: zhTrustScore,
    ja: jaTrustScore,
  },
  courses: {
    vi: viCourses,
    en: enCourses,
    zh: zhCourses,
    ja: jaCourses,
  },
  pointsAndOffers: {
    vi: viPointsAndOffers.pointsAndOffers,
    en: enPointsAndOffers.pointsAndOffers,
    zh: zhPointsAndOffers.pointsAndOffers,
    ja: jaPointsAndOffers.pointsAndOffers,
  },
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

  it("courses dictionary is complete in every language", () => {
    assertParity("courses")
  })

  it("trustScore dictionary is complete in every language", () => {
    assertParity("trustScore")
  })

  it("trustScore keeps matching placeholders and zero UTF-8 replacement chars", () => {
    const placeholders = (text) => (text.match(/\{\{[^}]+\}\}/g) || []).sort()
    const getByPath = (value, path) =>
      path.split(".").reduce((current, key) => current?.[key], value)
    const reference = dicts.trustScore.vi
    for (const path of flattenKeys(reference)) {
      const viValue = getByPath(reference, path)
      expect(typeof viValue, `vi.${path}`).toBe("string")
      for (const lang of ["vi", "en", "zh", "ja"]) {
        const value = getByPath(dicts.trustScore[lang], path)
        expect(typeof value, `${lang}.${path}`).toBe("string")
        expect(placeholders(value), `${lang}.${path}`).toEqual(
          placeholders(viValue),
        )
        expect(JSON.stringify(value), `${lang}.${path}`).not.toContain(
          "\uFFFD",
        )
      }
    }
  })

  it("pointsAndOffers dictionary is complete in every language", () => {
    assertParity("pointsAndOffers")
  })

  it("common dictionary is complete in every language", () => {
    assertParity("common")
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

  it("calendar.discovery has full key parity across vi, en, zh and ja", () => {
    const discoveryLocales = {
      vi: viCalendar.discovery,
      en: enCalendar.discovery,
      zh: zhCalendar.discovery,
      ja: jaCalendar.discovery,
    }
    const collectLeafKeys = (value, prefix = "") => {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        return Object.entries(value).flatMap(([key, child]) => {
          const path = prefix ? `${prefix}.${key}` : key
          return collectLeafKeys(child, path)
        })
      }
      return [prefix]
    }
    const baseKeys = collectLeafKeys(discoveryLocales.en).sort()
    expect(baseKeys.length).toBeGreaterThan(0)
    for (const lang of ["vi", "zh", "ja"]) {
      expect(
        collectLeafKeys(discoveryLocales[lang]).sort(),
        `${lang}.calendar.discovery keys`,
      ).toEqual(baseKeys)
    }

    const requiredPaths = [
      "title",
      "subtitle",
      "myEvents",
      "createEvent",
      "spotlightHeading",
      "searchPlaceholder",
      "locationPlaceholder",
      "datePlaceholder",
      "formatPlaceholder",
      "searchComingSoon",
      "filtersButton",
      "closeFilters",
      "filterTitle",
      "allTopics",
      "topicsHeading",
      "clearTopics",
      "topicRequired",
      "topicPlaceholder",
      "topicLabel",
      "topicHintLegacy",
      "weekGroups.thisWeek",
      "weekGroups.nextWeek",
      "weekGroups.later",
      "format.all",
      "format.online",
      "format.inPerson",
      "free",
      "recurring",
      "registered",
      "waitlisted",
      "loadMore",
      "loadingMore",
      "showingCount",
      "emptyTitle",
      "emptySubtitle",
      "errorTitle",
      "retry",
      "topics.exam-prep.label",
      "topics.exam-prep.subtitle.zh",
      "topics.exam-prep.subtitle.ja",
      "topics.exam-prep.subtitle.en",
      "topics.exam-prep.subtitle.vi",
      "topics.language-exchange.label",
      "topics.expert-talk.label",
      "topics.career.label",
      "topics.culture.label",
      "topics.community.label",
      "topics.study-abroad.label",
    ]
    const resolvePath = (value, path) =>
      path.split(".").reduce((current, segment) => current?.[segment], value)

    for (const lang of ["vi", "en", "zh", "ja"]) {
      for (const path of requiredPaths) {
        const value = resolvePath(discoveryLocales[lang], path)
        expect(typeof value, `${lang}.calendar.discovery.${path}`).toBe("string")
        expect(
          value.trim().length,
          `${lang}.calendar.discovery.${path}`,
        ).toBeGreaterThan(0)
      }
      expect(
        discoveryLocales[lang].showingCount,
        `${lang}.calendar.discovery.showingCount`,
      ).toContain("{{shown}}")
      expect(
        discoveryLocales[lang].showingCount,
        `${lang}.calendar.discovery.showingCount`,
      ).toContain("{{total}}")
      expect(
        JSON.stringify(discoveryLocales[lang]),
        `${lang}.calendar.discovery`,
      ).not.toContain("\uFFFD")
    }
  })

  it("calendar Unified Event List View (Ticket 2) keys have 4-locale parity and zero U+FFFD", () => {
    const ticket2Keys = [
      "workspaceColEventName",
      "workspaceColPrice",
      "workspaceColRegistrations",
      "workspaceColStatus",
      "workspaceColActions",
      "workspacePriceFree",
      "workspaceUnlimited",
      "workspaceStatusDraft",
      "workspaceStatusCancelled",
      "workspaceStatusSaved",
      "workspaceStatusUpcoming",
      "workspaceStatusPast",
      "workspaceFilterTypeLabel",
      "workspaceFilterOwned",
      "workspaceFilterRegistered",
      "workspaceFilterSaved",
      "workspaceFilterCancelled",
      "workspaceFilterTriggerAria",
      "workspaceFilterActiveCount",
      "workspaceLegendOwned",
      "workspaceLegendRegistered",
      "workspaceLegendSaved",
      "workspaceLegendWaitlisted",
      "workspaceViewFull",
      "workspaceBookmarkAdd",
      "workspaceBookmarkRemove",
      "workspaceShare",
      "workspaceCancelOccurrence",
      "workspaceCancelOccurrenceConfirmTitle",
      "workspaceCancelOccurrenceConfirmMsg",
      "workspaceCancelOccurrenceSuccess",
      "workspaceCancelOccurrenceError",
      "workspaceActionsMenuAria",
      "workspaceExpandSeriesAria",
      "workspaceCollapseSeriesAria",
      "workspaceEmptyAllTitle",
      "workspaceEmptyAllDesc",
      "workspaceOrganizerLabel",
      "workspaceTeacherBadge",
    ]
    for (const lang of ["vi", "en", "zh", "ja"]) {
      const cal = dicts.calendar[lang]
      for (const key of ticket2Keys) {
        expect(typeof cal[key], `${lang}.calendar.${key}`).toBe("string")
        expect(cal[key].trim().length, `${lang}.calendar.${key}`).toBeGreaterThan(0)
      }
      expect(
        cal.workspaceFilterActiveCount,
        `${lang}.calendar.workspaceFilterActiveCount`,
      ).toContain("{{count}}")
      for (const titleKey of [
        "workspaceActionsMenuAria",
        "workspaceExpandSeriesAria",
        "workspaceCollapseSeriesAria",
      ]) {
        expect(cal[titleKey], `${lang}.calendar.${titleKey}`).toContain("{{title}}")
      }
      expect(JSON.stringify(cal), `${lang}.calendar`).not.toContain("\uFFFD")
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
    "trustScore.title",
    "trustScore.hint",
    "trustScore.updating",
    "trustScore.updatingDesc",
    "trustScore.errorTitle",
    "trustScore.errorDesc",
    "trustScore.viewDetails",
    "trustScore.tiers.needsImprovement",
    "trustScore.criteria.qualificationExpertise",
    "trustScore.criteria.teachingPerformance",
    "trustScore.criteria.reliabilityProfessionalism",
    "trustScore.ariaLabelPublished",
    "trustScore.ariaLabelUpdating",
    "trustScore.ariaLabelError",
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
    "createAssignment.postToFeed",
    "grading.gradingLockedNotice",
    "grading.studentAssignment.outOfScore",
    "grading.studentTab.statusUpcoming",
    "grading.studentTab.notOpenYet",
    "grading.studentTab.opensAt",
    "grading.studentQuiz.attemptHistoryTitle",
    "grading.studentQuiz.attemptItemLabel",
    "grading.studentQuiz.pendingShort",
    "grading.studentQuiz.provisionalScore",
    "grading.studentQuiz.provisionalScoreNote",
    "grading.teacherQuiz.closeModalTitle",
    "grading.teacherQuiz.closeModalConfirmMsg",
    "grading.teacherQuiz.closingQuiz",
    "grading.teacherQuiz.deleteModalTitle",
    "grading.teacherQuiz.deleteModalConfirmMsg",
    "grading.teacherQuiz.deletingQuiz",
    "grading.teacherQuiz.deleteConfirmBtn",
    "grading.teacherQuiz.cancel",
    "lectureHall.bulletinBoard.detailTitle",
    "lectureHall.bulletinBoard.actionsHeader",
    "lectureHall.bulletinBoard.titleHeader",
    "lectureHall.bulletinBoard.userFallback",
    "lectureHall.bulletinBoard.lastUpdateAt",
    "upcomingStatus",
    "scheduledStatus",
    "slotRemaining",
    "student.slotRemaining",
    "student.shareCourse",
    "student.shareClass",
    "student.myLearningOverview.fromDate",
    "publicClass.back",
    "createExam.questionTypeLabel",
    "allCourses.tabUpcoming",
    "allClasses.tabUpcoming",
    "student.languageLabel",
    "student.allLanguages",
    "student.languages.Chinese",
    "student.languages.English",
    "student.languages.Japanese",
    "student.languages.Vietnamese",
    "createClass.startDateWeekdayMismatch",
    "dashboard.loading",
    "dashboard.loadError",
    "dashboard.retry",
    "dashboard.emptyTopFillRate",
    "createExam.postToFeed",
    "createExam.validation.invalidForm",
    "createExam.validation.QuizNameRequired",
    "createExam.validation.QuizInvalidTimeLimit",
    "createExam.validation.QuizInvalidMaxAttempts",
    "createExam.validation.QuizInvalidPassPercent",
    "createExam.validation.QuizInvalidOpenTime",
    "createExam.validation.QuizOpenTimeRequired",
    "createExam.validation.QuizInvalidCloseTime",
    "createExam.validation.QuizCloseTimeRequired",
    "createExam.validation.QuizCloseTimeInPast",
    "createExam.validation.QuizNoQuestions",
    "createExam.validation.QuizInvalidQuestion",
    "createExam.validation.QuizInvalidQuestionType",
    "createExam.validation.QuizQuestionContentRequired",
    "createExam.validation.QuizInvalidQuestionPoints",
    "createExam.validation.QuizInvalidTotalScore",
    "createExam.validation.QuizInvalidQuestionOptions",
    "createExam.validation.QuizInvalidCorrectAnswers",
    "createExam.validation.QuizCorrectAnswerRequired",
    "createExam.validation.QuizInvalidMaxWordCount",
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

  it("keeps {{score}} and {{maxScore}} placeholders in outOfScore and fixes vi assignment/exam postToFeed", () => {
    expect(viCourses.createAssignment.postToFeed).toBe("Đăng lên bảng tin")
    expect(viCourses.createExam.postToFeed).toBe("Đăng lên bảng tin")
    for (const [lang, dict] of Object.entries(courseDicts)) {
      const outOfScore = dict.grading.studentAssignment.outOfScore
      expect(outOfScore, `${lang}.outOfScore`).toContain("{{score}}")
      expect(outOfScore, `${lang}.outOfScore`).toContain("{{maxScore}}")
    }
  })

  it("validates M3B 4-locale fixes, placeholders, and zero UTF-8 replacement chars", () => {
    expect(viCourses.createAssignment.resultRelease).toBe("Công bố kết quả")
    expect(viCourses.classDetail.classFee).toBe("Học phí")
    expect(enCourses.classDetail.classFee).toBe("Tuition Fee")
    expect(jaCourses.classDetail.classFee).toBe("受講料")
    expect(zhCourses.classDetail.classFee).toBe("学费")
    expect(enCourses.slotRemaining).toBe("{{count}} slot remaining")
    expect(enCourses.student.slotRemaining).toBe("{{count}} slot remaining")
    expect(jaCourses.student.myLearningOverview.fromDate).toBe("{{date}}から")
    expect(jaCourses.grading.teacherQuiz.fromDate).toBe("{{date}}から")

    for (const lang of ["vi", "en", "zh", "ja"]) {
      expect(
        billingTranslations[lang].billing.checkoutClass.removeLearner,
        `${lang}.billing.checkoutClass.removeLearner`,
      ).toContain("{{name}}")
      expect(
        dicts.rooms[lang].waitingScreen.changeBackground,
        `${lang}.rooms.waitingScreen.changeBackground`,
      ).toBeTruthy()
      expect(
        dicts.common[lang].learnerDashboard.recentActivities.eventTitles.user_login_success,
        `${lang}.common.learnerDashboard.recentActivities.eventTitles.user_login_success`,
      ).toBeTruthy()
    }

    const allBundles = [
      ...Object.values(courseDicts),
      ...Object.values(dicts.rooms),
      ...Object.values(dicts.common),
      ...Object.values(dicts.pointsAndOffers),
      ...["vi", "en", "zh", "ja"].map((l) => billingTranslations[l]),
    ]
    for (const bundle of allBundles) {
      expect(JSON.stringify(bundle)).not.toContain("\uFFFD")
    }
  })
})

describe("3D lobbyCopy & lounge/screenShare i18n parity", () => {
  const locales = ["en", "vi", "zh", "ja"]

  it("lobbyCopy has identical keys, non-empty string values, and zero UTF-8 replacement chars across en, vi, zh, ja", () => {
    const baseKeys = Object.keys(lobbyCopy.en).sort()
    expect(baseKeys.length).toBeGreaterThan(0)

    for (const lang of locales) {
      expect(lobbyCopy[lang], `lobbyCopy.${lang}`).toBeDefined()
      expect(
        Object.keys(lobbyCopy[lang]).sort(),
        `lobbyCopy.${lang} keys`,
      ).toEqual(baseKeys)

      for (const key of baseKeys) {
        const value = lobbyCopy[lang][key]
        expect(typeof value, `lobbyCopy.${lang}.${key}`).toBe("string")
        expect(
          value.trim().length,
          `lobbyCopy.${lang}.${key}`,
        ).toBeGreaterThan(0)
        expect(value, `lobbyCopy.${lang}.${key}`).not.toContain("\uFFFD")
      }
    }

    const requiredLobbyKeys = [
      "crowded",
      "practiceTests",
      "listening",
      "grammar",
      "vocabulary",
      "reading",
      "platforms",
      "games",
      "forKids",
      "profile",
      "dashboard",
      "myRooms",
      "recordings",
      "workspaceReels",
      "myLearning",
      "vocabularyGalaxy",
      "myEvents",
      "myCourses",
      "teachingTasks",
      "classSchedule",
      "manageMaterials",
      "vouchers",
      "analytics",
      "trustScore",
      "classes",
      "teachers",
      "levelAssessment",
      "learningPath",
      "speakingRoom",
      "vocabularyNotebook",
      "pricing",
      "help",
      "messages",
    ]
    for (const lang of locales) {
      for (const key of requiredLobbyKeys) {
        expect(
          lobbyCopy[lang][key]?.trim().length,
          `lobbyCopy.${lang}.${key}`,
        ).toBeGreaterThan(0)
      }
    }
  })

  it("rooms.videoCall.lounge.cameraAutoPaused and screenShare.takenOverByOther exist in vi, en, zh, ja", () => {
    for (const lang of locales) {
      const vc = dicts.rooms[lang].videoCall
      expect(
        typeof vc.lounge?.cameraAutoPaused,
        `${lang}.rooms.videoCall.lounge.cameraAutoPaused`,
      ).toBe("string")
      expect(
        vc.lounge.cameraAutoPaused.trim().length,
        `${lang}.rooms.videoCall.lounge.cameraAutoPaused`,
      ).toBeGreaterThan(0)
      expect(
        vc.lounge.cameraAutoPaused,
        `${lang}.rooms.videoCall.lounge.cameraAutoPaused`,
      ).not.toContain("\uFFFD")

      expect(
        typeof vc.screenShare?.takenOverByOther,
        `${lang}.rooms.videoCall.screenShare.takenOverByOther`,
      ).toBe("string")
      expect(
        vc.screenShare.takenOverByOther.trim().length,
        `${lang}.rooms.videoCall.screenShare.takenOverByOther`,
      ).toBeGreaterThan(0)
      expect(
        vc.screenShare.takenOverByOther,
        `${lang}.rooms.videoCall.screenShare.takenOverByOther`,
      ).toContain("{{name}}")
      expect(
        vc.screenShare.takenOverByOther,
        `${lang}.rooms.videoCall.screenShare.takenOverByOther`,
      ).not.toContain("\uFFFD")
    }
  })
})

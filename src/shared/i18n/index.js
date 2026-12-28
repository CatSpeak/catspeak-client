import vi from "./locales/vi"
import en from "./locales/en"
import zh from "./locales/zh"
import ja from "./locales/ja"
import viTrustScore from "./locales/vi/trustScore"
import enTrustScore from "./locales/en/trustScore"
import zhTrustScore from "./locales/zh/trustScore"
import jaTrustScore from "./locales/ja/trustScore"

import { billingTranslations } from "@/features/billing/i18n"
import { profileTranslations } from "@/features/profile/i18n"
import { chatTranslations } from "@/features/chat/i18n"
import { websitesTranslations } from "@/features/websites/i18n"
import { newsTranslations } from "@/features/news/i18n"
import { bankAccountsTranslations } from "@/features/bank-accounts/i18n"
import { refundTranslations } from "@/features/refunds/i18n"
import { materialsTranslations } from "@/features/materials/i18n"
import { landingTranslations } from "@/features/landing/i18n"
import { voucherTranslations } from "@/features/vouchers/i18n"
import { pointsAndOffersTranslations } from "@/features/points-and-offers"
import { bugReportTranslations } from "@/features/bug-report/i18n"
import { chatAssistantTranslations } from "@/features/chat-assistant/i18n"
import { helpTranslations } from "@/features/help/i18n"
import { interactiveScriptTranslations } from "@/features/interactive-script/i18n"
import { placementTestTranslations } from "@/features/placement-test/i18n"
import { aiTutorTranslations } from "@/features/ai-tutor/i18n"
import { vocabularyGalaxyTranslations } from "@/features/vocabulary-galaxy/i18n"
import { vocabularyPracticeTranslations } from "@/features/vocabulary-practice/i18n"
import { catGameTranslations } from "@/features/cat-game/i18n"

const isObject = (item) =>
  Boolean(item && typeof item === "object" && !Array.isArray(item))

// Helper to deeply merge multiple translation objects safely
const deepMerge = (...objects) => {
  return objects.reduce((target, source) => {
    if (!source) return target
    const result = { ...target }
    for (const key of Object.keys(source)) {
      if (
        isObject(source[key]) &&
        Object.prototype.hasOwnProperty.call(result, key) &&
        isObject(result[key])
      ) {
        result[key] = deepMerge(result[key], source[key])
      } else {
        result[key] = source[key]
      }
    }
    return result
  }, {})
}

export const translations = {
  vi: deepMerge(
    vi,
    viTrustScore,
    billingTranslations.vi,
    profileTranslations.vi,
    chatTranslations.vi,
    websitesTranslations.vi,
    newsTranslations.vi,
    bankAccountsTranslations.vi,
    refundTranslations.vi,
    materialsTranslations.vi,
    landingTranslations.vi,
    voucherTranslations.vi,
    pointsAndOffersTranslations.vi,
    bugReportTranslations.vi,
    chatAssistantTranslations.vi,
    helpTranslations.vi,
    interactiveScriptTranslations.vi,
    placementTestTranslations.vi,
    { aiTutor: aiTutorTranslations.vi },
    { vocabularyGalaxy: vocabularyGalaxyTranslations.vi },
    { vocabularyPractice: vocabularyPracticeTranslations.vi },
    catGameTranslations.vi,
  ),
  en: deepMerge(
    en,
    enTrustScore,
    billingTranslations.en,
    profileTranslations.en,
    chatTranslations.en,
    websitesTranslations.en,
    newsTranslations.en,
    bankAccountsTranslations.en,
    refundTranslations.en,
    materialsTranslations.en,
    landingTranslations.en,
    voucherTranslations.en,
    pointsAndOffersTranslations.en,
    bugReportTranslations.en,
    chatAssistantTranslations.en,
    helpTranslations.en,
    interactiveScriptTranslations.en,
    placementTestTranslations.en,
    { aiTutor: aiTutorTranslations.en },
    { vocabularyGalaxy: vocabularyGalaxyTranslations.en },
    { vocabularyPractice: vocabularyPracticeTranslations.en },
    catGameTranslations.en,
  ),
  zh: deepMerge(
    zh,
    zhTrustScore,
    billingTranslations.zh,
    profileTranslations.zh,
    chatTranslations.zh,
    websitesTranslations.zh,
    newsTranslations.zh,
    bankAccountsTranslations.zh,
    refundTranslations.zh,
    materialsTranslations.zh,
    landingTranslations.zh,
    voucherTranslations.zh,
    pointsAndOffersTranslations.zh,
    bugReportTranslations.zh,
    chatAssistantTranslations.zh,
    helpTranslations.zh,
    interactiveScriptTranslations.zh,
    placementTestTranslations.zh,
    { aiTutor: aiTutorTranslations.zh },
    { vocabularyGalaxy: vocabularyGalaxyTranslations.zh },
    { vocabularyPractice: vocabularyPracticeTranslations.zh },
    catGameTranslations.zh,
  ),
  ja: deepMerge(
    ja,
    jaTrustScore,
    billingTranslations.ja,
    profileTranslations.ja,
    chatTranslations.ja,
    websitesTranslations.ja,
    newsTranslations.ja,
    bankAccountsTranslations.ja,
    refundTranslations.ja,
    materialsTranslations.ja,
    landingTranslations.ja,
    voucherTranslations.ja,
    pointsAndOffersTranslations.ja,
    bugReportTranslations.ja,
    chatAssistantTranslations.ja,
    helpTranslations.ja,
    interactiveScriptTranslations.ja,
    placementTestTranslations.ja,
    { aiTutor: aiTutorTranslations.ja },
    { vocabularyGalaxy: vocabularyGalaxyTranslations.ja },
    { vocabularyPractice: vocabularyPracticeTranslations.ja },
    catGameTranslations.ja,
  ),
}

export const languageNames = {
  vi: "Tiếng Việt",
  en: "English",
  zh: "中文",
  ja: "日本語",
}

// Export default để backward compatibility
export default translations

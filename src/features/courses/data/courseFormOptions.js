export const COURSE_FORM_LANGUAGES = [
  {
    id: 1,
    name: "English",
    levels: ["A1", "A2", "B1", "B2", "C1", "C2"].map((name, index) => ({ id: index + 1, name })),
  },
  {
    id: 2,
    name: "Chinese",
    levels: ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSK 7", "HSK 8", "HSK 9"].map((name, index) => ({ id: index + 1, name })),
  },
  {
    id: 3,
    name: "Vietnamese",
    levels: ["VNS 1", "VNS 2", "VNS 3", "VNS 4", "VNS 5", "VNS 6"].map((name, index) => ({ id: index + 1, name })),
  },
  {
    id: 4,
    name: "Japanese",
    levels: ["N5", "N4", "N3", "N2", "N1"].map((name, index) => ({ id: index + 1, name })),
  },
]

const LEVEL_ORDERS = {
  Chinese: { hsk1: 1, hsk2: 2, hsk3: 3, hsk4: 4, hsk5: 5, hsk6: 6, hsk7: 7, hsk8: 8, hsk9: 9 },
  English: { a1: 1, a2: 2, b1: 3, b2: 4, c1: 5, c2: 6 },
  Japanese: { n5: 1, n4: 2, n3: 3, n2: 4, n1: 5 },
  Vietnamese: { vns1: 1, vns2: 2, vns3: 3, vns4: 4, vns5: 5, vns6: 6 },
}

const MAX_STANDARD_ORDER = {
  Chinese: 9,
  English: 6,
  Japanese: 5,
  Vietnamese: 6,
}

const NATIVE_ORDER = Number.MAX_SAFE_INTEGER

const normalizeLevelKey = (level) =>
  String(level ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "")

export const isNativeLevel = (level) =>
  ["native", "ngườibảnxứ", "nguoibanxu", "bảnngữ", "banngu"].includes(
    normalizeLevelKey(level),
  )

const canonicalLanguageName = (langName) => {
  const norm = (langName || "").trim().toLowerCase()
  if (!norm) return ""
  if (norm.includes("chinese") || norm.includes("zh") || norm.includes("trung")) return "Chinese"
  if (norm.includes("japan") || norm === "ja" || norm.includes("nhật") || norm.includes("nhat")) return "Japanese"
  if (norm.includes("viet") || norm === "vi" || norm === "vn" || norm.includes("việt")) return "Vietnamese"
  if (norm.includes("english") || norm === "en") return "English"
  return ""
}

/** Order of a level inside a language (1 = lowest). Returns 0 when unknown. */
export function getLevelOrder(level, langName) {
  if (isNativeLevel(level)) return NATIVE_ORDER
  const language = canonicalLanguageName(langName)
  const map = LEVEL_ORDERS[language]
  if (!map) return 0
  return map[normalizeLevelKey(level)] || 0
}

/**
 * Class levels a teacher is allowed to open: strictly below their own highest
 * registered level. Ceiling tiers (HSK 9 / C2 / N1 / VNS 6) and Native unlock
 * every level of the language.
 *
 * @param {string} langName
 * @param {string[]} teacherLevels
 * @returns {{id: number, name: string}[]}
 */
export function getAllowedClassLevelsForTeacher(langName, teacherLevels = []) {
  const allLevels = getLevelsForLanguage(langName)
  const language = canonicalLanguageName(langName)
  if (!language) return allLevels

  const orders = (teacherLevels || [])
    .map((lvl) => getLevelOrder(lvl, language))
    .filter((order) => order > 0)

  if (orders.length === 0) return allLevels

  const maxOrder = Math.max(...orders)
  const ceiling = MAX_STANDARD_ORDER[language] || 0
  if (maxOrder === NATIVE_ORDER || maxOrder >= ceiling) return allLevels

  return allLevels.filter((lvl) => {
    const order = getLevelOrder(lvl.name, language)
    return order > 0 && order < maxOrder
  })
}

/**
 * Filter a course's levels down to the ones the teacher may open for the
 * course language.
 *
 * Returns an EMPTY array when the teacher's language is known but none of the
 * course levels is allowed. Callers must not fall back to the unfiltered list
 * in that case: the backend would reject those levels with LevelNotAllowed.
 *
 * @param {{id: number|string, name: string}[]} courseLevels
 * @param {string} courseLanguage
 * @param {{name: string, levels?: {name: string}[]}[]} languagesList
 * @returns {{id: number|string, name: string}[]}
 */
export function filterCourseLevelsByTeacher(
  courseLevels = [],
  courseLanguage = "",
  languagesList = [],
) {
  const language = String(courseLanguage || "").trim().toLowerCase()
  if (!language) return courseLevels

  const teacherLanguage = (languagesList || []).find(
    (l) => (l.name || "").trim().toLowerCase() === language,
  )
  if (!teacherLanguage || !Array.isArray(teacherLanguage.levels)) {
    return courseLevels
  }

  const allowed = new Set(teacherLanguage.levels.map((lvl) => lvl.name))
  return courseLevels.filter((lvl) => allowed.has(lvl.name))
}

/**
 * Re-add the class's currently stored levels so a teacher editing an existing
 * class always sees (and can keep) the level saved on that class, even when it
 * is no longer inside the teacher's allowed range.
 *
 * @param {{id: number|string, name: string}[]} levels
 * @param {(string|{name: string})[]} storedLevels
 * @returns {{id: number|string, name: string}[]}
 */
export function withStoredClassLevels(levels = [], storedLevels = []) {
  const levelName = (lvl) =>
    typeof lvl === "object" && lvl !== null ? lvl.name : String(lvl)
  const stored = Array.isArray(storedLevels) ? storedLevels.map(levelName) : []
  const missing = stored.filter(
    (name) => !levels.some((lvl) => levelName(lvl) === name),
  )
  if (missing.length === 0) return levels

  return [
    ...levels,
    ...missing.map((name, index) => ({
      id: `editing-${index}-${name}`,
      name,
    })),
  ]
}

export const DEFAULT_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
  .map((name, index) => ({ id: index + 1, name }))

/**
 * Return the level options for a given language name.
 * Looks up COURSE_FORM_LANGUAGES first, then falls back to DEFAULT_LEVELS.
 */
export function getLevelsForLanguage(langName) {
  const norm = (langName || "").trim().toLowerCase()
  if (!norm) return DEFAULT_LEVELS

  const matched = COURSE_FORM_LANGUAGES.find(
    (l) => (l.name || "").trim().toLowerCase() === norm
  )
  if (matched) return matched.levels

  if (norm.includes("chinese") || norm.includes("zh") || norm.includes("trung")) {
    return COURSE_FORM_LANGUAGES.find((l) => l.name === "Chinese")?.levels || DEFAULT_LEVELS
  }

  if (norm === "ja" || norm.includes("japan") || norm.includes("nhật") || norm.includes("nhat")) {
    return COURSE_FORM_LANGUAGES.find((l) => l.name === "Japanese")?.levels || DEFAULT_LEVELS
  }

  if (norm === "vi" || norm === "vn" || norm.includes("viet") || norm.includes("việt")) {
    return COURSE_FORM_LANGUAGES.find((l) => l.name === "Vietnamese")?.levels || DEFAULT_LEVELS
  }

  return DEFAULT_LEVELS
}

export const DEFAULT_CLASS_FEE_TIERS = [
  { minSlots: 1, maxSlots: 6, openingFee: 0, commissionRate: 10 },
  { minSlots: 7, maxSlots: 20, openingFee: 200000, commissionRate: 12 },
  { minSlots: 21, maxSlots: 50, openingFee: 500000, commissionRate: 15 },
  { minSlots: 51, maxSlots: Infinity, openingFee: 0, commissionRate: 20 },
]

export const getLocalizedLanguageName = (langName, t) => {
  if (!langName) return ""
  const key = String(langName).trim().toLowerCase()
  const langMap = t?.courses?.student?.languages || {}
  const canonicalName = {
    en: "English",
    english: "English",
    zh: "Chinese",
    chinese: "Chinese",
    vi: "Vietnamese",
    vietnamese: "Vietnamese",
    ja: "Japanese",
    japanese: "Japanese",
  }[key]
  if (canonicalName && langMap[canonicalName]) return langMap[canonicalName]
  return langName
}

/**
 * Safely parse raw languagesTeach data from an instructor profile.
 * Supports:
 *  - Array of objects: [{ language: "English", level: "B2" }, ...]
 *  - Array of strings: ["English", "Chinese"]
 *  - JSON string representing either of the above
 *  - Comma-separated string: "English, Chinese"
 */
function parseLanguagesTeachRaw(profile) {
  if (!profile) return []

  const raw =
    profile.languagesTeach ||
    profile.LanguagesTeach ||
    profile.data?.languagesTeach ||
    profile.data?.LanguagesTeach
  if (!raw) return []

  let parsed = raw
  if (typeof raw === "string") {
    const trimmed = raw.trim()
    if (
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith("{") && trimmed.endsWith("}"))
    ) {
      try {
        parsed = JSON.parse(trimmed)
      } catch {
        parsed = trimmed.split(",").map((s) => s.trim()).filter(Boolean)
      }
    } else {
      parsed = trimmed.split(",").map((s) => s.trim()).filter(Boolean)
    }
  }

  if (!Array.isArray(parsed)) {
    if (typeof parsed === "string") {
      parsed = [parsed]
    } else if (typeof parsed === "object" && parsed !== null) {
      parsed = [parsed]
    } else {
      return []
    }
  }

  return parsed
}

export function extractInstructorLanguages(profile) {
  const langNames = new Set()
  parseLanguagesTeachRaw(profile).forEach((item) => {
    if (typeof item === "string" && item.trim()) {
      langNames.add(item.trim())
    } else if (typeof item === "object" && item !== null) {
      const name = item.language || item.Language || item.name || item.Name
      if (typeof name === "string" && name.trim()) {
        langNames.add(name.trim())
      }
    }
  })

  return Array.from(langNames)
}

/**
 * Parses `languagesTeach` into `{ language, level }` pairs so class-level rules
 * can be evaluated per language.
 */
export function extractInstructorTeachEntries(profile) {
  return parseLanguagesTeachRaw(profile)
    .map((item) => {
      if (!item || typeof item !== "object") return null
      const language = item.language || item.Language || item.name || item.Name
      const level = item.level || item.Level
      if (!language || !level) return null
      return { language: String(language).trim(), level: String(level).trim() }
    })
    .filter(Boolean)
}

/**
 * Filter COURSE_FORM_LANGUAGES based on taught languages in the instructor's profile.
 * Each language keeps only the class levels the teacher may open (strictly below
 * their registered level, except ceiling tiers and Native).
 *
 * `options.selectedLevels` preserves a class's currently stored level(s) in edit
 * mode so the existing value is never dropped from the dropdown.
 *
 * If profile data is missing/empty, returns COURSE_FORM_LANGUAGES as fallback.
 */
export function getInstructorFormLanguages(profile, options = {}) {
  const taughtLanguages = extractInstructorLanguages(profile)
  if (!taughtLanguages || taughtLanguages.length === 0) {
    return COURSE_FORM_LANGUAGES
  }

  // Legacy registration UI stored localized names instead of the enum values —
  // normalize so the class form maps these teachers to the real options.
  const LANGUAGE_ALIASES = {
    中文: "Chinese",
    日本語: "Japanese",
    "Tiếng Việt": "Vietnamese",
  }
  const normalizeName = (name) =>
    LANGUAGE_ALIASES[String(name ?? "").trim()] || String(name ?? "").trim()

  const entries = extractInstructorTeachEntries(profile)
  const selectedLevels = Array.isArray(options.selectedLevels)
    ? options.selectedLevels.filter(Boolean)
    : []

  const result = []
  const addedIds = new Set()

  taughtLanguages.forEach((taughtLang, idx) => {
    const normalizedTaught = normalizeName(taughtLang).toLowerCase()
    const matched = COURSE_FORM_LANGUAGES.find(
      (c) => (c.name || "").trim().toLowerCase() === normalizedTaught
    )

    if (matched) {
      if (!addedIds.has(matched.id)) {
        const teacherLevels = entries
          .filter(
            (entry) =>
              normalizeName(entry.language).toLowerCase() ===
              matched.name.toLowerCase()
          )
          .map((entry) => entry.level)

        const allowedLevels = getAllowedClassLevelsForTeacher(
          matched.name,
          teacherLevels
        )

        const preservedLevels = selectedLevels
          .filter((level) => matched.levels.some((lvl) => lvl.name === level))
          .filter((level) => !allowedLevels.some((lvl) => lvl.name === level))
          .map((level, levelIdx) => ({
            id: `preserved-${levelIdx}-${level}`,
            name: level,
          }))

        result.push({
          ...matched,
          levels: [...allowedLevels, ...preservedLevels],
        })
        addedIds.add(matched.id)
      }
    } else {
      const customId = `custom-${idx}-${taughtLang}`
      if (!addedIds.has(customId)) {
        result.push({
          id: customId,
          name: taughtLang,
          levels: DEFAULT_LEVELS,
        })
        addedIds.add(customId)
      }
    }
  })

  return result.length > 0 ? result : COURSE_FORM_LANGUAGES
}


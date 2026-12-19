import { describe, expect, it } from "vitest"
import {
  COURSE_FORM_LANGUAGES,
  filterCourseLevelsByTeacher,
  getAllowedClassLevelsForTeacher,
  getInstructorFormLanguages,
  getLevelOrder,
  getLevelsForLanguage,
  isNativeLevel,
  withStoredClassLevels,
} from "./courseFormOptions.js"

const names = (levels) => levels.map((lvl) => lvl.name)

describe("Vietnamese course form levels", () => {
  it("offers the six VNS tiers", () => {
    expect(names(getLevelsForLanguage("Vietnamese"))).toEqual([
      "VNS 1",
      "VNS 2",
      "VNS 3",
      "VNS 4",
      "VNS 5",
      "VNS 6",
    ])
    expect(names(getLevelsForLanguage("vi"))).toEqual(names(getLevelsForLanguage("Tiếng Việt")))
  })
})

describe("getAllowedClassLevelsForTeacher", () => {
  it("keeps only levels strictly below an English B2 teacher", () => {
    expect(names(getAllowedClassLevelsForTeacher("English", ["B2"]))).toEqual([
      "A1",
      "A2",
      "B1",
    ])
  })

  it("lets C1 open up to B2 and C2 open everything", () => {
    expect(names(getAllowedClassLevelsForTeacher("English", ["C1"]))).toEqual([
      "A1",
      "A2",
      "B1",
      "B2",
    ])
    expect(names(getAllowedClassLevelsForTeacher("English", ["C2"]))).toEqual([
      "A1",
      "A2",
      "B1",
      "B2",
      "C1",
      "C2",
    ])
  })

  it("maps HSK 4 to HSK 1–3 and HSK 9 to every HSK level", () => {
    expect(names(getAllowedClassLevelsForTeacher("Chinese", ["HSK 4"]))).toEqual([
      "HSK 1",
      "HSK 2",
      "HSK 3",
    ])
    expect(getAllowedClassLevelsForTeacher("Chinese", ["HSK 9"])).toHaveLength(9)
  })

  it("maps N3 to N5–N4 and N1 to every JLPT level", () => {
    expect(names(getAllowedClassLevelsForTeacher("Japanese", ["N3"]))).toEqual(["N5", "N4"])
    expect(getAllowedClassLevelsForTeacher("Japanese", ["N1"])).toHaveLength(5)
  })

  it("maps VNS 4 to VNS 1–3, VNS 5 to VNS 1–4 and VNS 6 to all", () => {
    expect(names(getAllowedClassLevelsForTeacher("Vietnamese", ["VNS 4"]))).toEqual([
      "VNS 1",
      "VNS 2",
      "VNS 3",
    ])
    expect(names(getAllowedClassLevelsForTeacher("Vietnamese", ["VNS 5"]))).toEqual([
      "VNS 1",
      "VNS 2",
      "VNS 3",
      "VNS 4",
    ])
    expect(getAllowedClassLevelsForTeacher("Vietnamese", ["VNS 6"])).toHaveLength(6)
  })

  it("lets Native open every level for any language", () => {
    for (const language of ["English", "Chinese", "Japanese", "Vietnamese"]) {
      const all = getLevelsForLanguage(language)
      expect(getAllowedClassLevelsForTeacher(language, ["Native"])).toHaveLength(
        all.length,
      )
    }
    expect(isNativeLevel("Người bản xứ")).toBe(true)
    expect(isNativeLevel("native")).toBe(true)
  })

  it("keeps the full list when the teacher level cannot be parsed", () => {
    expect(getAllowedClassLevelsForTeacher("English", ["IELTS 7.0"])).toHaveLength(6)
  })
})

describe("filterCourseLevelsByTeacher", () => {
  const b2TeacherLanguages = [
    { name: "English", levels: [{ name: "A1" }, { name: "A2" }, { name: "B1" }] },
  ]

  it("keeps only the course levels the teacher may open", () => {
    const courseLevels = [
      { id: 1, name: "A1" },
      { id: 2, name: "B2" },
    ]

    expect(
      filterCourseLevelsByTeacher(courseLevels, "English", b2TeacherLanguages),
    ).toEqual([{ id: 1, name: "A1" }])
  })

  it("returns no options instead of falling back when nothing is allowed", () => {
    const courseLevels = [{ id: 1, name: "B2" }]

    expect(
      filterCourseLevelsByTeacher(courseLevels, "English", b2TeacherLanguages),
    ).toEqual([])
  })

  it("keeps the stored class level visible in edit mode after filtering", () => {
    const courseLevels = [{ id: 1, name: "B2" }]
    const filtered = filterCourseLevelsByTeacher(
      courseLevels,
      "English",
      b2TeacherLanguages,
    )

    expect(filtered).toEqual([])
    expect(withStoredClassLevels(filtered, ["B2"])).toEqual([
      { id: "editing-0-B2", name: "B2" },
    ])
  })

  it("leaves the list untouched when the teacher language is unknown", () => {
    const courseLevels = [{ id: 1, name: "B2" }]

    expect(filterCourseLevelsByTeacher(courseLevels, "Korean", [])).toEqual(
      courseLevels,
    )
  })
})

describe("getLevelOrder", () => {
  it("orders levels from lowest to highest", () => {
    expect(getLevelOrder("A1", "English")).toBe(1)
    expect(getLevelOrder("C2", "English")).toBe(6)
    expect(getLevelOrder("HSK 1", "Chinese")).toBe(1)
    expect(getLevelOrder("VNS 6", "Vietnamese")).toBe(6)
  })
})

describe("getInstructorFormLanguages", () => {
  it("filters the levels of a taught language by teacher qualification", () => {
    const [language] = getInstructorFormLanguages({
      languagesTeach: [{ language: "Vietnamese", level: "VNS 4" }],
    })

    expect(language.name).toBe("Vietnamese")
    expect(names(language.levels)).toEqual(["VNS 1", "VNS 2", "VNS 3"])
  })

  it("preserves the class's stored level in edit mode", () => {
    const [language] = getInstructorFormLanguages(
      { languagesTeach: [{ language: "English", level: "B2" }] },
      { selectedLevels: ["B2"] },
    )

    expect(names(language.levels)).toEqual(["A1", "A2", "B1", "B2"])
  })

  it("maps the legacy localized language vocabulary", () => {
    const languages = getInstructorFormLanguages({
      languagesTeach: [{ language: "Tiếng Việt", level: "Native" }],
    })

    expect(languages[0].name).toBe("Vietnamese")
    expect(languages[0].levels).toHaveLength(
      COURSE_FORM_LANGUAGES.find((l) => l.name === "Vietnamese").levels.length,
    )
  })
})

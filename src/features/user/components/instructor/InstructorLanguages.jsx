import React, { useState, useRef, useMemo } from "react"
import { isAllowedInstructorLevel } from "../../utils/instructorLevels"
import { getInstructorLevelLabel } from "../../utils/instructorLevelLabels"
import { ChevronDown, X } from "lucide-react"
import useClickOutside from "@/shared/hooks/useClickOutside"
import Dropdown from "@/shared/components/ui/Dropdown"
import FluentCard from "@/shared/components/ui/FluentCard"
import { getLocalizedLanguageName } from "@/features/courses/data/courseFormOptions"
import {
  useGetInstructorLanguagesQuery,
  useGetInstructorLanguageLevelsQuery,
} from "@/store/api/instructorApi"

const toList = (data) => {
  const raw = data?.data ?? data
  return Array.isArray(raw) ? raw : []
}

const getLocalizedLanguageLabel = (t, langKey) =>
  getLocalizedLanguageName(langKey, t) || langKey || ""

const LanguageMultiSelect = ({ selected, onChange, options, disabled = false, placeholder = "Select languages...", t }) => {
  const [isOpen, setIsOpen] = useState(false)
  const ref = useRef(null)

  useClickOutside(ref, () => setIsOpen(false))
  const selectedLanguages = selected.map((item) => item.language)
  const localizedLabel = (lang) => getLocalizedLanguageLabel(t, lang)

  const toggleLanguage = (lang) => {
    if (disabled) return
    const exists = selected.find((item) => item.language === lang)
    if (exists) {
      onChange(selected.filter((item) => item.language !== lang))
    } else {
      onChange([...selected, { language: lang, level: "" }])
    }
  }

  const removeLanguage = (lang) => {
    if (disabled) return
    onChange(selected.filter((item) => item.language !== lang))
  }

  return (
    <div ref={ref} className="relative">
      <div
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className="flex flex-wrap items-center gap-2 min-h-[44px] py-2 w-full bg-gray-50/50 dark:bg-[#272727] border border-border dark:border-[#3F3F3F] rounded-xl px-3 cursor-pointer text-sm transition-colors hover:border-gray-300 dark:hover:border-neutral-500"
      >
        {selected.length === 0 && (
          <span className="text-gray-400 dark:text-neutral-400">{options.length ? placeholder : ""}</span>
        )}
        {selected.map((item) => (
          <span
            key={item.language}
            className="inline-flex items-center gap-1 bg-cath-red-700/10 dark:bg-red-950/40 text-cath-red-700 dark:text-red-400 px-2 py-1 rounded-full text-[13px] font-medium"
          >
            {localizedLabel(item.language)}
            {!disabled && (
              <X
                className="w-3.5 h-3.5 cursor-pointer hover:text-red-800 dark:hover:text-red-300 transition"
                onClick={(e) => {
                  e.stopPropagation()
                  removeLanguage(item.language)
                }}
              />
            )}
          </span>
        ))}
        <ChevronDown
          className={`w-4 h-4 text-gray-400 ml-auto flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </div>

      {isOpen && (
        <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl shadow-lg max-h-52 overflow-y-auto">
          {options.map((lang) => {
            const isSelected = selectedLanguages.includes(lang)
            return (
              <label
                key={lang}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer text-sm transition-colors ${isSelected ? "bg-cath-red-700/5 dark:bg-red-950/40 font-medium text-cath-red-700 dark:text-red-400" : "hover:bg-gray-50 dark:hover:bg-[#272727] text-gray-700 dark:text-neutral-200"}`}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleLanguage(lang)}
                  className="w-4 h-4 accent-cath-red-700 rounded"
                />
                <span>{localizedLabel(lang)}</span>
              </label>
            )
          })}
        </div>
      )}
    </div>
  )
}

const LanguageLevelDropdown = ({
  item,
  index,
  languageId,
  readOnly,
  onLanguagesChange,
  formData,
  errors,
  ins,
}) => {
  const { data: levelsData } = useGetInstructorLanguageLevelsQuery(languageId, {
    skip: !languageId,
  })
  const levels = useMemo(
    () => toList(levelsData).map((l) => l.name || l.Name).filter(isAllowedInstructorLevel),
    [levelsData],
  )

  return (
    <div className="flex-1 min-w-0">
      <Dropdown
        options={levels.map((code) => ({
          value: code,
          label: getInstructorLevelLabel(code, ins),
        }))}
        value={item.level}
        onChange={(val) => {
          if (readOnly) return
          const updated = formData.languagesTeach.map((lang, i) =>
            i === index ? { ...lang, level: val } : lang,
          )
          onLanguagesChange(updated)
        }}
        disabled={readOnly}
        placeholder={ins.selectLevel || "Chọn trình độ"}
        fullWidth
        trigger={(isOpen, selectedOption, toggle) => (
          <button
            type="button"
            onClick={toggle}
            disabled={readOnly}
            className={`w-full h-11 px-3 rounded-xl flex items-center justify-between gap-2 transition bg-gray-50/50 dark:bg-[#272727] border text-gray-700 dark:text-white hover:bg-gray-100/50 dark:hover:bg-[#333333] disabled:opacity-50 ${(errors.languagesTeachLevel || errors.languagesTeach) && !item.level ? "border-red-500" : "border-border dark:border-[#3F3F3F]"}`}
          >
            <span className={`flex-1 text-left text-sm truncate min-w-0 ${!selectedOption ? "text-gray-400 dark:text-neutral-400" : ""}`}>
              {selectedOption ? selectedOption.label : (ins.selectLevel || "Chọn trình độ")}
            </span>
            <ChevronDown className={`w-4 h-4 text-gray-400 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        )}
      />
      {(errors.languagesTeachLevel || errors.languagesTeach) && !isAllowedInstructorLevel(item.level) && (
        <p className="text-xs text-red-500 font-medium mt-1">
          {ins.requiredField || "Trường này là bắt buộc"}
        </p>
      )}
    </div>
  )
}

const InstructorLanguages = ({
  formData,
  onChange,
  onLanguagesChange,
  readOnly = false,
  errors = {},
  t,
}) => {
  const ins = t.profile?.instructor || {}
  const { data: languagesData } = useGetInstructorLanguagesQuery()
  const languagesList = useMemo(() => toList(languagesData), [languagesData])
  const languageOptions = useMemo(
    () => languagesList.map((item) => item.name || item.Name),
    [languagesList],
  )

  return (
    <FluentCard className="gap-6 !justify-start h-full min-h-[365px]">
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">
        {ins.languageTeach || "Ngôn ngữ giảng dạy"}
      </h2>

      <div className="flex flex-col gap-5">
        <div id="field-languagesTeach" className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
            {ins.chooseLanguage || "Chọn ngôn ngữ bạn sẽ dạy"}
          </label>
          <LanguageMultiSelect
            selected={formData.languagesTeach || []}
            disabled={readOnly}
            onChange={onLanguagesChange}
            options={languageOptions}
            placeholder={ins.selectLanguages || "Chọn ngôn ngữ"}
            t={t}
          />
          {errors.languagesTeach && <p className="text-xs text-red-500 mt-1">{errors.languagesTeach}</p>}
        </div>

        {formData.languagesTeach && formData.languagesTeach.length > 0 && (
          <div className="flex flex-col gap-3">
            <label className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.yourLevel || "Trình độ của bạn"}
            </label>
            <div className="grid grid-cols-1 gap-3">
              {formData.languagesTeach.map((item, index) => {
                const match = languagesList.find(
                  (l) => (l.name || l.Name) === item.language,
                )
                const languageId = match ? (match.id ?? match.Id) : undefined

                return (
                  <div key={item.language} className="flex flex-col gap-2 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#202020] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-800 dark:text-white truncate">
                        {getLocalizedLanguageLabel(t, item.language)}
                      </span>
                    </div>
                    <LanguageLevelDropdown
                      item={item}
                      index={index}
                      languageId={languageId}
                      readOnly={readOnly}
                      onLanguagesChange={onLanguagesChange}
                      formData={formData}
                      errors={errors}
                      ins={ins}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div id="field-nativeLanguage" className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
            {ins.nativeLanguage || "Ngôn ngữ mẹ đẻ"}
          </label>
          <Dropdown
            options={[
              {
                value: "English",
                label:
                  t?.courses?.student?.languages?.English || "English",
              },
              {
                value: "中文",
                label:
                  t?.courses?.student?.languages?.Chinese || "中文",
              },
              {
                value: "Tiếng Việt",
                label:
                  t?.courses?.student?.languages?.Vietnamese ||
                  "Tiếng Việt",
              },
              {
                value: "日本語",
                label:
                  t?.courses?.student?.languages?.Japanese || "日本語",
              },
            ]}
            value={formData.nativeLanguage}
            onChange={(val) => onChange({ target: { name: "nativeLanguage", value: val } })}
            disabled={readOnly}
            placeholder={ins.selectNativeLanguage || "Chọn ngôn ngữ mẹ đẻ"}
            trigger={(isOpen, selectedOption, toggle) => (
              <button
                type="button"
                onClick={toggle}
                disabled={readOnly}
                className={`w-full h-11 px-3 rounded-xl flex items-center justify-between gap-2 transition bg-gray-50/50 dark:bg-[#272727] border text-gray-700 dark:text-white hover:bg-gray-100/50 dark:hover:bg-[#333333] disabled:opacity-50 ${errors.nativeLanguage ? "border-red-500" : "border-border dark:border-[#3F3F3F]"}`}
              >
                <span className={`flex-1 text-left text-sm truncate min-w-0 ${!selectedOption ? "text-gray-400 dark:text-neutral-400" : ""}`}>
                  {selectedOption ? selectedOption.label : (ins.selectNativeLanguage || "Chọn ngôn ngữ mẹ đẻ")}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
              </button>
            )}
          />
          {errors.nativeLanguage && <p className="text-xs text-red-500 mt-1">{errors.nativeLanguage}</p>}
        </div>
      </div>
    </FluentCard>
  )
}

export default InstructorLanguages

import React, { useState, useRef, useMemo, useEffect } from "react"
import { isAllowedInstructorLevel } from "../../utils/instructorLevels"
import { getInstructorLevelLabel } from "../../utils/instructorLevelLabels"
import { Check, ChevronDown, X } from "lucide-react"
import useClickOutside from "@/shared/hooks/useClickOutside"
import Dropdown from "@/shared/components/ui/Dropdown"
import FluentCard from "@/shared/components/ui/FluentCard"
import {
  SETTINGS_CARD_CLASS,
  SETTINGS_INPUT_BASE,
} from "@/shared/constants/settingsTokens"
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

const useEscapeRestoreFocus = () => {
  const triggerRef = useRef(null)
  const isOpenRef = useRef(false)
  const toggleRef = useRef(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== "Escape" || !isOpenRef.current) return
      toggleRef.current?.()
      triggerRef.current?.focus()
    }
    document.addEventListener("keydown", handleKeyDown, true)
    return () => document.removeEventListener("keydown", handleKeyDown, true)
  }, [])

  return { triggerRef, isOpenRef, toggleRef }
}

const EscapeSyncedTrigger = ({
  isOpen,
  toggle,
  isOpenRef,
  toggleRef,
  children,
}) => {
  useEffect(() => {
    isOpenRef.current = isOpen
    toggleRef.current = toggle
  }, [isOpen, toggle, isOpenRef, toggleRef])

  return children
}

const LanguageMultiSelect = ({
  id,
  ariaLabelledBy,
  selected,
  onChange,
  options,
  disabled = false,
  placeholder = "Select languages...",
  t,
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const ref = useRef(null)
  const triggerRef = useRef(null)
  const optionRefs = useRef([])
  const ins = t?.profile?.instructor || {}
  const listboxId = `${id || "instructor-teaching-languages"}-listbox`

  const closeList = () => {
    setIsOpen(false)
    setActiveIndex(-1)
  }

  useClickOutside(ref, closeList)
  const selectedLanguages = selected.map((item) => item.language)
  const localizedLabel = (lang) => getLocalizedLanguageLabel(t, lang)

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return
    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: "nearest" })
  }, [isOpen, activeIndex])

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

  const openList = () => {
    if (disabled || options.length === 0) return
    setIsOpen(true)
    setActiveIndex((prev) => (prev >= 0 && prev < options.length ? prev : 0))
  }

  const handleTriggerClick = () => {
    if (disabled || options.length === 0) return
    if (isOpen) {
      closeList()
    } else {
      setIsOpen(true)
      setActiveIndex(0)
    }
  }

  const handleKeyDown = (e) => {
    if (disabled) return
    const key = e.key

    if (key === "Tab") {
      if (isOpen) closeList()
      return
    }

    if (key === "Escape") {
      if (isOpen) {
        e.preventDefault()
        closeList()
        triggerRef.current?.focus()
      }
      return
    }

    if (e.target !== triggerRef.current) return

    if (!isOpen) {
      if (
        key === "Enter" ||
        key === " " ||
        key === "Spacebar" ||
        key === "ArrowDown"
      ) {
        e.preventDefault()
        openList()
      }
      return
    }

    if (key === "ArrowDown") {
      e.preventDefault()
      if (options.length === 0) return
      setActiveIndex((prev) =>
        prev >= options.length - 1 || prev < 0 ? 0 : prev + 1,
      )
    } else if (key === "ArrowUp") {
      e.preventDefault()
      if (options.length === 0) return
      setActiveIndex((prev) => (prev <= 0 ? options.length - 1 : prev - 1))
    } else if (key === "Enter" || key === " " || key === "Spacebar") {
      e.preventDefault()
      if (activeIndex >= 0 && activeIndex < options.length) {
        toggleLanguage(options[activeIndex])
      }
    }
  }

  return (
    <div ref={ref} className="relative" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-labelledby={ariaLabelledBy || undefined}
        aria-activedescendant={
          isOpen && activeIndex >= 0 && activeIndex < options.length
            ? `${listboxId}-opt-${activeIndex}`
            : undefined
        }
        disabled={disabled}
        onClick={handleTriggerClick}
        className={`${SETTINGS_INPUT_BASE} flex items-center justify-between gap-2 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/25 dark:focus-visible:ring-red-400/40`}
      >
        <span
          className={`flex-1 min-w-0 truncate text-left ${
            selected.length === 0 ? "text-[#667085] dark:text-neutral-400" : ""
          }`}
        >
          {selected.length === 0
            ? options.length
              ? placeholder
              : ""
            : selected.length === 1
              ? localizedLabel(selected[0].language)
              : `${localizedLabel(selected[0].language)} +${selected.length - 1}`}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 dark:text-neutral-400 shrink-0 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {selected.map((item) => {
            const label = localizedLabel(item.language)
            return (
              <span
                key={item.language}
                className="inline-flex items-center gap-1 bg-cath-red-700/10 dark:bg-red-950/40 text-cath-red-700 dark:text-red-400 pl-2.5 pr-0.5 sm:pr-1 rounded-full text-[13px] font-medium"
              >
                <span>{label}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => removeLanguage(item.language)}
                    aria-label={(ins.removeLanguageAria || "Remove language {lang}").replace(
                      "{lang}",
                      label,
                    )}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-5 sm:w-5 inline-flex items-center justify-center rounded-full text-cath-red-700 dark:text-red-400 hover:bg-cath-red-700/15 dark:hover:bg-red-400/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cath-red-700/40"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </span>
            )
          })}
        </div>
      )}

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={ariaLabelledBy || undefined}
          className="absolute z-20 top-full left-0 right-0 mt-1 py-1 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl shadow-lg max-h-52 overflow-y-auto"
        >
          {options.map((lang, idx) => {
            const isSelected = selectedLanguages.includes(lang)
            const isActive = idx === activeIndex
            return (
              <li
                key={lang}
                ref={(node) => {
                  optionRefs.current[idx] = node
                }}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => toggleLanguage(lang)}
                className={`flex items-center gap-2.5 px-3.5 min-h-[44px] sm:min-h-[40px] cursor-pointer text-sm transition-colors ${
                  isSelected
                    ? "bg-cath-red-700/5 dark:bg-red-950/40 font-medium text-cath-red-700 dark:text-red-400"
                    : "text-gray-700 dark:text-neutral-200"
                } ${
                  isActive
                    ? isSelected
                      ? "bg-cath-red-700/10 dark:bg-red-950/60"
                      : "bg-gray-100 dark:bg-[#2A2A2A]"
                    : ""
                }`}
              >
                <Check
                  className={`w-4 h-4 shrink-0 transition-opacity ${
                    isSelected ? "opacity-100" : "opacity-0"
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{localizedLabel(lang)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const LanguageLevelDropdown = ({
  id,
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
  const escapeControl = useEscapeRestoreFocus()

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
          <EscapeSyncedTrigger
            isOpen={isOpen}
            toggle={toggle}
            isOpenRef={escapeControl.isOpenRef}
            toggleRef={escapeControl.toggleRef}
          >
            <button
              ref={escapeControl.triggerRef}
              type="button"
              id={id}
              onClick={toggle}
              disabled={readOnly}
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              className={`${SETTINGS_INPUT_BASE} flex items-center justify-between gap-2 pr-2 text-left hover:bg-gray-50 dark:hover:bg-[#2C2C2C] ${(errors.languagesTeachLevel || errors.languagesTeach) && !item.level ? "!border-red-500" : ""}`}
            >
              <span className={`flex-1 text-left text-base sm:text-sm truncate min-w-0 ${!selectedOption ? "text-gray-400 dark:text-neutral-400" : ""}`}>
                {selectedOption ? selectedOption.label : (ins.selectLevel || "Chọn trình độ")}
              </span>
              <ChevronDown className={`w-4 h-4 text-gray-400 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          </EscapeSyncedTrigger>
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
  const nativeSelect = useEscapeRestoreFocus()
  const { data: languagesData } = useGetInstructorLanguagesQuery()
  const languagesList = useMemo(() => toList(languagesData), [languagesData])
  const languageOptions = useMemo(
    () => languagesList.map((item) => item.name || item.Name),
    [languagesList],
  )

  return (
    <FluentCard className={`${SETTINGS_CARD_CLASS} gap-6 !justify-start h-full min-h-[365px]`}>
      <h2 className="text-xl font-bold text-gray-900 dark:text-white">
        {ins.languageTeach || "Ngôn ngữ giảng dạy"}
      </h2>

      <div className="flex flex-col gap-5">
        <div id="field-languagesTeach" className="flex flex-col gap-2">
          <label
            id="instructor-teaching-languages-label"
            htmlFor="instructor-teaching-languages"
            className="text-sm font-semibold text-gray-800 dark:text-neutral-200"
          >
            {ins.chooseLanguage || "Chọn ngôn ngữ bạn sẽ dạy"}
          </label>
          <LanguageMultiSelect
            id="instructor-teaching-languages"
            ariaLabelledBy="instructor-teaching-languages-label"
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
            <p className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.yourLevel || "Trình độ của bạn"}
            </p>
            <div className="grid grid-cols-1 gap-3">
              {formData.languagesTeach.map((item, index) => {
                const match = languagesList.find(
                  (l) => (l.name || l.Name) === item.language,
                )
                const languageId = match ? (match.id ?? match.Id) : undefined
                const languageSlug =
                  String(item.language || "")
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "") || index
                const levelId = `instructor-language-level-${languageSlug}`

                return (
                  <div key={item.language} className="flex flex-col gap-2 rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#202020] p-3">
                    <label
                      htmlFor={levelId}
                      className="text-sm font-semibold text-gray-800 dark:text-white truncate"
                    >
                      {getLocalizedLanguageLabel(t, item.language)}
                    </label>
                    <LanguageLevelDropdown
                      id={levelId}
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
          <label htmlFor="instructor-native-language" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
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
              <EscapeSyncedTrigger
                isOpen={isOpen}
                toggle={toggle}
                isOpenRef={nativeSelect.isOpenRef}
                toggleRef={nativeSelect.toggleRef}
              >
                <button
                  ref={nativeSelect.triggerRef}
                  type="button"
                  id="instructor-native-language"
                  onClick={toggle}
                  disabled={readOnly}
                  aria-haspopup="listbox"
                  aria-expanded={isOpen}
                  className={`${SETTINGS_INPUT_BASE} flex items-center justify-between gap-2 pr-2 text-left hover:bg-gray-50 dark:hover:bg-[#2C2C2C] ${errors.nativeLanguage ? "!border-red-500" : ""}`}
                >
                  <span className={`flex-1 text-left text-base sm:text-sm truncate min-w-0 ${!selectedOption ? "text-gray-400 dark:text-neutral-400" : ""}`}>
                    {selectedOption ? selectedOption.label : (ins.selectNativeLanguage || "Chọn ngôn ngữ mẹ đẻ")}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-gray-400 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
              </EscapeSyncedTrigger>
            )}
          />
          {errors.nativeLanguage && <p className="text-xs text-red-500 mt-1">{errors.nativeLanguage}</p>}
        </div>
      </div>
    </FluentCard>
  )
}

export default InstructorLanguages

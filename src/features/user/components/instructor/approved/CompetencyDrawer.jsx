import React, { useState, useEffect } from "react"
import {
  Plus,
  Trash2,
  GraduationCap,
  Briefcase,
  Award,
  Lightbulb,
  X,
} from "lucide-react"
import ProfileDrawer from "@/features/user/components/instructor/ProfileDrawer"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { useUpdateInstructorCompetencyMutation } from "@/store/api/instructorApi"
import { toast } from "@/shared/utils/toastBridge"
import { parseApiError } from "@/shared/utils/apiError"
import {
  withClientKeys,
  buildEmptyCertificate,
  buildEmptyEducation,
  buildEmptyExperience,
  buildCompetencyPayload,
} from "./competencyFormUtils"

const fieldClass =
  "w-full min-h-[44px] sm:min-h-[40px] h-10 px-3 rounded-lg border border-slate-200 dark:border-[#3F3F3F] bg-white dark:bg-[#272727] text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#475467] dark:focus:border-neutral-300 focus:ring-2 focus:ring-[#990011]/20 dark:focus:ring-red-400/25"
const textareaClass = `${fieldClass} h-auto py-2.5 resize-none`
const sectionClass = "flex flex-col gap-3 pt-4 border-t border-slate-100 dark:border-[#2E2E2E]"
const sectionHeaderClass = "flex flex-wrap items-center justify-between gap-2"
const sectionLabelClass = "flex items-center gap-2"
const sectionTitleClass =
  "text-xs font-bold text-slate-800 dark:text-neutral-200 uppercase tracking-wider"
const addButtonClass =
  "inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1 text-xs font-bold text-[#990011] dark:text-red-400 hover:underline cursor-pointer"
const deleteButtonClass =
  "absolute right-1.5 top-1.5 flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-md text-slate-400 dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
const emptyStateClass =
  "p-4 rounded-xl bg-slate-50 dark:bg-[#242424] border border-dashed border-slate-300 dark:border-neutral-600 text-center text-sm text-slate-600 dark:text-neutral-300"
const itemCardClass =
  "p-4 rounded-xl bg-slate-50 dark:bg-[#202020] border border-slate-200 dark:border-[#333333] flex flex-col gap-3 relative"
const gridClass = "grid grid-cols-1 sm:grid-cols-2 gap-3 pr-12"

/**
 * Competency profile edit drawer (Ticket 10)
 */
const CompetencyDrawer = ({ open, onClose, competencyData, t }) => {
  const ins = t.profile?.instructor || {}
  const [updateCompetency, { isLoading: isSubmitting }] =
    useUpdateInstructorCompetencyMutation()

  // ─── Form State ───
  const [headline, setHeadline] = useState("")
  const [teachingMotto, setTeachingMotto] = useState("")
  const [education, setEducation] = useState([])
  const [experience, setExperience] = useState([])
  const [certificates, setCertificates] = useState([])
  const [methodTags, setMethodTags] = useState([])
  const [tagInput, setTagInput] = useState("")
  const [methodDescription, setMethodDescription] = useState("")

  // Load initial values from competencyData
  useEffect(() => {
    if (!open) return
    const comp = competencyData?.data || competencyData || {}
    setHeadline(comp.headline || "")
    setTeachingMotto(comp.teachingMotto || "")
    setEducation(withClientKeys(comp.education))
    setExperience(withClientKeys(comp.experience))
    setCertificates(withClientKeys(comp.certificates))
    setMethodTags(
      Array.isArray(comp.teachingMethods?.tags)
        ? [...comp.teachingMethods.tags]
        : []
    )
    setMethodDescription(comp.teachingMethods?.description || "")
    setTagInput("")
  }, [open, competencyData])

  // ─── Education Handlers ───
  const handleAddEducation = () => {
    setEducation((prev) => [...prev, buildEmptyEducation()])
  }
  const handleUpdateEducation = (index, field, value) => {
    setEducation((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    )
  }
  const handleRemoveEducation = (index) => {
    setEducation((prev) => prev.filter((_, i) => i !== index))
  }

  // ─── Experience Handlers ───
  const handleAddExperience = () => {
    setExperience((prev) => [...prev, buildEmptyExperience()])
  }
  const handleUpdateExperience = (index, field, value) => {
    setExperience((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    )
  }
  const handleRemoveExperience = (index) => {
    setExperience((prev) => prev.filter((_, i) => i !== index))
  }

  // ─── Certificates Handlers ───
  const handleAddCertificate = () => {
    setCertificates((prev) => [...prev, buildEmptyCertificate()])
  }
  const handleUpdateCertificate = (index, field, value) => {
    setCertificates((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    )
  }
  const handleRemoveCertificate = (index) => {
    setCertificates((prev) => prev.filter((_, i) => i !== index))
  }

  // ─── Method Tags Handlers ───
  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (!trimmed) return
    if (!methodTags.includes(trimmed)) {
      setMethodTags((prev) => [...prev, trimmed])
    }
    setTagInput("")
  }
  const handleTagKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault()
      handleAddTag()
    }
  }
  const handleRemoveTag = (tagToRemove) => {
    setMethodTags((prev) => prev.filter((tag) => tag !== tagToRemove))
  }

  // ─── Save Changes ───
  const handleSubmit = async () => {
    const payload = buildCompetencyPayload({
      headline,
      teachingMotto,
      education,
      experience,
      certificates,
      teachingMethods:
        methodTags.length > 0 || methodDescription.trim()
          ? { tags: methodTags, description: methodDescription }
          : null,
    })

    try {
      await updateCompetency(payload).unwrap()
      toast.success(ins.competencySaveSuccess)
      onClose()
    } catch (err) {
      const { message } = parseApiError(err)
      toast.error(message || ins.competencySaveError)
    }
  }

  return (
    <ProfileDrawer
      open={open}
      onClose={onClose}
      title={ins.editCompetencyProfile}
      primaryLabel={isSubmitting ? ins.saving : ins.saveChanges}
      onPrimary={handleSubmit}
      primaryDisabled={isSubmitting}
      secondaryLabel={ins.cancel}
      onSecondary={onClose}
      widthClassName="w-full sm:w-[min(672px,100vw)]"
    >
      <div className="flex flex-col gap-6 py-2">
        {/* 1. Headline */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="competency-headline"
            className="text-sm font-medium text-[#344054] dark:text-neutral-200"
          >
            {ins.headlineLabel}
          </label>
          <TextInput
            id="competency-headline"
            value={headline}
            onChange={(event) => setHeadline(event.target.value)}
            maxLength={250}
            placeholder={ins.competencyHeadlinePlaceholder}
            focusVariant="settings"
          />
          <span className="text-[11px] text-slate-400 dark:text-neutral-500 text-right">
            {headline.length}/250
          </span>
        </div>

        {/* 2. Teaching motto */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="competency-motto"
            className="text-sm font-medium text-[#344054] dark:text-neutral-200"
          >
            {ins.teachingMottoLabel}
          </label>
          <TextInput
            id="competency-motto"
            multiline
            value={teachingMotto}
            onChange={(event) => setTeachingMotto(event.target.value)}
            maxLength={1000}
            placeholder={ins.competencyMottoPlaceholder}
            focusVariant="settings"
            className="!min-h-[92px]"
          />
          <span className="text-[11px] text-slate-400 dark:text-neutral-500 text-right">
            {teachingMotto.length}/1000
          </span>
        </div>

        {/* 3. Certificates repeater */}
        <div
          className={sectionClass}
          role="group"
          aria-labelledby="competency-certificates-heading"
        >
          <div className={sectionHeaderClass}>
            <div className={sectionLabelClass}>
              <Award size={16} className="text-amber-500" />
              <h4 id="competency-certificates-heading" className={sectionTitleClass}>
                {ins.certificatesLabel}
              </h4>
            </div>
            <button
              type="button"
              onClick={handleAddCertificate}
              className={addButtonClass}
            >
              <Plus size={14} />
              <span>{ins.addCertificate}</span>
            </button>
          </div>

          {certificates.length === 0 ? (
            <div className={emptyStateClass}>{ins.competencyCertsEmpty}</div>
          ) : (
            <div className="flex flex-col gap-3">
              {certificates.map((cert, index) => (
                <div key={cert._clientKey} className={itemCardClass}>
                  <button
                    type="button"
                    onClick={() => handleRemoveCertificate(index)}
                    className={deleteButtonClass}
                    title={ins.deleteItem}
                    aria-label={ins.deleteItem}
                  >
                    <Trash2 size={15} />
                  </button>

                  <div className={gridClass}>
                    <input
                      id={`competency-cert-name-${cert._clientKey}`}
                      type="text"
                      placeholder={ins.competencyCertNamePlaceholder}
                      value={cert.name}
                      onChange={(event) =>
                        handleUpdateCertificate(index, "name", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-cert-score-${cert._clientKey}`}
                      type="text"
                      placeholder={ins.competencyCertScoreDetailsPlaceholder}
                      value={cert.scoreDetails || ""}
                      onChange={(event) =>
                        handleUpdateCertificate(index, "scoreDetails", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-cert-issuer-${cert._clientKey}`}
                      type="text"
                      placeholder={ins.competencyIssuerPlaceholder}
                      value={cert.issuedBy || ""}
                      onChange={(event) =>
                        handleUpdateCertificate(index, "issuedBy", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-cert-year-${cert._clientKey}`}
                      type="text"
                      placeholder={ins.competencyYearPlaceholder}
                      value={cert.issuedYear || ""}
                      onChange={(event) =>
                        handleUpdateCertificate(index, "issuedYear", event.target.value)
                      }
                      className={fieldClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Education repeater */}
        <div
          className={sectionClass}
          role="group"
          aria-labelledby="competency-education-heading"
        >
          <div className={sectionHeaderClass}>
            <div className={sectionLabelClass}>
              <GraduationCap size={16} className="text-blue-600" />
              <h4 id="competency-education-heading" className={sectionTitleClass}>
                {ins.educationLabel}
              </h4>
            </div>
            <button
              type="button"
              onClick={handleAddEducation}
              className={addButtonClass}
            >
              <Plus size={14} />
              <span>{ins.addEducation}</span>
            </button>
          </div>

          {education.length === 0 ? (
            <div className={emptyStateClass}>{ins.competencyEducationEmpty}</div>
          ) : (
            <div className="flex flex-col gap-3">
              {education.map((edu, index) => (
                <div key={edu._clientKey} className={itemCardClass}>
                  <button
                    type="button"
                    onClick={() => handleRemoveEducation(index)}
                    className={deleteButtonClass}
                    title={ins.deleteItem}
                    aria-label={ins.deleteItem}
                  >
                    <Trash2 size={15} />
                  </button>

                  <div className={gridClass}>
                    <input
                      id={`competency-edu-school-${edu._clientKey}`}
                      type="text"
                      placeholder={ins.competencySchoolPlaceholder}
                      value={edu.school}
                      onChange={(event) =>
                        handleUpdateEducation(index, "school", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-edu-major-${edu._clientKey}`}
                      type="text"
                      placeholder={ins.competencyDegreePlaceholder}
                      value={edu.major || ""}
                      onChange={(event) =>
                        handleUpdateEducation(index, "major", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-edu-period-${edu._clientKey}`}
                      type="text"
                      placeholder={ins.competencyYearPlaceholder}
                      value={edu.period || ""}
                      onChange={(event) =>
                        handleUpdateEducation(index, "period", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-edu-grade-${edu._clientKey}`}
                      type="text"
                      placeholder={ins.competencyEduGradePlaceholder}
                      value={edu.degreeGrade || ""}
                      onChange={(event) =>
                        handleUpdateEducation(index, "degreeGrade", event.target.value)
                      }
                      className={fieldClass}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. Experience repeater */}
        <div
          className={sectionClass}
          role="group"
          aria-labelledby="competency-experience-heading"
        >
          <div className={sectionHeaderClass}>
            <div className={sectionLabelClass}>
              <Briefcase size={16} className="text-emerald-600" />
              <h4 id="competency-experience-heading" className={sectionTitleClass}>
                {ins.experienceLabel}
              </h4>
            </div>
            <button
              type="button"
              onClick={handleAddExperience}
              className={addButtonClass}
            >
              <Plus size={14} />
              <span>{ins.addExperience}</span>
            </button>
          </div>

          {experience.length === 0 ? (
            <div className={emptyStateClass}>{ins.competencyExperienceEmpty}</div>
          ) : (
            <div className="flex flex-col gap-3">
              {experience.map((exp, index) => (
                <div key={exp._clientKey} className={itemCardClass}>
                  <button
                    type="button"
                    onClick={() => handleRemoveExperience(index)}
                    className={deleteButtonClass}
                    title={ins.deleteItem}
                    aria-label={ins.deleteItem}
                  >
                    <Trash2 size={15} />
                  </button>

                  <div className={gridClass}>
                    <input
                      id={`competency-exp-role-${exp._clientKey}`}
                      type="text"
                      placeholder={ins.competencyRolePlaceholder}
                      value={exp.role || ""}
                      onChange={(event) =>
                        handleUpdateExperience(index, "role", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-exp-org-${exp._clientKey}`}
                      type="text"
                      placeholder={ins.competencyOrganizationPlaceholder}
                      value={exp.organization || ""}
                      onChange={(event) =>
                        handleUpdateExperience(index, "organization", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-exp-period-${exp._clientKey}`}
                      type="text"
                      placeholder={`${ins.competencyStartYearPlaceholder} – ${ins.competencyEndYearPlaceholder}`}
                      value={exp.period || ""}
                      onChange={(event) =>
                        handleUpdateExperience(index, "period", event.target.value)
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-exp-years-${exp._clientKey}`}
                      type="number"
                      placeholder={ins.competencyExpYearsPlaceholder}
                      value={exp.yearsCount ?? ""}
                      onChange={(event) =>
                        handleUpdateExperience(
                          index,
                          "yearsCount",
                          event.target.value ? Number(event.target.value) : undefined
                        )
                      }
                      className={fieldClass}
                    />
                    <input
                      id={`competency-exp-location-${exp._clientKey}`}
                      type="text"
                      placeholder={ins.competencyExpLocationPlaceholder}
                      value={exp.location || ""}
                      onChange={(event) =>
                        handleUpdateExperience(index, "location", event.target.value)
                      }
                      className={`${fieldClass} sm:col-span-2`}
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none text-sm font-medium text-slate-700 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={Boolean(exp.isCurrent)}
                      onChange={(event) =>
                        handleUpdateExperience(index, "isCurrent", event.target.checked)
                      }
                      className="rounded text-[#990011] focus:ring-[#990011]"
                    />
                    <span>{ins.currentlyWorkingHere}</span>
                  </label>

                  <textarea
                    id={`competency-exp-desc-${exp._clientKey}`}
                    rows={2}
                    placeholder={ins.competencyExpDescriptionPlaceholder}
                    value={exp.description || ""}
                    onChange={(event) =>
                      handleUpdateExperience(index, "description", event.target.value)
                    }
                    className={textareaClass}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 6. Teaching methods */}
        <div
          className={sectionClass}
          role="group"
          aria-labelledby="competency-methods-heading"
        >
          <div className={sectionLabelClass}>
            <Lightbulb size={16} className="text-amber-500" />
            <label
              id="competency-methods-heading"
              htmlFor="competency-method-tag"
              className={sectionTitleClass}
            >
              {ins.teachingMethodsLabel}
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <input
                id="competency-method-tag"
                type="text"
                placeholder={ins.competencyMethodsPlaceholder}
                value={tagInput}
                onChange={(event) => setTagInput(event.target.value)}
                onKeyDown={handleTagKeyDown}
                className={`${fieldClass} min-w-0 flex-1`}
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="px-3.5 min-h-[44px] sm:min-h-[40px] rounded-lg bg-slate-800 dark:bg-[#333333] text-white text-xs font-bold hover:bg-slate-900 dark:hover:bg-[#444444] transition-colors cursor-pointer"
              >
                {ins.addItem}
              </button>
            </div>

            {methodTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {methodTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 text-xs font-bold border border-red-100 dark:border-rose-900/40"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="inline-flex min-h-[44px] min-w-[32px] sm:min-h-[40px] items-center justify-center hover:text-red-800 dark:hover:text-red-300 cursor-pointer"
                      aria-label={ins.deleteItem}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <textarea
            id="competency-method-description"
            rows={4}
            placeholder={ins.competencyMethodsDescriptionPlaceholder}
            value={methodDescription}
            onChange={(event) => setMethodDescription(event.target.value)}
            className={`${textareaClass} p-3`}
          />
        </div>
      </div>
    </ProfileDrawer>
  )
}

export default CompetencyDrawer

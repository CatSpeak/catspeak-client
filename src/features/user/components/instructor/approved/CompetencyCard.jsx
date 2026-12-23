import React from "react"
import {
  Pencil,
  Award,
  GraduationCap,
  Briefcase,
  Sparkles,
} from "lucide-react"
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens"

/**
 * Card hiển thị tổng quan Hồ sơ Năng lực của Giáo viên trong trang Settings (Ticket 10)
 */
const CompetencyCard = ({ competencyData, t, onEdit }) => {
  const ins = t.profile?.instructor || {}
  const comp = competencyData?.data || competencyData || {}

  const teachingMotto = comp.teachingMotto
  const educationCount = Array.isArray(comp.education)
    ? comp.education.length
    : 0
  const experienceCount = Array.isArray(comp.experience)
    ? comp.experience.length
    : 0
  const certsCount = Array.isArray(comp.certificates)
    ? comp.certificates.length
    : 0
  const methodTags = Array.isArray(comp.teachingMethods?.tags)
    ? comp.teachingMethods.tags
    : []

  return (
    <div className={`${SETTINGS_CARD_CLASS} p-5 sm:p-6 flex flex-col gap-5`}>
      {/* ─── Card Header: Title + Edit Button ─── */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#2E2E2E]">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 flex items-center justify-center shrink-0">
            <Sparkles size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight break-words">
              {ins.competencyProfileTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5 break-words">
              {ins.competencyProfileSubtitle || ins.competencyDrawerSubtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-center">
          {/* Edit Button */}
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-[7px] border border-[#990011] dark:border-red-400 px-3 text-xs font-semibold text-[#990011] dark:text-red-400 transition-colors hover:bg-[#990011]/5 dark:hover:bg-red-950/30 active:bg-[#990011]/10 shadow-2xs cursor-pointer"
          >
            <Pencil size={14} className="shrink-0" />
            <span className="whitespace-nowrap">{ins.edit}</span>
          </button>
        </div>
      </div>

      {/* ─── Summary Content ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5 pt-1">
        {/* Row 1 Left: Headline */}
        <div className="flex flex-col">
          <div className="text-xs font-bold text-slate-700 dark:text-neutral-300 uppercase tracking-wide">
            {ins.headlineLabel}
          </div>
          <div className="mt-1.5">
            {comp.headline ? (
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {comp.headline}
              </span>
            ) : (
              <span className="text-xs text-slate-400 dark:text-neutral-500 italic">
                {ins.notSet}
              </span>
            )}
          </div>
        </div>

        {/* Row 1 Right: Counts of Credentials */}
        <div className="flex flex-col">
          <div className="text-xs font-bold text-slate-700 dark:text-neutral-300 uppercase tracking-wide">
            {ins.credentialsSummary}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-100 dark:border-blue-900/40">
              <GraduationCap size={13} />
              <span>
                {(ins.educationCount || "{count} education").replace(
                  "{count}",
                  educationCount,
                )}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-100 dark:border-emerald-900/40">
              <Briefcase size={13} />
              <span>
                {(ins.experienceCount || "{count} experience").replace(
                  "{count}",
                  experienceCount,
                )}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-xs font-bold border border-amber-100 dark:border-amber-900/40">
              <Award size={13} />
              <span>
                {(ins.certsCount || "{count} certificates").replace(
                  "{count}",
                  certsCount,
                )}
              </span>
            </span>
          </div>
        </div>

        {/* Row 2 Left: Teaching Motto */}
        <div className="flex flex-col">
          <div className="text-xs font-bold text-slate-700 dark:text-neutral-300 uppercase tracking-wide">
            {ins.teachingMottoLabel}
          </div>
          <div className="mt-1.5">
            {teachingMotto ? (
              <div className="text-sm text-slate-800 dark:text-neutral-200 leading-relaxed italic">
                "{teachingMotto}"
              </div>
            ) : (
              <div className="text-xs text-slate-400 dark:text-neutral-500 italic">
                {ins.teachingMottoEmpty}
              </div>
            )}
          </div>
        </div>

        {/* Row 2 Right: Teaching Methods Tags */}
        <div className="flex flex-col">
          <div className="text-xs font-bold text-slate-700 dark:text-neutral-300 uppercase tracking-wide">
            {ins.teachingMethodsLabel}
          </div>
          <div className="mt-1.5">
            {methodTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {methodTags.map((tag, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-0.5 rounded-md bg-red-50 dark:bg-rose-950/40 text-[#990011] dark:text-red-400 text-xs font-bold border border-red-100/80 dark:border-rose-900/40"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-xs text-slate-400 dark:text-neutral-500 italic">
                {ins.teachingMethodsEmpty}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default CompetencyCard

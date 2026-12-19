import React from "react"
import {
  Award,
  ChevronUp,
  GraduationCap,
  MapPin,
  Quote,
} from "lucide-react"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useGetExploreTeacherCompetencyQuery } from "@/store/api/exploreTeachersApi"

const TeacherCompetencyCollapse = ({
  slugOrId,
  isOpen,
  hasOpened,
  onCollapse,
  t,
}) => {
  const { formatDate } = useTimezone()

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useGetExploreTeacherCompetencyQuery(slugOrId, {
    skip: !slugOrId || !hasOpened,
  })

  const competency = response?.data ?? response ?? null

  const teachingMotto = (competency?.teachingMotto || "").trim()
  const certificates = Array.isArray(competency?.certificates)
    ? competency.certificates
    : []
  const education = Array.isArray(competency?.education)
    ? competency.education
    : []
  const experience = Array.isArray(competency?.experience)
    ? competency.experience
    : []
  const teachingMethods = competency?.teachingMethods
  const methodTags = Array.isArray(teachingMethods?.tags)
    ? teachingMethods.tags.filter(Boolean)
    : []
  const methodDescription = (teachingMethods?.description || "").trim()
  const hasTeachingMethods = methodTags.length > 0 || Boolean(methodDescription)

  const hasAnyCompetencyContent =
    Boolean(teachingMotto) ||
    certificates.length > 0 ||
    education.length > 0 ||
    experience.length > 0 ||
    hasTeachingMethods

  const lastUpdatedDisplay = competency?.lastUpdatedAt
    ? formatDate(competency.lastUpdatedAt)
    : null

  const yearsUnit = t?.profile?.teacherProfile?.yearsUnit || "năm"

  return (
    <div
      id="teacher-competency-collapse"
      role="region"
      aria-hidden={!isOpen}
      className={`grid transition-all duration-300 ease-in-out ${
        isOpen
          ? "mt-1 grid-rows-[1fr] border-t border-slate-100 pt-4 opacity-100 dark:border-[#2E2E2E]"
          : "pointer-events-none mt-0 grid-rows-[0fr] border-t-0 pt-0 opacity-0"
      }`}
    >
      <div className="min-h-0 overflow-hidden">
        {hasOpened && (
          <div className="flex flex-col gap-5">
            {isLoading && !competency ? (
              <div
                data-testid="competency-loading"
                className="flex animate-pulse flex-col gap-3"
              >
                <div className="h-16 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                <div className="h-24 rounded-xl bg-slate-100 dark:bg-[#222222]" />
                <div className="h-24 rounded-xl bg-slate-100 dark:bg-[#222222]" />
              </div>
            ) : isError && !competency ? (
              <div className="flex flex-col items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-5 text-center dark:bg-[#222222]">
                <p className="text-xs font-medium text-slate-600 dark:text-gray-300">
                  {t?.profile?.teacherProfile?.loadError ||
                    "Không thể tải dữ liệu. Vui lòng thử lại."}
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#1A1A1A] dark:text-gray-200 dark:hover:bg-[#2A2A2A]"
                >
                  {t?.profile?.teacherProfile?.retry || "Thử lại"}
                </button>
              </div>
            ) : !hasAnyCompetencyContent ? (
              <p className="rounded-xl bg-slate-50 px-4 py-5 text-center text-sm text-slate-500 dark:bg-[#222222] dark:text-gray-400">
                {t?.profile?.teacherProfile?.noCompetency ||
                  "Chưa cập nhật hồ sơ năng lực chi tiết."}
              </p>
            ) : (
              <>
                {/* 1. Teaching Motto */}
                {teachingMotto && (
                  <div className="relative overflow-hidden rounded-xl border border-red-100/80 bg-gradient-to-r from-red-50/70 via-amber-50/40 to-slate-50 p-4 dark:border-red-900/40 dark:from-red-950/30 dark:via-amber-950/20 dark:to-[#222222]">
                    <Quote
                      size={40}
                      className="pointer-events-none absolute -bottom-2 -right-2 text-[#990011]/10 dark:text-[#FF6B6B]/10"
                    />
                    <div className="relative z-10 flex flex-col gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#990011] dark:text-[#FF6B6B]">
                        {t?.courses?.teachingMottoTitle || "Triết lý giảng dạy"}
                      </span>
                      <blockquote className="text-sm font-bold italic leading-snug text-slate-900 dark:text-white sm:text-base">
                        &ldquo;{teachingMotto}&rdquo;
                      </blockquote>
                    </div>
                  </div>
                )}

                {/* 2. Certificates & Credentials */}
                {certificates.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t?.courses?.certificatesCredentials ||
                          "Chứng chỉ & Bằng cấp"}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {certificates.map((cert, index) => (
                        <div
                          key={index}
                          className="flex flex-col gap-1.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 transition-colors hover:border-slate-200 dark:border-[#333333] dark:bg-[#222222] dark:hover:border-slate-700"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Award
                                size={16}
                                className="shrink-0 text-amber-500"
                              />
                              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {cert.name}
                              </h4>
                            </div>
                            {cert.issuedYear && (
                              <span className="shrink-0 text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                                {cert.issuedYear}
                              </span>
                            )}
                          </div>

                          {cert.scoreDetails && (
                            <div className="rounded-md border border-slate-100 bg-white/80 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-gray-200">
                              {cert.scoreDetails}
                            </div>
                          )}

                          {cert.issuedBy && (
                            <div className="text-[11px] font-medium text-slate-500 dark:text-gray-400">
                              {(
                                t?.profile?.teacherProfile?.issuedBy ||
                                "Cấp bởi: {{issuer}}"
                              ).replace("{{issuer}}", cert.issuedBy)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Education */}
                {education.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t?.courses?.educationTitle || "Học vấn"}
                      </h3>
                    </div>

                    <div className="flex flex-col gap-3">
                      {education.map((edu, index) => (
                        <div
                          key={index}
                          className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 dark:border-[#333333] dark:bg-[#222222]"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                            <GraduationCap size={18} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {edu.school}
                              </h4>
                              {edu.period && (
                                <span className="text-xs font-medium text-slate-600 dark:text-neutral-300">
                                  {(
                                    t?.profile?.teacherProfile?.academicPeriod ||
                                    "Niên khóa: {{period}}"
                                  ).replace("{{period}}", edu.period)}
                                </span>
                              )}
                            </div>

                            {edu.major && (
                              <div className="mt-0.5 text-xs font-medium text-slate-700 dark:text-gray-300">
                                {edu.major}
                              </div>
                            )}

                            {edu.degreeGrade && (
                              <div className="mt-1.5 inline-block rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                {edu.degreeGrade}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Teaching Experience Timeline */}
                {experience.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t?.courses?.teachingExpTitle ||
                          "Kinh nghiệm giảng dạy"}
                      </h3>
                    </div>

                    <div className="relative ml-1.5 space-y-5 border-l-2 border-slate-100 pl-5 dark:border-[#3F3F3F] sm:pl-6">
                      {experience.map((exp, index) => {
                        const isCurrent =
                          exp.isCurrent ||
                          (exp.period && /nay|present|hiện/i.test(exp.period))

                        return (
                          <div key={index} className="relative">
                            <span
                              className={`absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white shadow-sm dark:border-[#1A1A1A] sm:-left-[31px] ${
                                isCurrent
                                  ? "bg-emerald-500 ring-4 ring-emerald-100 dark:ring-emerald-950/50"
                                  : "bg-slate-300 dark:bg-gray-600"
                              }`}
                            />

                            <div className="flex flex-col gap-1">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                  {exp.role}
                                  {exp.role && exp.organization ? " · " : ""}
                                  {exp.organization && (
                                    <span className="font-semibold text-slate-600 dark:text-gray-300">
                                      {exp.organization}
                                    </span>
                                  )}
                                </h4>

                                {exp.period && (
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                      isCurrent
                                        ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        : "bg-slate-100 text-slate-600 dark:bg-[#2A2A2A] dark:text-gray-300"
                                    }`}
                                  >
                                    {exp.period}
                                    {exp.yearsCount
                                      ? ` · ${exp.yearsCount} ${yearsUnit}`
                                      : ""}
                                  </span>
                                )}
                              </div>

                              {exp.location && (
                                <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-neutral-300">
                                  <MapPin size={11} />
                                  <span>{exp.location}</span>
                                </div>
                              )}

                              {exp.description && (
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-gray-300">
                                  {exp.description}
                                </p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* 5. Teaching Methods */}
                {hasTeachingMethods && (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#990011] dark:bg-[#FF6B6B]" />
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t?.courses?.teachingMethodsTitle ||
                          "Phương pháp giảng dạy"}
                      </h3>
                    </div>

                    {methodTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {methodTags.map((tag, index) => (
                          <span
                            key={index}
                            className="rounded-lg border border-red-100/80 bg-red-50 px-2.5 py-1 text-xs font-bold text-[#990011] dark:border-red-900/40 dark:bg-red-950/40 dark:text-[#FF6B6B]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {methodDescription && (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-gray-300">
                        {methodDescription}
                      </p>
                    )}
                  </div>
                )}

                {/* Footer: Last Updated + Bottom Collapse shortcut */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-[#2E2E2E]">
                  {lastUpdatedDisplay ? (
                    <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                      {(
                        t?.courses?.lastUpdated ||
                        "Cập nhật lần cuối: {{time}}"
                      ).replace("{{time}}", lastUpdatedDisplay)}
                    </span>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    onClick={onCollapse}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#990011] hover:underline dark:text-[#FF6B6B]"
                  >
                    {t?.profile?.teacherProfile?.collapse || "Thu gọn"}
                    <ChevronUp size={13} />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default TeacherCompetencyCollapse

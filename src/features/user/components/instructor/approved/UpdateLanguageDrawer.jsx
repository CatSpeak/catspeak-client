import React, { useId, useMemo, useState } from "react"
import { isAllowedInstructorLevel } from "../../../utils/instructorLevels"
import { getInstructorLevelLabel } from "../../../utils/instructorLevelLabels"
import { FileText, Info } from "lucide-react"
import ProfileDrawer from "@/features/user/components/instructor/ProfileDrawer"
import {
  useGetInstructorLanguagesQuery,
  useGetInstructorLanguageLevelsQuery,
  useSubmitLanguageRequestMutation,
} from "@/store/api/instructorApi"
import { toast } from "@/shared/utils/toastBridge"
import { parseApiError } from "@/shared/utils/apiError"
import { openAuthenticatedMediaInNewTab } from "@/shared/utils/authenticatedMedia"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"
import { fileNameFromUrl, pick } from "./utils"
import FormSelect from "./FormSelect"
import CertificateField from "./CertificateField"

const REQUEST_TYPE_UPDATE = 1

const toList = (data) => {
  const raw = data?.data ?? data
  return Array.isArray(raw) ? raw : []
}

const SummaryRow = ({ label, value }) => (
  <div className="flex h-12 items-center gap-2">
    <span className="w-[175px] shrink-0 text-[11px] font-medium text-[#667085] dark:text-neutral-400">
      {label}
    </span>
    <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#101828] dark:text-white">
      {value || "—"}
    </span>
  </div>
)

/**
 * "Cập nhật <ngôn ngữ>" drawer: read-only current info, then a new level
 * (excluding the current one) and a new certificate PDF, submitted as an
 * Update request (RequestType 1) for the same approved language.
 */
const UpdateLanguageDrawer = ({
  open,
  onClose,
  language,
  currentLevel,
  currentCredentialUrl,
  t,
}) => {
  const ins = t.profile?.instructor || {}
  const [level, setLevel] = useState("")
  const [certificate, setCertificate] = useState(null)
  const [submitError, setSubmitError] = useState("")
  const levelFieldId = useId()
  const certificateLabelId = useId()

  const { data: languagesData } = useGetInstructorLanguagesQuery(undefined, {
    skip: !open,
  })

  const languageId = useMemo(() => {
    const match = toList(languagesData).find(
      (item) => pick(item, "name", "Name") === language,
    )
    return match ? pick(match, "id", "Id") : undefined
  }, [languagesData, language])

  const { data: levelsData } = useGetInstructorLanguageLevelsQuery(languageId, {
    skip: !open || !languageId,
  })

  const levelOptions = useMemo(
    () =>
      toList(levelsData)
        .map((item) => pick(item, "name", "Name"))
        .filter(
          (name) =>
            isAllowedInstructorLevel(name) &&
            String(name).toLowerCase() !==
              String(currentLevel || "").toLowerCase(),
        )
        .map((name) => ({
          value: name,
          label: getInstructorLevelLabel(name, ins),
        })),
    [levelsData, currentLevel, ins],
  )

  const [submitLanguageRequest, { isLoading }] =
    useSubmitLanguageRequestMutation()

  const differs =
    Boolean(level) &&
    String(level).toLowerCase() !== String(currentLevel || "").toLowerCase()
  const canSubmit = differs && Boolean(certificate) && !isLoading

  const languageLabel = t.courses?.student?.languages?.[language] || language
  const title = (ins.languageUpdateTitle || "Cập nhật {language}").replace(
    "{language}",
    languageLabel,
  )
  const safeCredentialUrl =
    getSafeHttpUrlOrRelative(currentCredentialUrl) || ""
  const credentialName = safeCredentialUrl
    ? fileNameFromUrl(safeCredentialUrl)
    : ""
  const credentialPreviewLabel = (
    ins.credentialPreviewAria || "Preview certificate {name}"
  ).replace("{name}", credentialName)

  const handleSubmit = async () => {
    if (!canSubmit) return
    setSubmitError("")
    const formData = new FormData()
    formData.append("Language", language)
    formData.append("Level", level)
    formData.append("RequestType", String(REQUEST_TYPE_UPDATE))
    formData.append("Certificate", certificate)
    try {
      await submitLanguageRequest(formData).unwrap()
      toast.success(
        ins.languageRequestSubmitted || "Đã gửi yêu cầu cho quản trị viên duyệt.",
      )
      onClose?.()
    } catch (err) {
      const { statusCode } = parseApiError(err)
      setSubmitError(
        statusCode === 409
          ? ins.languageRequestConflict || ""
          : ins.languageRequestError || "",
      )
    }
  }

  return (
    <ProfileDrawer
      open={open}
      onClose={onClose}
      title={title}
      secondaryLabel={ins.contactCancel || "Hủy"}
      onSecondary={onClose}
      primaryLabel={ins.languageRequestSubmit || "Gửi yêu cầu"}
      onPrimary={handleSubmit}
      primaryDisabled={!canSubmit}
    >
      <div className="flex flex-col gap-4">
        <span className="text-sm font-semibold text-[#101828] dark:text-white">
          {ins.idCardCurrentInfo || "Thông tin hiện tại"}
        </span>
        <div className="flex flex-col rounded-lg border border-[#D0D5DD] px-4 py-2 dark:border-[#3F3F3F] dark:bg-[#222222]">
          <SummaryRow
            label={ins.approvedLanguageCol || "Ngôn ngữ"}
            value={languageLabel}
          />
          <div className="h-px w-full bg-[#E4E7EC] dark:bg-[#333333]" />
          <SummaryRow
            label={ins.approvedLevelCol || "Trình độ"}
            value={currentLevel}
          />
          <div className="h-px w-full bg-[#E4E7EC] dark:bg-[#333333]" />
          <div className="flex min-h-12 items-center gap-2">
            <span className="w-[175px] shrink-0 text-[11px] font-medium text-[#667085] dark:text-neutral-400">
              {ins.approvedCredentialCol || "Chứng chỉ"}
            </span>
            {safeCredentialUrl ? (
              <button
                type="button"
                onClick={() =>
                  openAuthenticatedMediaInNewTab(safeCredentialUrl)
                }
                aria-label={credentialPreviewLabel}
                title={credentialName}
                className="inline-flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 rounded-[7px] text-left text-xs font-medium text-[#475467] transition-colors hover:text-[#990011] dark:text-neutral-200 dark:hover:text-red-400 sm:min-h-[40px]"
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 truncate">{credentialName}</span>
              </button>
            ) : (
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#101828] dark:text-white">
                —
              </span>
            )}
          </div>
        </div>

        <span className="text-sm font-semibold text-[#101828] dark:text-white">
          {ins.idCardWantedInfo || "Thông tin muốn cập nhật"}
        </span>
        <div className="flex flex-col gap-2">
          <label
            htmlFor={levelFieldId}
            className="text-xs font-semibold text-[#101828] dark:text-white"
          >
            {ins.languageNewLevelLabel || "Trình độ mới"}
          </label>
          <div id={levelFieldId} className="min-h-[44px] sm:min-h-[40px]">
            <FormSelect
              value={level}
              options={levelOptions}
              onChange={setLevel}
              placeholder={ins.languageLevelPlaceholder || "Chọn trình độ"}
              disabled={isLoading}
            />
          </div>
        </div>

        <div
          className="flex flex-col gap-2"
          role="group"
          aria-labelledby={certificateLabelId}
        >
          <span
            id={certificateLabelId}
            className="text-xs font-semibold text-[#101828] dark:text-white"
          >
            {ins.languageCertificateNewLabel || "Chứng chỉ / Bằng cấp mới"}
          </span>
          <div className="min-h-[44px] sm:min-h-[40px]">
            <CertificateField onChange={setCertificate} t={t} />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-[7px] bg-[#EFF4FF] px-3.5 py-3 dark:bg-blue-950/40 dark:border dark:border-blue-800/60">
          <Info size={18} className="mt-0.5 shrink-0 text-[#2E6FE8] dark:text-blue-400" />
          <span className="text-[10px] leading-4 text-[#667085] dark:text-neutral-300">
            {ins.languageInfoBox ||
              "Thông tin cũ đã được duyệt sẽ tiếp tục được sử dụng cho đến khi yêu cầu cập nhật mới được phê duyệt."}
          </span>
        </div>

        {submitError && (
          <p role="alert" className="text-xs text-red-500 dark:text-red-400">
            {submitError}
          </p>
        )}
      </div>
    </ProfileDrawer>
  )
}

export default UpdateLanguageDrawer

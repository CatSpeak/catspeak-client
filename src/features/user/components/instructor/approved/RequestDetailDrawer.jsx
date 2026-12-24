import React, { useState } from "react"
import {
  ArrowDown,
  Clock,
  Download,
  FileText,
  Info,
  Languages,
} from "lucide-react"
import ProfileDrawer from "@/features/user/components/instructor/ProfileDrawer"
import {
  useDeleteLanguageRequestMutation,
  useGetLanguageRequestDetailQuery,
} from "@/store/api/instructorApi"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { toast } from "@/shared/utils/toastBridge"
import { parseApiError } from "@/shared/utils/apiError"
import { fileNameFromUrl, formatUtcDate, pick, requestStatus } from "./utils"
import { openAuthenticatedMediaInNewTab } from "@/shared/utils/authenticatedMedia"
import { getSafeHttpUrlOrRelative } from "@/shared/utils/safeUrl"

const STATUS_STYLES = {
  Approved: {
    labelKey: "approvedStatusApproved",
    className:
      "bg-[#ECFDF3] text-[#039855] dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  Pending: {
    labelKey: "approvedStatusPending",
    className:
      "bg-[#FFF7E8] text-[#B45309] dark:bg-amber-950/50 dark:text-amber-300",
  },
  Rejected: {
    labelKey: "approvedStatusRejected",
    className:
      "bg-[#FEF3F2] text-[#D92D20] dark:bg-rose-950/50 dark:text-rose-300",
  },
  Cancelled: {
    labelKey: "approvedStatusCancelled",
    className:
      "bg-[#F2F4F7] text-[#475467] dark:bg-[#272727] dark:text-neutral-300",
  },
}

const FileRow = ({ url, ins }) => {
  const safeUrl = getSafeHttpUrlOrRelative(url)
  if (!safeUrl) {
    return (
      <span className="text-xs text-[#98A2B3] dark:text-neutral-500">—</span>
    )
  }
  const name = fileNameFromUrl(safeUrl)
  const previewLabel = (
    ins?.credentialPreviewAria || "Preview certificate {name}"
  ).replace("{name}", name)
  return (
    <div className="flex min-h-[52px] items-center gap-2.5 rounded-[7px] border border-[#D0D5DD] px-2.5 dark:border-[#3F3F3F]">
      <span className="flex h-[30px] w-7 shrink-0 items-center justify-center rounded-[5px] border border-[#D0D5DD] bg-[#FFF1F2] text-[#990011] dark:border-[#3F3F3F] dark:bg-rose-950/50 dark:text-red-400">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </span>
      <span
        className="min-w-0 flex-1 truncate text-xs font-medium text-[#101828] dark:text-white"
        title={name}
      >
        {name}
      </span>
      <button
        type="button"
        onClick={() => openAuthenticatedMediaInNewTab(safeUrl)}
        aria-label={previewLabel}
        title={previewLabel}
        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] text-[#101828] transition-colors hover:text-[#F52235] dark:text-neutral-200 dark:hover:text-rose-400 sm:min-h-[36px] sm:min-w-[36px]"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}

const SectionCard = ({
  levelLabel,
  level,
  credentialLabel,
  credentialUrl,
  ins,
}) => (
  <div className="flex flex-col gap-2.5 rounded-lg border border-[#D0D5DD] px-4 py-3.5 dark:border-[#3F3F3F]">
    <div className="flex items-center gap-3">
      <span className="text-[11px] font-medium text-[#667085] dark:text-neutral-400">
        {levelLabel}
      </span>
      <span className="text-xs font-medium text-[#101828] dark:text-neutral-200">
        {level || "—"}
      </span>
    </div>
    <div className="h-px w-full bg-[#E4E7EC] dark:bg-[#2E2E2E]" />
    <span className="text-[11px] font-medium text-[#667085] dark:text-neutral-400">
      {credentialLabel}
    </span>
    <FileRow url={credentialUrl} ins={ins} />
  </div>
)

/**
 * "Chi tiết yêu cầu cập nhật" drawer: shows the live info vs the requested
 * info for a language update request, and lets the teacher cancel it while it
 * is still pending (soft-delete on the backend).
 */
const RequestDetailDrawer = ({
  open,
  onClose,
  requestId,
  request,
  onDeleted,
  t,
}) => {
  const ins = t.profile?.instructor || {}
  const [confirmOpen, setConfirmOpen] = useState(false)

  const { data: detailData, isLoading } = useGetLanguageRequestDetailQuery(
    requestId,
    { skip: !requestId },
  )

  const [deleteLanguageRequest, { isLoading: isDeleting }] =
    useDeleteLanguageRequestMutation()

  const detail = detailData?.data ?? detailData
  const source = detail || request || null

  const status = requestStatus(source)
  const isPending = status === "Pending"
  const statusConfig = STATUS_STYLES[status] || STATUS_STYLES.Pending

  const language = pick(source, "language", "Language")
  const languageLabel = t.courses?.student?.languages?.[language] || language
  const currentLevel = pick(
    source,
    "previousLevel",
    "PreviousLevel",
    "currentLevel",
    "CurrentLevel",
  )
  const newLevel = pick(source, "level", "Level")
  const currentCredentialUrl = pick(
    source,
    "previousCredentialUrl",
    "PreviousCredentialUrl",
  )
  const newCredentialUrl = pick(source, "credentialUrl", "CredentialUrl")
  const createdAt = pick(source, "createdAt", "CreatedAt")
  const rejectReason = pick(
    source,
    "rejectionReason",
    "RejectionReason",
    "rejectReason",
    "RejectReason",
    "reason",
    "Reason",
  )

  const handleConfirmDelete = async () => {
    if (!requestId) return
    try {
      await deleteLanguageRequest(requestId).unwrap()
      setConfirmOpen(false)
      toast.success(ins.approvedRequestDeleted || "Đã xóa đơn yêu cầu")
      onDeleted?.()
    } catch (err) {
      const { message } = parseApiError(err)
      toast.error(
        message ||
          ins.approvedRequestDeleteError ||
          "Không thể xóa đơn yêu cầu. Vui lòng thử lại.",
      )
    }
  }

  return (
    <>
      <ProfileDrawer
        open={open && !confirmOpen}
        onClose={onClose}
        title={ins.approvedRequestDetailTitle || "Chi tiết yêu cầu cập nhật"}
        secondaryLabel={
          isPending
            ? ins.approvedRequestDelete || "Xóa đơn yêu cầu"
            : undefined
        }
        onSecondary={isPending ? () => setConfirmOpen(true) : undefined}
        secondaryVariant="destructive"
        primaryLabel={ins.approvedRequestClose || "Đóng"}
        onPrimary={onClose}
      >
        <div className="flex flex-col gap-2.5">
          <span
            className={`inline-flex h-[30px] w-fit items-center gap-1.5 rounded-[7px] px-2.5 text-[11px] font-semibold ${statusConfig.className}`}
          >
            {isPending && <Clock size={12} />}
            {ins[statusConfig.labelKey] || status}
          </span>

          <div className="flex items-center gap-2.5">
            <Languages size={18} className="shrink-0 text-[#667085] dark:text-neutral-400" />
            <span className="truncate text-[15px] font-semibold text-[#101828] dark:text-white">
              {languageLabel || "—"}
            </span>
          </div>

          <span className="text-sm font-semibold text-[#101828] dark:text-white">
            {ins.approvedRequestCurrentInfo || "Thông tin hiện tại"}
          </span>
          <SectionCard
            levelLabel={ins.approvedLevelCol || "Trình độ"}
            level={currentLevel}
            credentialLabel={ins.approvedCredentialCol || "Chứng chỉ"}
            credentialUrl={currentCredentialUrl}
            ins={ins}
          />

          <div className="flex h-8 w-full items-center justify-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F2F4F7] text-[#667085] dark:bg-[#272727] dark:text-neutral-400">
              <ArrowDown size={16} />
            </span>
          </div>

          <span className="text-sm font-semibold text-[#101828] dark:text-white">
            {ins.approvedRequestWantedInfo || "Thông tin yêu cầu"}
          </span>
          <SectionCard
            levelLabel={ins.approvedRequestNewLevel || "Trình độ mới"}
            level={newLevel}
            credentialLabel={
              ins.approvedRequestNewCredential || "Chứng chỉ mới"
            }
            credentialUrl={newCredentialUrl}
            ins={ins}
          />

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#101828] dark:text-neutral-300">
              {ins.approvedSentAt || "Ngày gửi"}
            </span>
            <span className="font-medium text-[#101828] dark:text-white">
              {formatUtcDate(createdAt) || "—"}
            </span>
          </div>

          {isLoading && !source && (
            <div className="flex items-center justify-center py-6">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#990011] dark:border-red-400 border-t-transparent" />
            </div>
          )}

          {isPending && (
            <div className="flex items-start gap-2.5 rounded-[7px] bg-[#FFF7E8] px-3.5 py-3 dark:bg-amber-950/30">
              <Info size={18} className="mt-0.5 shrink-0 text-[#B45309] dark:text-amber-400" />
              <span className="text-[10px] leading-4 text-[#B45309] dark:text-amber-300">
                {ins.approvedRequestPendingInfo ||
                  "Yêu cầu của bạn đang chờ quản trị viên xem xét. Thông tin đã được duyệt hiện tại vẫn đang có hiệu lực."}
              </span>
            </div>
          )}

          {status === "Rejected" && rejectReason && (
            <div className="flex flex-col gap-1 rounded-[7px] bg-[#FEF3F2] px-3.5 py-3 dark:bg-rose-950/30">
              <span className="text-[11px] font-semibold text-[#D92D20] dark:text-rose-300">
                {ins.approvedRequestRejectReason ||
                  ins.rejectReason ||
                  "Lý do từ chối"}
              </span>
              <span className="text-xs text-[#D92D20] dark:text-rose-300">
                {rejectReason}
              </span>
            </div>
          )}
        </div>
      </ProfileDrawer>

      <ConfirmationModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title={ins.approvedRequestDeleteTitle || "Xóa đơn yêu cầu"}
        message={
          ins.approvedRequestDeleteMessage ||
          "Bạn có chắc chắn muốn xóa đơn yêu cầu này không? Hành động này không thể hoàn tác."
        }
        cancelText={ins.approvedCancelEdit || "Hủy"}
        confirmText={ins.approvedRequestDeleteConfirm || "Xóa"}
        isPending={isDeleting}
      />
    </>
  )
}

export default RequestDetailDrawer

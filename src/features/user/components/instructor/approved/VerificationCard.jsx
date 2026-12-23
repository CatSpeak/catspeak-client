import React from "react"
import { CreditCard, Landmark, Mail, Phone, Upload, ZoomIn } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens"
import { maskAccountNumber, pick } from "./utils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"

const BADGE_TONES = {
  verified:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  pending:
    "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  neutral:
    "bg-[#F2F4F7] text-[#475467] dark:bg-[#2A2A2A] dark:text-neutral-300",
}

const StatusBadge = ({ tone = "neutral", children }) => (
  <span
    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
      BADGE_TONES[tone] || BADGE_TONES.neutral
    }`}
  >
    {children}
  </span>
)

const Row = ({ icon, label, value, badge, actionLabel, onAction }) => (
  <div className="flex flex-col items-start gap-2 border-b border-[#E4E7EC] dark:border-[#3F3F3F] py-3 pl-1.5 sm:flex-row sm:items-center sm:gap-2.5">
    <div className="flex items-center gap-2.5 sm:w-[205px] sm:shrink-0">
      <span className="flex shrink-0 items-center text-[#101828] dark:text-neutral-300">{icon}</span>
      <span className="text-xs font-medium text-[#101828] dark:text-neutral-300">
        {label}
      </span>
    </div>
    <div className="flex w-full min-w-0 items-center justify-between gap-3 sm:flex-1">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <span className="min-w-0 break-all text-xs text-[#101828] dark:text-neutral-200 sm:break-words">
          {value || "—"}
        </span>
        {badge}
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center rounded-[7px] border border-[#990011] dark:border-red-400 px-3 text-xs font-semibold text-[#990011] dark:text-red-400 transition-colors hover:bg-[#990011]/5 dark:hover:bg-red-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30"
      >
        {actionLabel}
      </button>
    </div>
  </div>
)

const IdImage = ({ label, url, ins, onUpdate, onPreviewImage }) => {
  const { url: resolvedUrl } = useAuthenticatedMediaUrl(url)
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-[11px] text-[#101828] dark:text-neutral-300">{label}</span>
      {resolvedUrl ? (
        <button
          type="button"
          onClick={() =>
            onPreviewImage?.({
              mediaUrl: resolvedUrl || url,
              mediaType: "Image",
              fileName: label,
            })
          }
          aria-label={(ins.idCardZoomAria || "Zoom {side} photo").replace(
            "{side}",
            label,
          )}
          className="group relative flex h-[118px] w-full items-center justify-center overflow-hidden rounded-lg border border-[#E2E2E2] bg-[#F2F4F7] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:border-[#3F3F3F] dark:bg-[#272727]"
        >
          <img
            src={resolvedUrl}
            alt={label}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-md bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <ZoomIn size={14} />
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onUpdate}
          className="flex min-h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#D0D5DD] bg-[#F9FAFB] px-3 py-4 text-center text-xs font-medium text-[#475467] transition-colors hover:border-[#990011] hover:bg-[#990011]/5 hover:text-[#990011] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/40 dark:border-[#3F3F3F] dark:bg-[#222222] dark:text-neutral-300 dark:hover:border-red-400 dark:hover:text-red-300"
        >
          <Upload size={20} aria-hidden="true" />
          <span>{ins.idCardUploadCta || "Click to upload ID card photo"}</span>
        </button>
      )}
    </div>
  )
}

const VerificationCard = ({
  profile,
  bankAccount,
  t,
  onChangeEmail,
  onChangePhone,
  onChangeBank,
  onUpdateIdCard,
  onPreviewImage,
  isEmailVerified = false,
  showIdCardUpdated = false,
}) => {
  const ins = t?.profile?.instructor || {}
  const pi = t?.profile?.personalInfo || t?.personalInfo || {}

  const bankLabel = bankAccount
    ? [bankAccount.bankShortName, maskAccountNumber(bankAccount.accountNumber)]
        .filter(Boolean)
        .join(" ")
    : ""

  const emailBadge = isEmailVerified
    ? { tone: "verified", label: pi.emailVerified || "Verified" }
    : { tone: "pending", label: pi.emailUnverified || "Unverified" }

  const phoneNumber = pick(profile, "phoneNumber", "PhoneNumber")
  const phoneBadge = phoneNumber
    ? { tone: "verified", label: pi.phoneLinked || "Added" }
    : { tone: "neutral", label: pi.phoneNotAdded || "Not added" }

  const idCardFrontUrl = pick(profile, "idCardFrontUrl", "IdCardFrontUrl")
  const idCardBackUrl = pick(profile, "idCardBackUrl", "IdCardBackUrl")
  const isIdCardVerified = Boolean(
    profile?.isIdCardVerified ?? profile?.IsIdCardVerified,
  )

  let bankBadge
  if (!bankAccount) {
    bankBadge = { tone: "neutral", label: pi.bankNotUpdated || "Not updated" }
  } else if (bankAccount.isVerified ?? bankAccount.IsVerified) {
    bankBadge = { tone: "verified", label: pi.bankVerified || "Verified" }
  } else {
    bankBadge = { tone: "pending", label: pi.bankPending || "Pending" }
  }

  let idCardBadge
  if (isIdCardVerified) {
    idCardBadge = { tone: "verified", label: ins.idCardVerified || "Verified" }
  } else if (idCardFrontUrl || idCardBackUrl) {
    idCardBadge = {
      tone: "pending",
      label: ins.idCardPending || "Pending Review",
    }
  } else {
    idCardBadge = {
      tone: "neutral",
      label: ins.idCardNotUpdated || "Not updated",
    }
  }

  return (
    <FluentCard
      rounded="rounded-xl"
      padding="p-5"
      className={`${SETTINGS_CARD_CLASS} !justify-start gap-2`}
    >
      <h2 className="text-base font-semibold text-[#101828] dark:text-white">
        {ins.approvedVerification || "Thông tin cần xác thực"}
      </h2>

      <div className="flex flex-col">
        <Row
          icon={<Mail size={20} />}
          label={ins.email || "Email"}
          value={pick(profile, "email", "Email")}
          badge={<StatusBadge tone={emailBadge.tone}>{emailBadge.label}</StatusBadge>}
          actionLabel={ins.approvedChange || "Thay đổi"}
          onAction={onChangeEmail}
        />
        <Row
          icon={<Phone size={20} />}
          label={ins.phoneNumber || "Số điện thoại"}
          value={phoneNumber}
          badge={<StatusBadge tone={phoneBadge.tone}>{phoneBadge.label}</StatusBadge>}
          actionLabel={ins.approvedChange || "Thay đổi"}
          onAction={onChangePhone}
        />
        <Row
          icon={<Landmark size={20} />}
          label={ins.approvedBankAccount || "Tài khoản ngân hàng"}
          value={bankLabel}
          badge={<StatusBadge tone={bankBadge.tone}>{bankBadge.label}</StatusBadge>}
          actionLabel={
            bankAccount
              ? ins.approvedChange || "Thay đổi"
              : ins.approvedAdd || "Thêm"
          }
          onAction={onChangeBank}
        />
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-[#101828] dark:text-white">
            {ins.idCard || "Căn cước công dân"}
          </span>
          <StatusBadge tone={idCardBadge.tone}>{idCardBadge.label}</StatusBadge>
        </div>
        <div className="flex items-center gap-3">
          {showIdCardUpdated && (
            <span className="text-[11px] text-[#667085] dark:text-neutral-400">
              {ins.idCardUpdatedNote || "Ảnh đã cập nhật"}
            </span>
          )}
          <button
            type="button"
            onClick={onUpdateIdCard}
            className="inline-flex min-h-[44px] sm:min-h-[36px] shrink-0 items-center gap-2 rounded-[7px] border border-[#990011] dark:border-red-400 px-3 text-xs font-semibold text-[#990011] dark:text-red-400 transition-colors hover:bg-[#990011]/5 dark:hover:bg-red-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30"
          >
            <CreditCard size={14} />
            <span>{ins.approvedUpdate || "Cập nhật"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        <IdImage
          label={ins.idFront || "Mặt trước"}
          url={idCardFrontUrl}
          ins={ins}
          onUpdate={onUpdateIdCard}
          onPreviewImage={onPreviewImage}
        />
        <IdImage
          label={ins.idBack || "Mặt sau"}
          url={idCardBackUrl}
          ins={ins}
          onUpdate={onUpdateIdCard}
          onPreviewImage={onPreviewImage}
        />
      </div>
    </FluentCard>
  )
}

export default VerificationCard

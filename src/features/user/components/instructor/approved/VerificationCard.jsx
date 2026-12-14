import React from "react"
import { CreditCard, ImageOff, Landmark, Mail, Phone } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import { maskAccountNumber, pick } from "./utils"
import { useAuthenticatedMediaUrl } from "@/shared/utils/authenticatedMedia"

const Row = ({ icon, label, value, actionLabel, onAction }) => (
  <div className="flex flex-col items-start gap-2 border-b border-[#E4E7EC] dark:border-[#3F3F3F] py-3 pl-1.5 sm:flex-row sm:items-center sm:gap-2.5">
    <div className="flex items-center gap-2.5 sm:w-[205px] sm:shrink-0">
      <span className="flex shrink-0 items-center text-[#101828] dark:text-neutral-300">{icon}</span>
      <span className="text-xs font-medium text-[#101828] dark:text-neutral-300">
        {label}
      </span>
    </div>
    <div className="flex w-full min-w-0 items-center justify-between gap-3 sm:flex-1">
      <span className="min-w-0 flex-1 break-all text-xs text-[#101828] dark:text-neutral-200 sm:break-words">
        {value || "—"}
      </span>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex h-8 shrink-0 items-center rounded-[7px] border border-[#990011] dark:border-red-400 px-3 text-xs font-semibold text-[#990011] dark:text-red-400 transition-colors hover:bg-[#990011]/5 dark:hover:bg-red-950/30"
      >
        {actionLabel}
      </button>
    </div>
  </div>
)

const IdImage = ({ label, url }) => {
  const { url: resolvedUrl } = useAuthenticatedMediaUrl(url)
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-[11px] text-[#101828] dark:text-neutral-300">{label}</span>
      <div className="flex h-[118px] w-full items-center justify-center overflow-hidden rounded-lg border border-[#E2E2E2] dark:border-[#3F3F3F] bg-[#F2F4F7] dark:bg-[#272727]">
        {resolvedUrl ? (
          <img
            src={resolvedUrl}
            alt={label}
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageOff size={28} className="text-[#98A2B3] dark:text-neutral-500" />
        )}
      </div>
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
  showIdCardUpdated = false,
}) => {
  const ins = t.profile?.instructor || {}

  const bankLabel = bankAccount
    ? [
        bankAccount.bankShortName,
        maskAccountNumber(
          bankAccount.accountNumberMasked ||
            bankAccount.maskedAccountNumber ||
            bankAccount.accountNumber,
        ),
      ]
        .filter(Boolean)
        .join(" ")
    : ""

  return (
    <FluentCard
      rounded="rounded-[10px]"
      padding="p-5"
      className="!justify-start gap-2"
    >
      <h2 className="text-base font-semibold text-[#101828] dark:text-white">
        {ins.approvedVerification || "Thông tin cần xác thực"}
      </h2>

      <div className="flex flex-col">
        <Row
          icon={<Mail size={20} />}
          label={ins.email || "Email"}
          value={pick(profile, "email", "Email")}
          actionLabel={ins.approvedChange || "Thay đổi"}
          onAction={onChangeEmail}
        />
        <Row
          icon={<Phone size={20} />}
          label={ins.phoneNumber || "Số điện thoại"}
          value={pick(profile, "phoneNumber", "PhoneNumber")}
          actionLabel={ins.approvedChange || "Thay đổi"}
          onAction={onChangePhone}
        />
        <Row
          icon={<Landmark size={20} />}
          label={ins.approvedBankAccount || "Tài khoản ngân hàng"}
          value={bankLabel}
          actionLabel={
            bankAccount
              ? ins.approvedChange || "Thay đổi"
              : ins.approvedAdd || "Thêm"
          }
          onAction={onChangeBank}
        />
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] font-semibold text-[#101828] dark:text-white">
          {ins.idCard || "Căn cước công dân"}
        </span>
        <div className="flex items-center gap-3">
          {showIdCardUpdated && (
            <span className="text-[11px] text-[#667085] dark:text-neutral-400">
              {ins.idCardUpdatedNote || "Ảnh đã cập nhật"}
            </span>
          )}
          <button
            type="button"
            onClick={onUpdateIdCard}
            className="inline-flex h-8 shrink-0 items-center gap-2 rounded-[7px] border border-[#990011] dark:border-red-400 px-3 text-xs font-semibold text-[#990011] dark:text-red-400 transition-colors hover:bg-[#990011]/5 dark:hover:bg-red-950/30"
          >
            <CreditCard size={14} />
            <span>{ins.approvedUpdate || "Cập nhật"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        <IdImage
          label={ins.idFront || "Mặt trước"}
          url={pick(profile, "idCardFrontUrl", "IdCardFrontUrl")}
        />
        <IdImage
          label={ins.idBack || "Mặt sau"}
          url={pick(profile, "idCardBackUrl", "IdCardBackUrl")}
        />
      </div>
    </FluentCard>
  )
}

export default VerificationCard

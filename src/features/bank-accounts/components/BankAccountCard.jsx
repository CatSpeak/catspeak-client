import React from "react"
import { ShieldCheck, ShieldAlert, ShieldX } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import FluentCard from "@/shared/components/ui/FluentCard"
import { Badge } from "@/shared/components/ui/indicators"
import BankCardBackground from "./BankCardBackground"
import { maskBankAccountNumber } from "../utils/bankAccountUtils"

const STATUS_KEYS = {
  verified: { labelKey: "verified", icon: ShieldCheck, color: "white" },
  unverified: { labelKey: "unverified", icon: ShieldAlert, color: "white" },
  suspended: { labelKey: "suspended", icon: ShieldX, color: "white" },
  nameMismatchReview: {
    labelKey: "nameMismatchReview",
    icon: ShieldAlert,
    color: "amber",
  },
}

const resolveVerificationStatus = (raw) => {
  const value = String(raw || "").trim().toLowerCase()
  if (value === "verified") return "verified"
  if (value === "suspended") return "suspended"
  if (value === "namemismatchreview" || value === "name_mismatch_review") {
    return "nameMismatchReview"
  }
  return "unverified"
}

/**
 * Read-only masked payout account card (Ticket #20). Only `accountNumberMasked`
 * (`••••1234`) is ever rendered — the plaintext account number never reaches the client.
 * Any change of the primary account goes through the email-OTP flow in
 * `AddBankAccountModal` / `BankAccountDrawer`.
 */
export default function BankAccountCard({ account }) {
  const { t } = useLanguage()
  const {
    id,
    bankShortName,
    bankFullName,
    accountNumberMasked,
    maskedAccountNumber,
    accountHolderNameNormalized,
    accountHolderName,
    verificationStatus,
    isPrimary,
    isDefault,
  } = account || {}

  const maskedNumber = maskBankAccountNumber(
    accountNumberMasked || maskedAccountNumber || "",
  )
  const holderName = accountHolderNameNormalized || accountHolderName || ""
  const effectiveIsPrimary = Boolean(isPrimary ?? isDefault)
  const status = STATUS_KEYS[resolveVerificationStatus(verificationStatus)]
  const StatusIcon = status.icon

  const bankDisplayName =
    bankShortName ||
    bankFullName ||
    t?.bankAccounts?.defaultBankFallback ||
    "Ngân hàng"

  return (
    <FluentCard
      padding="p-4"
      className={`group relative justify-between transition-all duration-300 ease-in-out border-transparent overflow-hidden ${
        effectiveIsPrimary
          ? "shadow-xl cursor-default border-t border-white/40 ring-2 ring-white/30"
          : "hover:shadow-lg"
      }`}
    >
      <BankCardBackground id={id} />

      {/* Content: Crisp White Text for ALL Cards */}
      <div className="relative z-10 flex flex-col gap-4 justify-between h-full text-white">
        {/* Section 1: Header (Bank Name & Status Badge) */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col min-w-0 flex-1">
            <p
              className="font-bold truncate text-white"
              title={bankShortName || bankFullName}
            >
              {bankDisplayName}
            </p>
            {bankFullName && bankFullName !== bankShortName && (
              <p className="text-sm truncate text-white/80" title={bankFullName}>
                {bankFullName}
              </p>
            )}
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <Badge
              color={status.color}
              className={
                status.color === "amber"
                  ? "border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-200"
                  : ""
              }
            >
              <span className="inline-flex items-center gap-1">
                <StatusIcon className="h-3 w-3" aria-hidden="true" />
                {t?.bankAccounts?.[status.labelKey] ||
                  (status.labelKey === "nameMismatchReview"
                    ? t?.billing?.payouts?.readiness?.bankStates
                        ?.NameMismatchReview || "Đang rà soát lệch tên"
                    : status.labelKey === "verified"
                      ? "Đã xác thực"
                      : status.labelKey === "suspended"
                        ? "Tạm khóa"
                        : "Chưa xác thực")}
              </span>
            </Badge>
            {effectiveIsPrimary && (
              <Badge color="white">
                {t?.bankAccounts?.primaryBadge || "Mặc định"}
              </Badge>
            )}
          </div>
        </div>

        {/* Section 2: Card Details (Masked Account Number & Holder Name) */}
        <div className="relative flex flex-col gap-2">
          <div>
            <span className="text-sm truncate text-white/80">
              {t?.bankAccounts?.accountNumber || "Số tài khoản"}
            </span>
            <p className="font-mono font-bold tracking-widest text-white truncate">
              {maskedNumber}
            </p>
          </div>

          {holderName && (
            <div>
              <span className="text-sm truncate text-white/80">
                {t?.bankAccounts?.accountHolder || "Chủ tài khoản"}
              </span>
              <p className="truncate text-white">{holderName}</p>
            </div>
          )}
        </div>
      </div>
    </FluentCard>
  )
}

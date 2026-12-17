import React, { useMemo, useState } from "react"
import {
  AlertTriangle,
  ChevronDown,
  CreditCard,
  Info,
  Landmark,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react"
import ProfileDrawer from "@/features/user/components/instructor/ProfileDrawer"
import Dropdown from "@/shared/components/ui/Dropdown"
import {
  useGetBanksQuery,
  useRequestBankAccountOtpMutation,
  useConfirmBankAccountChangeMutation,
} from "@/features/bank-accounts/api/instructorBankAccountsApi"
import BankLogo from "@/features/bank-accounts/components/BankLogo"
import {
  sanitizeAccountNumber,
  isValidAccountNumber,
  normalizeAccountHolderName,
  isValidAccountHolderName,
  maskBankAccountNumber,
} from "@/features/bank-accounts/utils/bankAccountUtils"
import { toast } from "@/shared/utils/toastBridge"
import { parseApiError } from "@/shared/utils/apiError"
import OtpCodeInput from "./contact/OtpCodeInput"
import useResendCountdown, {
  RESEND_COOLDOWN_SECONDS,
  formatCountdown,
} from "./contact/useResendCountdown"

/** Masks an email address, e.g. thienloc@gmail.com -> th***@gmail.com. */
const maskEmail = (email) => {
  const val = String(email || "").trim()
  if (!val || !val.includes("@")) return val
  const [user, domain] = val.split("@")
  if (user.length <= 2) return `${user.charAt(0)}***@${domain}`
  return `${user.slice(0, 2)}***@${domain}`
}

const SummaryRow = ({ icon, label, value }) => (
  <div className="flex h-[46px] items-center gap-2.5">
    {icon ? (
      <span className="flex shrink-0 items-center text-[#101828] dark:text-white">{icon}</span>
    ) : null}
    <span className="w-[165px] shrink-0 text-[11px] font-medium text-[#667085] dark:text-neutral-400">
      {label}
    </span>
    <span className="min-w-0 flex-1 break-words text-xs font-medium text-[#101828] dark:text-white">
      {value || "—"}
    </span>
  </div>
)

const Divider = () => <div className="h-px w-full bg-[#E4E7EC] dark:bg-[#2E2E2E]" />

/**
 * Teacher payout bank account drawer (Ticket #20).
 *
 * Offline bank catalog selection + double-entry account number + normalized account holder
 * name, then the encrypted email-OTP flow (`request-otp` -> `confirm`). No account lookup,
 * no external bank lookup and no plaintext account number is ever rendered.
 */
const BankAccountDrawer = ({
  open,
  onClose,
  currentBank,
  currentEmail,
  t,
}) => {
  const ins = t?.profile?.instructor || {}

  const [step, setStep] = useState("input")
  const [bankBin, setBankBin] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("")
  const [accountHolderName, setAccountHolderName] = useState("")
  const [challenge, setChallenge] = useState(null)
  const [otp, setOtp] = useState("")
  const [otpError, setOtpError] = useState("")
  const [requestError, setRequestError] = useState("")

  const { secondsLeft, isCoolingDown, start } = useResendCountdown()

  const {
    data: banksData,
    isLoading: isLoadingBanks,
  } = useGetBanksQuery({ payoutOnly: true }, { skip: !open })

  const [requestBankAccountOtp, { isLoading: isRequesting }] =
    useRequestBankAccountOtpMutation()
  const [confirmBankAccountChange, { isLoading: isConfirming }] =
    useConfirmBankAccountChangeMutation()

  const bankOptions = useMemo(() => {
    const list = Array.isArray(banksData) ? banksData : []
    return list.map((bank) => ({
      value: bank.bin,
      label: bank.shortName || bank.fullName || bank.bin,
      code: bank.shortName || bank.bin,
      logoKey: bank.logoKey,
      fullName: bank.fullName,
      searchTerms: [bank.shortName, bank.fullName, bank.bin]
        .filter(Boolean)
        .join(" "),
    }))
  }, [banksData])

  const selectedBank = useMemo(
    () => bankOptions.find((option) => option.value === bankBin) || null,
    [bankOptions, bankBin],
  )

  const currentMasked = currentBank
    ? maskBankAccountNumber(
        currentBank.accountNumberMasked ||
          currentBank.maskedAccountNumber ||
          currentBank.accountNumber,
      )
    : ""
  const currentHolder =
    currentBank?.accountHolderNameNormalized ||
    currentBank?.accountHolderName ||
    ""
  const currentAccountLabel = currentBank
    ? `${currentBank.bankShortName || ""} ${currentMasked}`.trim()
    : ""

  const cleanAccount = sanitizeAccountNumber(accountNumber)
  const accountIsValid = isValidAccountNumber(cleanAccount)
  const cleanConfirmAccount = sanitizeAccountNumber(confirmAccountNumber)
  const accountsMatch =
    cleanAccount.length > 0 && cleanAccount === cleanConfirmAccount
  const accountMismatch =
    confirmAccountNumber.length > 0 && !accountsMatch

  const normalizedHolder = normalizeAccountHolderName(accountHolderName)
  const holderIsValid = isValidAccountHolderName(normalizedHolder)

  const shownAccountError =
    accountNumber !== "" && !accountIsValid
      ? ins.bankAccountNumberInvalid ||
        "Số tài khoản phải có từ 6 đến 19 ký tự chữ và số"
      : ""
  const shownHolderError =
    accountHolderName !== "" && !holderIsValid
      ? ins.bankAccountHolderInvalid ||
        "Tên chủ tài khoản phải từ 2 đến 70 ký tự"
      : ""

  const canRequestOtp =
    Boolean(bankBin) &&
    accountIsValid &&
    accountsMatch &&
    holderIsValid &&
    !isRequesting

  const resolveError = (err, fallback) => {
    const { statusCode, errorCode, message } = parseApiError(err)
    if (statusCode === 429) {
      return (
        message ||
        ins.bankOtpLockedOut ||
        "Bạn đã nhập sai mã xác thực quá số lần cho phép. Vui lòng thử lại sau 15 phút."
      )
    }
    switch (errorCode) {
      case "ACCOUNT_INVALID_OTP":
        return message || ins.bankOtpInvalid || "Mã xác thực không hợp lệ"
      case "ACCOUNT_OTP_TOO_MANY_ATTEMPTS":
        return (
          message ||
          ins.bankOtpAttemptsExceeded ||
          "Bạn đã nhập sai quá số lần cho phép. Vui lòng lấy mã mới."
        )
      default:
        return message || fallback
    }
  }

  const handleRequestOtp = async () => {
    if (!canRequestOtp) return
    setRequestError("")
    setOtpError("")
    try {
      const result = await requestBankAccountOtp({
        bankBin,
        accountNumber: cleanAccount,
        confirmAccountNumber: cleanConfirmAccount,
        accountHolderName: normalizedHolder,
        makePrimary: true,
      }).unwrap()

      setChallenge({
        maskedEmail: result?.maskedEmail || "",
        bankBin: result?.bankBin || bankBin,
        bankShortName:
          result?.bankShortName || selectedBank?.label || "",
        bankFullName: result?.bankFullName || "",
        accountNumberMasked:
          result?.accountNumberMasked || maskBankAccountNumber(cleanAccount),
        accountHolderNameNormalized:
          result?.accountHolderNameNormalized || normalizedHolder,
      })
      setOtp("")
      setStep("otp")
      start(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      setRequestError(
        resolveError(
          err,
          ins.bankRequestError || "Không thể gửi mã xác thực. Vui lòng thử lại.",
        ),
      )
    }
  }

  const handleConfirm = async () => {
    if (otp.length !== 6 || isConfirming) return
    setOtpError("")
    try {
      await confirmBankAccountChange({
        bankBin: challenge?.bankBin || bankBin,
        otpCode: otp,
      }).unwrap()
      toast.success(
        ins.bankUpdated || "Cập nhật tài khoản ngân hàng thành công",
      )
      onClose()
    } catch (err) {
      setOtpError(
        resolveError(
          err,
          ins.bankConfirmError ||
            "Không thể cập nhật tài khoản ngân hàng. Vui lòng thử lại.",
        ),
      )
    }
  }

  const handleResend = async () => {
    if (isCoolingDown || isRequesting) return
    await handleRequestOtp()
  }

  const isOtpStep = step === "otp"

  const primaryLabel = isOtpStep
    ? ins.contactConfirm || "Xác nhận"
    : ins.contactSendOtp || "Gửi mã xác thực"

  const primaryDisabled = isOtpStep
    ? otp.length !== 6 || isConfirming
    : !canRequestOtp

  return (
    <ProfileDrawer
      open={open}
      onClose={onClose}
      title={
        isOtpStep
          ? ins.bankVerifyTitle || "Xác thực Tài khoản ngân hàng mới"
          : currentBank
            ? ins.bankChangeTitle || "Thay đổi Tài khoản ngân hàng"
            : ins.bankAddTitle || "Thêm Tài khoản ngân hàng"
      }
      secondaryLabel={ins.contactCancel || "Hủy"}
      onSecondary={onClose}
      primaryLabel={primaryLabel}
      onPrimary={isOtpStep ? handleConfirm : handleRequestOtp}
      primaryDisabled={primaryDisabled}
    >
      {isOtpStep ? (
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col rounded-lg border border-[#D0D5DD] p-4 dark:border-[#3F3F3F]">
            <SummaryRow
              icon={<Landmark size={18} />}
              label={ins.bankLabel || "Ngân hàng"}
              value={challenge?.bankShortName}
            />
            <SummaryRow
              icon={<CreditCard size={18} />}
              label={ins.bankAccountNumber || "Số tài khoản"}
              value={challenge?.accountNumberMasked}
            />
            <SummaryRow
              icon={<User size={18} />}
              label={ins.bankAccountHolder || "Tên chủ tài khoản"}
              value={challenge?.accountHolderNameNormalized}
            />
          </div>

          <p className="text-[10px] text-[#667085] dark:text-neutral-400">
            {ins.bankOtpHelper ||
              "Mã xác thực đã được gửi đến email của bạn."}
          </p>

          <div className="flex items-center gap-2">
            <Mail size={18} className="shrink-0 text-[#101828] dark:text-neutral-200" />
            <span className="text-[13px] font-semibold text-[#101828] dark:text-white">
              {challenge?.maskedEmail || maskEmail(currentEmail) || "—"}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-[#101828] dark:text-white">
              {ins.bankOtpInputLabel || "Nhập mã xác thực (OTP)"}
            </span>
            <OtpCodeInput
              value={otp}
              onChange={(next) => {
                setOtp(next)
                setOtpError("")
              }}
              disabled={isConfirming}
              error={Boolean(otpError)}
              ariaLabel={ins.bankOtpInputLabel || "Nhập mã xác thực (OTP)"}
              describedBy={otpError ? "bank-otp-error" : undefined}
            />
            {otpError && (
              <p id="bank-otp-error" role="alert" className="text-xs text-red-500">
                {otpError}
              </p>
            )}
          </div>

          {requestError && (
            <p id="bank-request-error" role="alert" className="text-xs text-red-500">
              {requestError}
            </p>
          )}

          <div className="flex items-center gap-2">
            {isCoolingDown && (
              <span className="text-[10px] text-[#667085] dark:text-neutral-400">
                {(ins.bankOtpResendCountdown || ins.contactResendCountdown || "Gửi lại mã sau {time}").replace(
                  "{time}",
                  formatCountdown(secondsLeft),
                )}
              </span>
            )}
            <span className="flex-1" />
            <button
              type="button"
              onClick={handleResend}
              disabled={isCoolingDown || isRequesting}
              className={`min-h-[44px] px-2 text-[11px] font-semibold transition-colors ${
                isCoolingDown
                  ? "cursor-not-allowed text-[#98A2B3] dark:text-neutral-500"
                  : "text-[#F52235] hover:underline dark:text-red-400"
              }`}
            >
              {ins.contactResend || "Gửi lại mã"}
            </button>
          </div>

          <div className="flex items-start gap-2.5 rounded-[7px] bg-[#EFF4FF] dark:bg-blue-950/30 px-3 py-2.5">
            <Info size={16} className="mt-0.5 shrink-0 text-[#2E6FE8] dark:text-blue-400" />
            <p className="text-[10px] leading-4 text-[#667085] dark:text-neutral-300">
              {ins.bankOtpLockoutHint ||
                "Nhập sai mã 5 lần, xác thực sẽ bị tạm khóa trong 15 phút."}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-[18px]">
          {currentBank && currentAccountLabel ? (
            <>
              <span className="text-sm font-semibold text-[#101828] dark:text-white">
                {ins.bankCurrentAccount || "Tài khoản hiện tại"}
              </span>
              <div className="flex items-center gap-2.5 rounded-[7px] border border-[#D0D5DD] dark:border-[#3F3F3F] bg-[#F8FAFC] dark:bg-[#202020] px-3.5 py-3">
                <Landmark size={20} className="shrink-0 text-[#101828] dark:text-neutral-200" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-medium text-[#101828] dark:text-white">
                    {currentAccountLabel}
                  </span>
                  <span className="truncate text-[10px] text-[#667085] dark:text-neutral-400">
                    {currentHolder}
                  </span>
                </div>
                <span className="shrink-0 rounded-[7px] bg-[#EFF4FF] dark:bg-blue-950/40 px-3 py-1 text-[11px] font-semibold text-[#2E6FE8] dark:text-blue-300">
                  {ins.bankCurrentBadge || "Hiện tại"}
                </span>
              </div>
              <Divider />
            </>
          ) : null}

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#101828] dark:text-white">
              {ins.bankLabel || "Ngân hàng"}
            </span>
            <Dropdown
              className="w-full"
              options={bankOptions}
              value={bankBin}
              onChange={setBankBin}
              loading={isLoadingBanks}
              enableSearch
              searchPlaceholder={
                ins.bankSearchPlaceholder || "Tìm kiếm ngân hàng..."
              }
              maxHeightClass="max-h-[280px]"
              dropdownClassName="w-full min-w-full"
              renderOption={(option) => (
                <div className="flex w-full items-center gap-2.5 px-3 py-2">
                  <BankLogo
                    logoKey={option.logoKey}
                    name={option.label}
                    size={24}
                  />
                  <span className="truncate text-[13px] text-[#101828] dark:text-white">
                    {option.label}
                  </span>
                  <span className="ml-auto shrink-0 text-[11px] text-[#667085] dark:text-neutral-400">
                    {option.fullName}
                  </span>
                </div>
              )}
              trigger={(isOpen, selectedOption, toggle) => (
                <button
                  type="button"
                  onClick={toggle}
                  className="flex h-11 w-full items-center gap-2.5 rounded-[7px] border border-[#D0D5DD] dark:border-[#3F3F3F] bg-white dark:bg-[#242424] px-3 text-[13px] transition-colors hover:bg-[#F9FAFB] dark:hover:bg-[#2C2C2C] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {selectedOption ? (
                    <BankLogo
                      logoKey={selectedOption.logoKey}
                      name={selectedOption.label}
                      size={24}
                    />
                  ) : null}
                  <span
                    className={`truncate ${
                      selectedOption
                        ? "text-[#101828] dark:text-white"
                        : "text-[#98A2B3] dark:text-neutral-500"
                    }`}
                  >
                    {selectedOption?.label ||
                      ins.bankSelectPlaceholder ||
                      "Chọn ngân hàng"}
                  </span>
                  <span className="flex-1" />
                  <ChevronDown
                    size={14}
                    className={`shrink-0 text-[#101828] dark:text-neutral-300 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#101828] dark:text-white">
              {ins.bankNewAccountNumber || "Số tài khoản mới"}
            </span>
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              inputMode="text"
              maxLength={19}
              value={accountNumber}
              placeholder={
                ins.bankAccountNumberPlaceholder || "Nhập số tài khoản..."
              }
              onChange={(event) => {
                setAccountNumber(sanitizeAccountNumber(event.target.value))
              }}
              className={`h-11 w-full rounded-[7px] border bg-white dark:bg-[#242424] px-3.5 text-[13px] text-[#101828] dark:text-white outline-none transition-colors placeholder:text-[#98A2B3] dark:placeholder:text-neutral-500 focus:border-[#990011] disabled:cursor-not-allowed disabled:opacity-60 ${
                shownAccountError
                  ? "border-red-500"
                  : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            />
            {shownAccountError && (
              <p role="alert" className="text-xs text-red-500">
                {shownAccountError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#101828] dark:text-white">
              {ins.bankConfirmAccountNumber || "Xác nhận số tài khoản"}
            </span>
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={19}
              value={confirmAccountNumber}
              placeholder={
                ins.bankConfirmAccountNumberPlaceholder ||
                "Nhập lại số tài khoản để xác nhận"
              }
              onChange={(event) => {
                setConfirmAccountNumber(
                  sanitizeAccountNumber(event.target.value),
                )
              }}
              className={`h-11 w-full rounded-[7px] border bg-white dark:bg-[#242424] px-3.5 text-[13px] text-[#101828] dark:text-white outline-none transition-colors placeholder:text-[#98A2B3] dark:placeholder:text-neutral-500 focus:border-[#990011] ${
                accountMismatch
                  ? "border-red-500"
                  : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            />
            {accountMismatch && (
              <p role="alert" className="text-xs text-red-500">
                {ins.bankAccountMismatch || "Số tài khoản xác nhận không khớp"}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#101828] dark:text-white">
              {ins.bankAccountHolder || "Tên chủ tài khoản"}
            </span>
            <input
              type="text"
              autoComplete="off"
              value={accountHolderName}
              placeholder={
                ins.bankAccountHolderPlaceholder ||
                "Nhập tên chủ tài khoản..."
              }
              onChange={(event) => {
                setAccountHolderName(event.target.value)
              }}
              onBlur={() => setAccountHolderName(normalizedHolder)}
              className={`h-11 w-full rounded-[7px] border bg-white dark:bg-[#242424] px-3.5 text-[13px] text-[#101828] dark:text-white outline-none transition-colors placeholder:text-[#98A2B3] dark:placeholder:text-neutral-500 focus:border-[#990011] ${
                shownHolderError
                  ? "border-red-500"
                  : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            />
            {shownHolderError ? (
              <p role="alert" className="text-xs text-red-500">
                {shownHolderError}
              </p>
            ) : (
              <p className="text-[10px] text-[#667085] dark:text-neutral-400">
                {(
                  ins.bankAccountHolderPreview ||
                  "Tên in trên tài khoản: {name}"
                ).replace("{name}", normalizedHolder || "NGUYEN VAN A")}
              </p>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-[7px] bg-[#EFF4FF] dark:bg-blue-950/30 px-3.5 py-2.5">
            <Info size={18} className="mt-0.5 shrink-0 text-[#2E6FE8] dark:text-blue-400" />
            <p className="text-[10px] leading-4 text-[#667085] dark:text-neutral-300">
              {ins.bankStep1Banner ||
                "Hệ thống sẽ gửi mã xác thực đến email của bạn trước khi cập nhật tài khoản."}
            </p>
          </div>

          {requestError && (
            <p role="alert" className="text-xs text-red-500">
              {requestError}
            </p>
          )}

          {currentBank?.verificationStatus ? (
            (() => {
              const normalizedStatus = String(
                currentBank.verificationStatus,
              )
                .trim()
                .toLowerCase()
              if (
                normalizedStatus === "namemismatchreview" ||
                normalizedStatus === "name_mismatch_review"
              ) {
                return (
                  <div
                    role="status"
                    data-testid="bank-drawer-name-mismatch-badge"
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>
                      {t?.bankAccounts?.nameMismatchReview ||
                        t?.billing?.payouts?.readiness?.bankStates
                          ?.NameMismatchReview ||
                        "Đang rà soát lệch tên"}
                    </span>
                  </div>
                )
              }
              return (
                <div className="flex items-center gap-2 text-[11px] text-[#667085] dark:text-neutral-400">
                  <ShieldCheck size={14} className="shrink-0" />
                  <span>
                    {normalizedStatus === "verified"
                      ? t?.bankAccounts?.verified || "Đã xác thực"
                      : normalizedStatus === "suspended"
                        ? t?.bankAccounts?.suspended || "Tạm khóa"
                        : t?.bankAccounts?.unverified || "Chưa xác thực"}
                  </span>
                </div>
              )
            })()
          ) : null}
        </div>
      )}
    </ProfileDrawer>
  )
}

export default BankAccountDrawer

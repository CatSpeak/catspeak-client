import React, { useMemo, useState } from "react"
import { Check, ChevronDown, CreditCard, Info, Landmark, Mail, ShieldCheck, User } from "lucide-react"
import ProfileDrawer from "@/features/user/components/instructor/ProfileDrawer"
import Dropdown from "@/shared/components/ui/Dropdown"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  useGetBanksQuery,
  useVerifyBankAccountMutation,
  useRequestBankAccountOtpMutation,
  useConfirmBankAccountChangeMutation,
} from "@/features/bank-accounts/api/instructorBankAccountsApi"
import {
  sanitizeAccountNumber,
  isValidAccountNumber,
  normalizeAccountHolderName,
  isValidAccountHolderName,
} from "@/features/bank-accounts/utils/bankAccountUtils"
import { toast } from "@/shared/utils/toastBridge"
import { parseApiError } from "@/shared/utils/apiError"
import { maskAccountNumber } from "./utils"
import OtpCodeInput from "./contact/OtpCodeInput"
import useResendCountdown, { RESEND_COOLDOWN_SECONDS, formatCountdown } from "./contact/useResendCountdown"
import BankAccountStepIndicator from "./BankAccountStepIndicator"

const FIELD_LABEL_CLASS = "text-xs font-semibold text-[#101828] dark:text-white"
const ERROR_TEXT_CLASS = "text-xs text-red-500 dark:text-red-400"
const INPUT_CLASS =
  "h-11 w-full rounded-[7px] border bg-white dark:bg-[#242424] px-3.5 text-sm text-[#101828] dark:text-white outline-none transition-colors placeholder:text-[#98A2B3] dark:placeholder:text-neutral-400 focus:outline-none focus:border-[#475467] dark:focus:border-neutral-300 focus:ring-2 focus:ring-[#990011]/20 dark:focus:ring-red-400/25 disabled:cursor-not-allowed disabled:opacity-60"

/** Masks the middle of an account number, e.g. 1029384756 -> 1029••••56. */
const maskAccountMiddle = (value) => {
  const digits = String(value || "")
  if (digits.length <= 6) return digits
  return `${digits.slice(0, 4)}••••${digits.slice(-2)}`
}

/** Masks an email address, e.g. thienloc@gmail.com -> th***@gmail.com. */
const maskEmail = (email) => {
  const val = String(email || "").trim()
  if (!val || !val.includes("@")) return val
  const [user, domain] = val.split("@")
  if (user.length <= 2) return `${user.charAt(0)}***@${domain}`
  return `${user.slice(0, 2)}***@${domain}`
}

const BankLogo = ({ logo, name, size = 24 }) =>
  logo ? (
    <img src={logo} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-contain" />
  ) : (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-[#16864B] text-xs font-semibold text-white"
    >
      {String(name || "?").trim().charAt(0).toUpperCase()}
    </span>
  )

const SummaryRow = ({ icon, label, value }) => (
  <div className="flex h-[46px] items-center gap-2.5">
    {icon ? <span className="flex shrink-0 items-center text-[#101828] dark:text-white">{icon}</span> : null}
    <span className="w-[165px] shrink-0 text-xs font-medium text-[#667085] dark:text-neutral-400">{label}</span>
    <span className="min-w-0 flex-1 break-words text-xs font-medium text-[#101828] dark:text-white">{value || "—"}</span>
  </div>
)

const Divider = () => <div className="h-px w-full bg-[#E4E7EC] dark:bg-[#2E2E2E]" />

const CheckRow = ({ id, checked, onChange, children }) => (
  <label htmlFor={id} className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-lg py-1.5">
    <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span
      aria-hidden="true"
      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#990011] peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-red-400 dark:peer-focus-visible:ring-offset-[#1A1A1A] ${
        checked
          ? "border-[#990011] bg-[#990011] dark:border-red-600 dark:bg-red-600"
          : "border-[#D0D5DD] bg-white dark:border-[#3F3F3F] dark:bg-[#242424]"
      }`}
    >
      {checked && <Check size={13} strokeWidth={3} className="text-white" />}
    </span>
    <span className="text-xs leading-5 text-[#101828] dark:text-neutral-200">{children}</span>
  </label>
)

const BankAccountDrawer = ({
  open,
  onClose,
  currentBank,
  currentEmail,
  t,
  showDefaultOption = false,
  initialIsDefault = true,
}) => {
  const { t: ctxT } = useLanguage()
  const activeT = t || ctxT
  const ins = activeT?.profile?.instructor || {}
  const modalT = activeT?.bankAccounts?.modal || {}

  const [step, setStep] = useState("input")
  const [bankBin, setBankBin] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [accountHolderName, setAccountHolderName] = useState("")
  const [accountError, setAccountError] = useState("")
  const [holderError, setHolderError] = useState("")
  const [verifyWarning, setVerifyWarning] = useState("")
  const [consent, setConsent] = useState(false)
  const [isDefault, setIsDefault] = useState(initialIsDefault)
  const [requestError, setRequestError] = useState("")
  const [verified, setVerified] = useState(null)
  const [challenge, setChallenge] = useState(null)
  const [otp, setOtp] = useState("")
  const [otpError, setOtpError] = useState("")
  const [requiresNewCode, setRequiresNewCode] = useState(false)

  const { secondsLeft, isCoolingDown, start } = useResendCountdown()
  const { data: banksData, isLoading: isLoadingBanks } = useGetBanksQuery()
  const [verifyBankAccount, { isLoading: isVerifying }] = useVerifyBankAccountMutation()
  const [requestBankAccountOtp, { isLoading: isRequesting }] = useRequestBankAccountOtpMutation()
  const [confirmBankAccountChange, { isLoading: isConfirming }] = useConfirmBankAccountChangeMutation()

  const bankOptions = useMemo(
    () =>
      (Array.isArray(banksData) ? banksData : []).map((bank) => ({
        value: bank.bin,
        label: bank.shortName || bank.code || bank.name,
        code: bank.code,
        logo: bank.logo,
        searchTerms: [bank.shortName, bank.code, bank.name, bank.bin].filter(Boolean).join(" "),
      })),
    [banksData],
  )

  const selectedBank = useMemo(() => bankOptions.find((o) => o.value === bankBin) || null, [bankOptions, bankBin])

  const currentAccountLabel = currentBank
    ? `${currentBank.bankShortName || ""} ${maskAccountNumber(currentBank.accountNumber)}`.trim()
    : ""

  const cleanAccount = sanitizeAccountNumber(accountNumber)
  const accountIsValid = isValidAccountNumber(cleanAccount)
  const clientAccountError =
    accountNumber !== "" && !accountIsValid ? ins.bankAccountNumberInvalid || "Số tài khoản phải có từ 6 đến 34 ký tự" : ""
  const shownAccountError = accountError || clientAccountError
  const holderName = accountHolderName.trim()
  const normalizedHolder = normalizeAccountHolderName(holderName)
  const holderIsValid = isValidAccountHolderName(normalizedHolder)
  const clientHolderError =
    accountHolderName !== "" && !holderIsValid ? ins.bankAccountHolderInvalid || "Tên chủ tài khoản phải từ 2 đến 70 ký tự" : ""
  const shownHolderError = holderError || clientHolderError
  const canCheck = Boolean(bankBin) && accountIsValid && holderIsValid
  const resolveIsDefault = () => (showDefaultOption ? isDefault : initialIsDefault)

  const resolveBankError = (err, fallbackMessage, fallbackTarget) => {
    const { errorCode, message } = parseApiError(err)
    switch (errorCode) {
      case "BANK_ACCOUNT_VERIFICATION_FAILED":
        return { target: "account", message: message || ins.bankVerifyError }
      case "ACCOUNT_OTP_REQUIRED":
        return { target: "otp", message: message || ins.bankOtpRequired }
      case "ACCOUNT_INVALID_OTP":
        return { target: "otp", message: message || ins.bankOtpInvalid }
      case "ACCOUNT_OTP_TOO_MANY_ATTEMPTS":
        return { target: "otp", message: message || ins.bankOtpAttemptsExceeded, tooMany: true }
      default:
        return { target: fallbackTarget, message: message || fallbackMessage }
    }
  }

  const buildManualVerified = () => ({
    bankBin, bankShortName: selectedBank?.label || "", bankFullName: "",
    accountNumber: cleanAccount, accountHolderName: normalizedHolder, isVerified: false,
  })

  const handleCheck = async () => {
    if (!canCheck || isVerifying) return
    setAccountError("")
    setHolderError("")
    if (!holderIsValid) {
      setHolderError(ins.bankAccountHolderInvalid || "Tên chủ tài khoản phải từ 2 đến 70 ký tự")
      return
    }
    try {
      const result = await verifyBankAccount({ BankBin: bankBin, AccountNumber: cleanAccount }).unwrap()
      const verifiedName = String(result.accountHolderName || "").trim()
      if (result.success && verifiedName) {
        setVerified({
          bankBin: result.bankBin || bankBin,
          bankShortName: result.bankShortName || selectedBank?.label || "",
          bankFullName: result.bankFullName || "",
          accountNumber: result.accountNumber || cleanAccount,
          accountHolderName: normalizeAccountHolderName(verifiedName),
          isVerified: true,
        })
        setVerifyWarning("")
      } else {
        setVerified(buildManualVerified())
        setVerifyWarning(result.message || "")
      }
      setConsent(false); setRequestError(""); setStep("confirm")
    } catch {
      setVerified(buildManualVerified())
      setVerifyWarning(""); setConsent(false); setRequestError(""); setStep("confirm")
    }
  }

  const requestOtp = async () => {
    const result = await requestBankAccountOtp({
      BankBin: verified?.bankBin,
      AccountNumber: verified?.accountNumber,
      AccountHolderName: verified?.accountHolderName,
      IsDefault: resolveIsDefault(),
    }).unwrap()
    setChallenge({
      maskedEmail: result.maskedEmail || maskEmail(currentEmail) || "",
      bankBin: result.bankBin || verified?.bankBin,
      bankShortName: result.bankShortName || verified?.bankShortName || "",
      accountNumber: result.accountNumber || verified?.accountNumber,
      accountHolderName: result.accountHolderName || verified?.accountHolderName || "",
    })
  }

  const handleRequestOtp = async () => {
    if (!consent || isRequesting) return
    setRequestError("")
    try {
      await requestOtp()
      setOtp("")
      setOtpError("")
      setRequiresNewCode(false)
      setStep("otp")
      start(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      const { message } = resolveBankError(err, ins.bankRequestError || "Không thể gửi mã xác thực. Vui lòng thử lại.", "request")
      setRequestError(message)
    }
  }

  const handleResend = async () => {
    if (isCoolingDown || isRequesting) return
    setOtpError("")
    try {
      await requestOtp()
      setOtp("")
      setRequiresNewCode(false)
      start(RESEND_COOLDOWN_SECONDS)
    } catch (err) {
      const { message } = resolveBankError(err, ins.bankRequestError || "Không thể gửi mã xác thực. Vui lòng thử lại.", "otp")
      setOtpError(message)
    }
  }

  const handleConfirm = async () => {
    if (otp.length !== 6 || isConfirming || requiresNewCode) return
    setOtpError("")
    try {
      await confirmBankAccountChange({
        BankBin: challenge?.bankBin || verified?.bankBin,
        AccountNumber: challenge?.accountNumber || verified?.accountNumber,
        IsDefault: resolveIsDefault(),
        OtpCode: otp,
      }).unwrap()
      toast.success(ins.bankUpdated || "Cập nhật tài khoản ngân hàng thành công")
      onClose()
    } catch (err) {
      const { message, tooMany } = resolveBankError(err, ins.bankConfirmError || "Không thể cập nhật tài khoản ngân hàng. Vui lòng thử lại.", "otp")
      setOtpError(message)
      if (tooMany) setRequiresNewCode(true)
    }
  }

  const isConfirmStep = step === "confirm"
  const isOtpStep = step === "otp"
  const stepEnter = modalT.stepEnterDetails || "Nhập thông tin"
  const stepConfirm = modalT.stepConfirm || "Xác nhận"
  const stepOtp = modalT.stepVerifyOtp || "Xác thực OTP"
  const stepAriaLabel = modalT.stepLabel || "Bank account setup progress"

  const primaryLabel = isOtpStep
    ? ins.contactConfirm || "Xác nhận"
    : isConfirmStep
      ? ins.contactSendOtp || "Gửi mã xác thực"
      : ins.bankCheckAccount || "Kiểm tra tài khoản"

  const primaryDisabled = isOtpStep
    ? otp.length !== 6 || isConfirming || requiresNewCode
    : isConfirmStep
      ? !consent || isRequesting
      : !canCheck || isVerifying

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
      onPrimary={isOtpStep ? handleConfirm : isConfirmStep ? handleRequestOtp : handleCheck}
      primaryDisabled={primaryDisabled}
    >
      <BankAccountStepIndicator currentStep={step} labels={[stepEnter, stepConfirm, stepOtp]} ariaLabel={stepAriaLabel} />

      {isOtpStep ? (
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-col rounded-lg border border-[#D0D5DD] p-4 dark:border-[#3F3F3F]">
            <SummaryRow icon={<Landmark size={18} />} label={ins.bankLabel || "Ngân hàng"} value={challenge?.bankShortName} />
            <SummaryRow icon={<CreditCard size={18} />} label={ins.bankAccountNumber || "Số tài khoản"} value={maskAccountMiddle(challenge?.accountNumber)} />
            <SummaryRow icon={<User size={18} />} label={ins.bankAccountHolder || "Tên chủ tài khoản"} value={challenge?.accountHolderName} />
          </div>

          <p className="text-xs text-[#667085] dark:text-neutral-400">
            {ins.bankOtpHelper || "Mã xác thực đã được gửi đến email của bạn."}
          </p>

          <div className="flex items-center gap-2">
            <Mail size={18} className="shrink-0 text-[#101828] dark:text-neutral-200" />
            <span className="text-sm font-semibold text-[#101828] dark:text-white">
              {challenge?.maskedEmail || maskEmail(currentEmail) || "—"}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="bank-otp-input" className={FIELD_LABEL_CLASS}>
              {ins.bankOtpInputLabel || "Nhập mã xác thực (OTP)"}
            </label>
            <OtpCodeInput
              id="bank-otp-input"
              value={otp}
              onChange={(next) => { setOtp(next); setOtpError("") }}
              disabled={isConfirming}
              error={Boolean(otpError)}
              ariaLabel={ins.bankOtpInputLabel || "Nhập mã xác thực (OTP)"}
              describedBy={otpError ? "bank-otp-error" : undefined}
            />
            {otpError && <p id="bank-otp-error" role="alert" className={ERROR_TEXT_CLASS}>{otpError}</p>}
          </div>

          <div className="flex items-center gap-2">
            {isCoolingDown && (
              <span className="text-xs text-[#667085] dark:text-neutral-400">
                {(ins.contactResendCountdown || "Gửi lại mã sau {time}").replace("{time}", formatCountdown(secondsLeft))}
              </span>
            )}
            <span className="flex-1" />
            <button
              type="button"
              onClick={handleResend}
              disabled={isCoolingDown || isRequesting}
              className={`text-xs font-semibold transition-colors ${
                isCoolingDown
                  ? "cursor-not-allowed text-[#98A2B3] dark:text-neutral-300"
                  : "text-[#990011] hover:text-[#7a000d] dark:text-red-300 dark:hover:text-red-200"
              }`}
            >
              {ins.contactResend || "Gửi lại mã"}
            </button>
          </div>
        </div>
      ) : isConfirmStep ? (
        <div className="flex flex-col gap-3.5">
          {verified?.isVerified ? (
            <div className="flex items-start gap-2.5 rounded-[7px] bg-[#ECFDF3] px-3.5 py-2.5 dark:bg-emerald-950/40">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#039855] dark:text-emerald-400" />
              <p className="text-xs font-semibold leading-5 text-[#027A48] dark:text-emerald-300">
                {ins.bankStep2Banner ||
                  "Thông tin tài khoản mới đã được xác thực với ngân hàng. Vui lòng kiểm tra kỹ thông tin bên dưới trước khi gửi mã xác thực."}
              </p>
            </div>
          ) : verifyWarning ? (
            <div className="flex items-start gap-2.5 rounded-[7px] bg-[#FFFAEB] px-3.5 py-2.5 dark:bg-amber-950/30">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#B54708] dark:text-amber-400" />
              <p className="text-xs font-semibold leading-5 text-[#B54708] dark:text-amber-300">{verifyWarning}</p>
            </div>
          ) : null}

          {currentBank && currentAccountLabel ? (
            <>
              <span className="text-sm font-semibold text-[#101828] dark:text-white">
                {ins.bankCurrentAccount || "Tài khoản hiện tại"}
              </span>
              <div className="flex items-center gap-2.5 rounded-[7px] border border-[#D0D5DD] bg-[#F8FAFC] px-3.5 py-3.5 dark:border-[#3F3F3F] dark:bg-[#202020]">
                <Landmark size={20} className="shrink-0 text-[#101828] dark:text-neutral-200" />
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#101828] dark:text-white">
                  {currentAccountLabel}
                </span>
                <span className="shrink-0 rounded-[7px] bg-[#EFF4FF] px-3 py-1 text-xs font-semibold text-[#2E6FE8] dark:bg-blue-950/40 dark:text-blue-300">
                  {ins.bankCurrentBadge || "Hiện tại"}
                </span>
              </div>
              <Divider />
            </>
          ) : null}

          <span className="text-sm font-semibold text-[#101828] dark:text-white">
            {verified?.isVerified === false
              ? ins.bankManualInfo || "Thông tin tài khoản mới (tự nhập)"
              : ins.bankVerifiedInfo || "Thông tin tài khoản mới (đã được xác thực)"}
          </span>
          <div className="flex flex-col rounded-lg border border-[#D0D5DD] px-4 py-3.5 dark:border-[#3F3F3F]">
            <SummaryRow label={ins.bankLabel || "Ngân hàng"} value={verified?.bankShortName || selectedBank?.label} />
            <Divider />
            <SummaryRow label={ins.bankNewAccountNumber || "Số tài khoản mới"} value={verified?.accountNumber} />
            <Divider />
            <SummaryRow label={ins.bankAccountHolder || "Tên chủ tài khoản"} value={verified?.accountHolderName} />
          </div>

          {showDefaultOption && (
            <CheckRow id="bank-is-default" checked={isDefault} onChange={setIsDefault}>
              {modalT.defaultCheckboxLabelMember || "Đặt làm tài khoản ngân hàng mặc định"}
            </CheckRow>
          )}

          <CheckRow id="bank-consent" checked={consent} onChange={(next) => { setConsent(next); setRequestError("") }}>
            {verified?.isVerified === false
              ? ins.bankConsentManual ||
                "Tôi xác nhận đã kiểm tra kỹ và chịu trách nhiệm nếu sai tên chủ tài khoản. Tôi đồng ý dùng tài khoản này để nhận thanh toán từ Cat Speak."
              : ins.bankConsent ||
                "Tôi xác nhận thông tin tài khoản trên là chính xác và đồng ý sử dụng tài khoản này để nhận thanh toán từ Cat Speak."}
          </CheckRow>

          <div className="flex items-start gap-2.5 rounded-[7px] bg-[#EFF4FF] px-3 py-2.5 dark:bg-blue-950/30">
            <Mail size={18} className="mt-0.5 shrink-0 text-[#101828] dark:text-blue-400" />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-[#667085] dark:text-neutral-400">
                {ins.bankOtpWillSendTo || "Mã xác thực (OTP) sẽ được gửi về email của bạn:"}
              </span>
              <span className="text-sm font-semibold text-[#101828] dark:text-white">
                {challenge?.maskedEmail || maskEmail(currentEmail) || "—"}
              </span>
            </div>
          </div>

          {requestError && <p role="alert" className={ERROR_TEXT_CLASS}>{requestError}</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-[18px]">
          {currentBank && currentAccountLabel ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[#101828] dark:text-white">
                {ins.bankCurrentAccount || "Tài khoản hiện tại"}
              </span>
              <div className="flex h-11 w-full items-center rounded-[7px] border border-[#D0D5DD] bg-[#F2F4F7] px-3.5 text-sm text-[#667085] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-neutral-300">
                {currentAccountLabel}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <label htmlFor="bank-select-trigger" className={FIELD_LABEL_CLASS}>
              {ins.bankLabel || "Ngân hàng"}
            </label>
            <Dropdown
              className="w-full"
              options={bankOptions}
              value={bankBin}
              onChange={setBankBin}
              disabled={isVerifying}
              loading={isLoadingBanks}
              enableSearch
              searchPlaceholder={ins.bankSearchPlaceholder || "Tìm kiếm ngân hàng..."}
              maxHeightClass="max-h-[280px]"
              dropdownClassName="w-full min-w-full"
              renderOption={(option) => (
                <div className="flex w-full items-center gap-2.5 px-3 py-2">
                  <BankLogo logo={option.logo} name={option.label} />
                  <span className="truncate text-sm text-[#101828] dark:text-white">{option.label}</span>
                  <span className="ml-auto shrink-0 text-xs text-[#667085] dark:text-neutral-400">{option.code}</span>
                </div>
              )}
              trigger={(isOpen, selectedOption, toggle) => (
                <button
                  id="bank-select-trigger"
                  type="button"
                  onClick={toggle}
                  disabled={isVerifying}
                  className="flex h-11 w-full items-center gap-2.5 rounded-[7px] border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828] transition-colors hover:bg-[#F9FAFB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/25 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#3F3F3F] dark:bg-[#242424] dark:hover:bg-[#2C2C2C] dark:focus-visible:ring-red-400/40"
                >
                  {selectedOption ? <BankLogo logo={selectedOption.logo} name={selectedOption.label} /> : null}
                  <span
                    className={`truncate ${
                      selectedOption ? "text-[#101828] dark:text-white" : "text-[#98A2B3] dark:text-neutral-300"
                    }`}
                  >
                    {selectedOption?.label || ins.bankSelectPlaceholder || "Chọn ngân hàng"}
                  </span>
                  <span className="flex-1" />
                  <ChevronDown size={14} className={`shrink-0 text-[#101828] transition-transform duration-200 dark:text-neutral-300 ${isOpen ? "rotate-180" : ""}`} />
                </button>
              )}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="bank-account-number" className={FIELD_LABEL_CLASS}>
              {ins.bankNewAccountNumber || "Số tài khoản mới"}
            </label>
            <input
              id="bank-account-number"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              value={accountNumber}
              disabled={isVerifying}
              placeholder={ins.bankAccountNumberPlaceholder || "Nhập số tài khoản..."}
              onChange={(event) => {
                setAccountNumber(sanitizeAccountNumber(event.target.value))
                setAccountError("")
              }}
              className={`${INPUT_CLASS} ${
                shownAccountError ? "border-red-500 dark:border-red-400" : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            />
            {shownAccountError && <p role="alert" className={ERROR_TEXT_CLASS}>{shownAccountError}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="bank-account-holder" className={FIELD_LABEL_CLASS}>
              {ins.bankAccountHolder || "Tên chủ tài khoản"}
            </label>
            <input
              id="bank-account-holder"
              type="text"
              autoComplete="off"
              value={accountHolderName}
              disabled={isVerifying}
              placeholder={ins.bankAccountHolderPlaceholder || "Nhập tên chủ tài khoản..."}
              onChange={(event) => {
                setAccountHolderName(
                  event.target.value
                    .replace(/đ/g, "D")
                    .replace(/Đ/g, "D")
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .toUpperCase()
                    .slice(0, 70),
                )
                setHolderError("")
              }}
              className={`${INPUT_CLASS} ${
                shownHolderError ? "border-red-500 dark:border-red-400" : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            />
            {shownHolderError && <p role="alert" className={ERROR_TEXT_CLASS}>{shownHolderError}</p>}
          </div>

          <div className="flex items-start gap-2.5 rounded-[7px] bg-[#EFF4FF] px-3.5 py-2.5 dark:bg-blue-950/30">
            <Info size={18} className="mt-0.5 shrink-0 text-[#2E6FE8] dark:text-blue-400" />
            <p className="text-xs leading-5 text-[#667085] dark:text-neutral-300">
              {ins.bankStep1Banner ||
                "Hệ thống sẽ kiểm tra thông tin tài khoản trước khi gửi mã xác thực đến bạn."}
            </p>
          </div>
        </div>
      )}
    </ProfileDrawer>
  )
}

export default BankAccountDrawer

import React, { useState } from "react"
import { AnimatePresence } from "framer-motion"
import {
  Building2,
  ChevronRight,
  ArrowLeft,
  Mail,
  SearchX,
  ShieldCheck,
} from "lucide-react"
import toast from "react-hot-toast"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import Checkbox from "@/shared/components/ui/inputs/Checkbox"
import SearchInput from "@/shared/components/ui/inputs/SearchInput"
import ListItem from "@/shared/components/ui/ListItem"
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation"
import { EmptyState } from "@/shared/components/ui/indicators"
import BankListSkeleton from "./BankListSkeleton"
import BankLogo from "./BankLogo"
import useDebounce from "@/shared/hooks/useDebounce"
import useBankVerification from "../hooks/useBankVerification"
import { useSubmitLock } from "@/shared/hooks/useSubmitLock"
import OtpCodeInput from "@/features/user/components/instructor/approved/contact/OtpCodeInput"
import useResendCountdown, {
  RESEND_COOLDOWN_SECONDS,
  formatCountdown,
} from "@/features/user/components/instructor/approved/contact/useResendCountdown"
import {
  sanitizeAccountNumber,
  isValidAccountNumber,
  normalizeAccountHolderName,
  isValidAccountHolderName,
  maskBankAccountNumber,
} from "../utils/bankAccountUtils"
import {
  useGetBanksQuery,
  useRequestBankAccountOtpMutation,
  useConfirmBankAccountChangeMutation,
} from "../api/instructorBankAccountsApi"

export default function AddBankAccountModal({ isOpen, onClose }) {
  const { t } = useLanguage()
  const ins = t?.profile?.instructor || {}
  const copy = t?.bankAccounts?.modal || {}

  // 1: bank catalog, 2: account details (double entry), 3: email OTP.
  const [step, setStep] = useState(1)
  const [direction, setDirection] = useState(1)
  const [selectedBank, setSelectedBank] = useState(null)
  const [accountNumber, setAccountNumber] = useState("")
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("")
  const [accountHolderName, setAccountHolderName] = useState("")
  const [makePrimary, setMakePrimary] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [challenge, setChallenge] = useState(null)
  const [otpCode, setOtpCode] = useState("")
  const [otpError, setOtpError] = useState("")
  const [requestError, setRequestError] = useState("")

  const { secondsLeft, isCoolingDown, start, reset } = useResendCountdown()
  const { runLocked } = useSubmitLock()

  const debouncedQuery = useDebounce(searchQuery.trim(), 300)
  const isDebouncing = searchQuery.trim() !== debouncedQuery

  const goToStep = (nextStep) => {
    setDirection(nextStep > step ? 1 : -1)
    setStep(nextStep)
  }

  const {
    data: banks = [],
    isLoading: isLoadingBanks,
    isFetching: isFetchingBanks,
  } = useGetBanksQuery({ search: debouncedQuery }, { skip: !isOpen })

  const isListLoading = isLoadingBanks || isFetchingBanks || isDebouncing

  const { cleanedAccountNumber, isAccountNumberValid } = useBankVerification(
    selectedBank,
    accountNumber,
    isOpen && step === 2,
  )

  const cleanedConfirmNumber = sanitizeAccountNumber(confirmAccountNumber)
  const accountsMatch =
    cleanedAccountNumber.length > 0 &&
    cleanedAccountNumber === cleanedConfirmNumber
  const showMismatch =
    confirmAccountNumber.length > 0 && !accountsMatch
  const normalizedHolderName = normalizeAccountHolderName(accountHolderName)
  const holderNameIsValid = isValidAccountHolderName(normalizedHolderName)

  const [requestBankAccountOtp, { isLoading: isRequesting }] =
    useRequestBankAccountOtpMutation()
  const [confirmBankAccountChange, { isLoading: isConfirming }] =
    useConfirmBankAccountChangeMutation()

  const resetForm = () => {
    setStep(1)
    setSelectedBank(null)
    setAccountNumber("")
    setConfirmAccountNumber("")
    setAccountHolderName("")
    setMakePrimary(true)
    setSearchQuery("")
    setChallenge(null)
    setOtpCode("")
    setOtpError("")
    setRequestError("")
    reset()
  }

  const handleCloseModal = () => {
    if (isRequesting || isConfirming) return
    resetForm()
    onClose()
  }

  const resolveError = (err, fallback) => {
    if (err?.status === 429) {
      return (
        err?.data?.message ||
        copy.errorRateLimited ||
        ins.bankOtpAttemptsExceeded ||
        "Bạn đã nhập sai mã xác thực quá số lần cho phép. Vui lòng thử lại sau 15 phút."
      )
    }
    return err?.data?.message || fallback
  }

  const handleRequestOtp = async () => {
    if (isRequesting) return
    if (!selectedBank) {
      toast.error(copy.errorSelectBank || "Vui lòng chọn ngân hàng")
      return
    }
    if (!isValidAccountNumber(cleanedAccountNumber)) {
      toast.error(
        copy.errorMinLength ||
          "Số tài khoản phải có từ 6 đến 19 ký tự chữ và số",
      )
      return
    }
    if (!accountsMatch) {
      toast.error(
        copy.errorAccountMismatch || "Số tài khoản xác nhận không khớp",
      )
      return
    }
    if (!holderNameIsValid) {
      toast.error(
        copy.errorAccountHolder ||
          "Vui lòng nhập tên chủ tài khoản (2 đến 70 ký tự)",
      )
      return
    }

    setRequestError("")
    setOtpError("")
    await runLocked(async () => {
      try {
        const result = await requestBankAccountOtp({
          bankBin: selectedBank.bin,
          accountNumber: cleanedAccountNumber,
          confirmAccountNumber: cleanedConfirmNumber,
          accountHolderName: normalizedHolderName,
          makePrimary,
        }).unwrap()

        setChallenge({
          maskedEmail: result?.maskedEmail || "",
          bankBin: result?.bankBin || selectedBank.bin,
          bankShortName:
            result?.bankShortName || selectedBank.shortName || "",
          bankFullName: result?.bankFullName || selectedBank.fullName || "",
          accountNumberMasked:
            result?.accountNumberMasked ||
            maskBankAccountNumber(cleanedAccountNumber),
          accountHolderNameNormalized:
            result?.accountHolderNameNormalized || normalizedHolderName,
        })
        setOtpCode("")
        start(RESEND_COOLDOWN_SECONDS)
        goToStep(3)
      } catch (err) {
        setRequestError(
          resolveError(
            err,
            copy.errorRequestOtp || "Không thể gửi mã xác thực. Vui lòng thử lại.",
          ),
        )
      }
    })
  }

  const handleConfirmOtp = async () => {
    if (otpCode.length !== 6 || isConfirming) return
    setOtpError("")
    try {
      await confirmBankAccountChange({
        bankBin: challenge?.bankBin || selectedBank?.bin,
        otpCode,
      }).unwrap()
      toast.success(copy.successAdd || "Đã thêm tài khoản ngân hàng")
      resetForm()
      onClose()
    } catch (err) {
      const message = resolveError(
        err,
        copy.errorConfirmOtp ||
          "Không thể xác thực mã OTP. Vui lòng thử lại.",
      )
      setOtpError(message)
      if (err?.status === 429) reset()
    }
  }

  const handleResendOtp = async () => {
    if (isCoolingDown || isRequesting) return
    await handleRequestOtp()
  }

  const modalFooter =
    step === 1 ? null : (
      <div className="flex items-center justify-between gap-2 w-full">
        <PillButton
          variant="secondary"
          disabled={isRequesting || isConfirming}
          onClick={() => goToStep(step - 1)}
          startIcon={<ArrowLeft className="h-4 w-4" />}
        >
          {copy.backBtn || "Quay lại"}
        </PillButton>
        <PillButton
          variant="primary"
          onClick={step === 3 ? handleConfirmOtp : handleRequestOtp}
          loading={step === 3 ? isConfirming : isRequesting}
          disabled={step === 3 && otpCode.length !== 6}
          className="min-w-[140px]"
        >
          {step === 3
            ? copy.otpConfirmBtn || "Xác nhận mã OTP"
            : copy.sendOtpBtn || "Gửi mã xác thực"}
        </PillButton>
      </div>
    )

  return (
    <Modal
      open={isOpen}
      onClose={handleCloseModal}
      title={copy.title || "Thêm tài khoản ngân hàng"}
      footer={modalFooter}
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      className="md:max-w-lg h-[520px] sm:h-[560px]"
    >
      <AnimatePresence initial={false} mode="wait">
        {step === 1 ? (
          /* Step 1: searchable internal NAPAS 247 bank catalog */
          <FluentAnimation
            key="step1"
            animationKey="step1"
            direction={direction === 1 ? "left" : "right"}
            distance={24}
            exit
            className="w-full flex-1 min-h-0 flex flex-col"
          >
            <div className="shrink-0 mb-4 px-4 sm:px-6">
              <SearchInput
                placeholder={
                  copy.searchPlaceholder || "Tìm kiếm tên hoặc mã ngân hàng..."
                }
                value={searchQuery}
                onChange={setSearchQuery}
                className="w-full min-w-0 sm:min-w-0 h-11 text-sm"
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain px-4 sm:px-6">
              {isListLoading ? (
                <BankListSkeleton />
              ) : banks.length === 0 ? (
                <EmptyState
                  variant="component"
                  className="py-8"
                  icon={searchQuery ? SearchX : Building2}
                  title={
                    searchQuery
                      ? (copy.notFound
                          ? copy.notFound.replace("{query}", searchQuery)
                          : `Không tìm thấy kết quả cho "${searchQuery}"`)
                      : (copy.noBanks || "Chưa có danh sách ngân hàng")
                  }
                />
              ) : (
                <div className="flex flex-col gap-1 pb-2">
                  {banks.map((bank) => (
                    <ListItem
                      key={bank.bin || bank.shortName}
                      onClick={() => {
                        setSelectedBank(bank)
                        goToStep(2)
                      }}
                      hoverEffect
                      lines={2}
                      className="rounded-xl"
                      contentClassName="rounded-xl"
                      leftContent={
                        <BankLogo
                          logoKey={bank.logoKey}
                          name={bank.shortName || bank.fullName}
                        />
                      }
                      rightContent={
                        <ChevronRight className="text-neutral-400" />
                      }
                    >
                      <p className="truncate">{bank.shortName}</p>
                      <p className="truncate">
                        {bank.fullName}
                        {bank.bin ? ` · ${bank.bin}` : ""}
                      </p>
                    </ListItem>
                  ))}
                </div>
              )}
            </div>
          </FluentAnimation>
        ) : step === 2 ? (
          /* Step 2: account number + double-entry confirmation + holder name */
          <FluentAnimation
            key="step2"
            animationKey="step2"
            direction={direction === 1 ? "left" : "right"}
            distance={24}
            exit
            className="w-full flex-1 min-h-0 overflow-y-auto overscroll-y-contain pt-1 px-4 sm:px-6"
          >
            <form
              onSubmit={(event) => {
                event.preventDefault()
                handleRequestOtp()
              }}
              className="space-y-5 pb-2"
            >
              {selectedBank && (
                <div className="flex items-center gap-4">
                  <BankLogo
                    logoKey={selectedBank.logoKey}
                    name={selectedBank.shortName || selectedBank.fullName}
                  />
                  <div className="flex flex-col min-w-0">
                    <p className="font-semibold text-neutral-900 dark:text-white truncate">
                      {selectedBank.shortName}
                    </p>
                    <p className="text-sm text-[#606060] dark:text-neutral-400 truncate">
                      {selectedBank.fullName}
                    </p>
                  </div>
                </div>
              )}

              <TextInput
                label={
                  <span>
                    {copy.accountNumberLabel || "Số tài khoản ngân hàng"}{" "}
                    <span className="text-red-500">*</span>
                  </span>
                }
                placeholder={
                  copy.accountNumberPlaceholder ||
                  "Nhập số tài khoản (ví dụ: 1028681234)"
                }
                value={accountNumber}
                onChange={(e) =>
                  setAccountNumber(sanitizeAccountNumber(e.target.value))
                }
                autoCapitalize="characters"
                autoComplete="off"
                variant="semi-round"
                helperText={
                  accountNumber && !isAccountNumberValid
                    ? copy.errorAccountNumberLength ||
                      "Số tài khoản phải có từ 6 đến 19 ký tự chữ và số"
                    : undefined
                }
                helperTextClassName="text-amber-600"
              />

              <TextInput
                label={
                  <span>
                    {copy.confirmAccountNumberLabel ||
                      "Xác nhận số tài khoản"}{" "}
                    <span className="text-red-500">*</span>
                  </span>
                }
                placeholder={
                  copy.confirmAccountNumberPlaceholder ||
                  "Nhập lại số tài khoản để xác nhận"
                }
                value={confirmAccountNumber}
                onChange={(e) =>
                  setConfirmAccountNumber(
                    sanitizeAccountNumber(e.target.value),
                  )
                }
                autoCapitalize="characters"
                autoComplete="off"
                variant="semi-round"
                error={showMismatch}
                helperText={
                  showMismatch
                    ? copy.errorAccountMismatch ||
                      "Số tài khoản xác nhận không khớp"
                    : undefined
                }
              />

              <TextInput
                label={
                  <span>
                    {copy.accountHolderLabel || "Tên chủ tài khoản"}{" "}
                    <span className="text-red-500">*</span>
                  </span>
                }
                placeholder={
                  copy.accountHolderPlaceholder ||
                  "Nhập tên chủ tài khoản (ví dụ: NGUYEN VAN A)"
                }
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
                onBlur={() => setAccountHolderName(normalizedHolderName)}
                autoCapitalize="characters"
                autoComplete="off"
                variant="semi-round"
                helperText={
                  normalizedHolderName
                    ? (copy.accountHolderPreview ||
                        "Tên in trên tài khoản: {name}"
                      ).replace("{name}", normalizedHolderName)
                    : copy.accountHolderHint ||
                      "Không dấu, chữ in hoa (ví dụ: NGUYEN VAN A)"
                }
              />

              <div className="flex items-center gap-2 pt-1">
                <Checkbox
                  id="makePrimary"
                  checked={makePrimary}
                  onChange={(e) => setMakePrimary(e.target.checked)}
                />
                <label
                  htmlFor="makePrimary"
                  className="text-sm font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                >
                  {copy.defaultCheckboxLabel ||
                    "Đặt làm tài khoản mặc định nhận thanh toán"}
                </label>
              </div>

              {requestError && (
                <p role="alert" className="text-xs text-red-500">
                  {requestError}
                </p>
              )}
            </form>
          </FluentAnimation>
        ) : (
          /* Step 3: encrypted email OTP (60s cooldown, 5 failures => 429 lockout) */
          <FluentAnimation
            key="step3"
            animationKey="step3"
            direction={direction === 1 ? "left" : "right"}
            distance={24}
            exit
            className="w-full flex-1 min-h-0 overflow-y-auto overscroll-y-contain pt-1 px-4 sm:px-6"
          >
            <div className="flex flex-col gap-4 pb-2">
              <div className="rounded-xl border border-border dark:border-[#3F3F3F] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-secondary dark:text-neutral-400">
                    {copy.bankLabel || "Ngân hàng"}
                  </span>
                  <span className="font-semibold text-sm">
                    {challenge?.bankShortName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-secondary dark:text-neutral-400">
                    {copy.newAccountNumber || "Số tài khoản mới"}
                  </span>
                  <span className="font-mono font-semibold text-sm tracking-widest">
                    {challenge?.accountNumberMasked}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-secondary dark:text-neutral-400">
                    {copy.accountHolderLabel || "Tên chủ tài khoản"}
                  </span>
                  <span className="font-semibold text-sm break-all text-right">
                    {challenge?.accountHolderNameNormalized}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Mail
                  size={18}
                  className="shrink-0 text-neutral-700 dark:text-neutral-300"
                />
                <span className="text-sm font-semibold">
                  {challenge?.maskedEmail || "—"}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold">
                  {copy.otpInputLabel || "Nhập mã xác thực (OTP)"}
                </span>
                <OtpCodeInput
                  value={otpCode}
                  onChange={(next) => {
                    setOtpCode(next)
                    setOtpError("")
                  }}
                  disabled={isConfirming}
                  error={Boolean(otpError)}
                  ariaLabel={copy.otpInputLabel || "Nhập mã xác thực (OTP)"}
                  describedBy={otpError ? "add-bank-otp-error" : undefined}
                />
                {otpError && (
                  <p
                    id="add-bank-otp-error"
                    role="alert"
                    className="text-xs text-red-500"
                  >
                    {otpError}
                  </p>
                )}
              </div>

              {requestError && (
                <p
                  id="add-bank-request-error"
                  role="alert"
                  className="text-xs text-red-500"
                >
                  {requestError}
                </p>
              )}

              <div className="flex items-center gap-2">
                {isCoolingDown && (
                  <span className="text-xs text-secondary dark:text-neutral-400">
                    {(
                      copy.otpResendCountdown || "Gửi lại mã sau {time}"
                    ).replace("{time}", formatCountdown(secondsLeft))}
                  </span>
                )}
                <span className="flex-1" />
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isCoolingDown || isRequesting}
                  className={`min-h-[44px] px-2 text-xs font-semibold transition-colors ${
                    isCoolingDown
                      ? "cursor-not-allowed text-neutral-400 dark:text-neutral-500"
                      : "text-cath-red-700 hover:underline dark:text-red-400"
                  }`}
                >
                  {copy.otpResendBtn || "Gửi lại mã"}
                </button>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-[#EFF4FF] dark:bg-blue-950/30 px-3 py-2">
                <ShieldCheck
                  size={16}
                  className="mt-0.5 shrink-0 text-[#2E6FE8] dark:text-blue-400"
                />
                <p className="text-[11px] leading-4 text-[#667085] dark:text-neutral-300">
                  {copy.otpLockoutHint ||
                    "Nhập sai mã 5 lần, xác thực sẽ bị tạm khóa trong 15 phút."}
                </p>
              </div>
            </div>
          </FluentAnimation>
        )}
      </AnimatePresence>
    </Modal>
  )
}

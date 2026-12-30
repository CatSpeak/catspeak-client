import React, { useState, useEffect } from "react"
import { Hash, RefreshCw } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import PillButton from "@/shared/components/ui/buttons/PillButton"

const ProfileOtpModal = ({
  open,
  onClose,
  email,
  onVerify,
  isVerifying,
  onResend,
  isResending,
  t = {},
  title,
}) => {
  const [otp, setOtp] = useState("")
  const [validationError, setValidationError] = useState("")
  const [successMsg, setSuccessMsg] = useState("")
  const [errorMsg, setErrorMsg] = useState("")

  const profileText = t.profile?.personalInfo || {}
  const authText = t.auth || {}

  useEffect(() => {
    if (open) {
      setOtp("")
      setValidationError("")
      setSuccessMsg("")
      setErrorMsg("")
    }
  }, [open])

  const handleSubmit = (e) => {
    e.preventDefault()
    setValidationError("")
    setErrorMsg("")
    setSuccessMsg("")

    const otpValue = otp.trim()
    if (!otpValue) {
      setValidationError(authText.validationOtpRequired || "Vui lòng nhập mã OTP!")
      return
    }
    if (otpValue.length !== 6) {
      setValidationError(authText.validationOtpLength || "Mã OTP phải có 6 chữ số")
      return
    }

    onVerify(otpValue, {
      setError: (msg) => setErrorMsg(msg),
      setSuccess: (msg) => setSuccessMsg(msg),
    })
  }

  const handleResend = async () => {
    setValidationError("")
    setErrorMsg("")
    setSuccessMsg("")
    try {
      await onResend()
      setSuccessMsg(
        authText.otpResentSuccess || "Mã OTP đã được gửi lại thành công",
      )
    } catch (err) {
      setErrorMsg(err?.message || "Không thể gửi lại OTP.")
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="pb-6">
        <h2 className="mb-2 text-center text-3xl font-bold text-[#8f0d15] dark:text-red-400">
          {title || authText.verifyEmailTitle || "Xác minh Email"}
        </h2>
        <p className="mb-6 text-center text-sm text-[#475467] dark:text-neutral-300">
          {profileText.otpSentToEmail ||
            "Chúng tôi đã gửi mã xác nhận 6 chữ số đến email của bạn"}{" "}
          {email && (
            <strong className="text-[#101828] dark:text-white">{email}</strong>
          )}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label
              htmlFor="profile-otp-code"
              className="mb-1.5 block text-sm font-medium text-[#344054] dark:text-neutral-200"
            >
              {authText.otpLabel || profileText.otpLabel || "Mã OTP"}
            </label>
            <TextInput
              id="profile-otp-code"
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              focusVariant="settings"
              icon={Hash}
              placeholder={authText.otpPlaceholder || "Nhập mã OTP 6 chữ số"}
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value)
                setValidationError("")
                setErrorMsg("")
              }}
              error={validationError}
              className="[&_input]:text-center [&_input]:!text-lg [&_input]:!tracking-[0.5em]"
            />
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-red-100 dark:bg-rose-950/40 py-2 px-3 text-sm text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p
              role="status"
              className="mb-4 rounded-lg bg-green-100 dark:bg-emerald-950/40 py-2 px-3 text-sm text-green-700 dark:text-emerald-300"
            >
              {successMsg}
            </p>
          )}

          <PillButton
            type="submit"
            variant="primary"
            fullWidth
            disabled={isVerifying}
            loading={isVerifying}
            loadingText={profileText.verifyAndSave || "Xác minh & Lưu"}
            className="mb-4 w-full"
          >
            {profileText.verifyAndSave || "Xác minh & Lưu"}
          </PillButton>

          <div className="flex flex-wrap items-center justify-center gap-x-1 text-center text-sm">
            <span className="text-[#475467] dark:text-neutral-300">
              {authText.didntReceiveCode || "Không nhận được mã?"}
            </span>
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#990011] dark:text-red-300 underline underline-offset-2 hover:text-[#7A000E] dark:hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isResending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : null}
              {authText.resendOtp || "Gửi lại OTP"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}

export default ProfileOtpModal

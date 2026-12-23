import React, { useRef } from "react"
import { useAuth } from "@/features/auth"
import { useChangePassword } from "../hooks/useChangePassword"
import ProfileOtpModal from "./ProfileOtpModal"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { SETTINGS_LABEL_TEXT } from "@/shared/constants/settingsTokens"
import {
  SettingsReadRow,
  SettingsSectionCard,
} from "./SettingsSectionCard"

const ChangePasswordSection = ({ t = {} }) => {
  const { user } = useAuth()

  const {
    isEditing,
    isLoading,
    isSendingOtp,
    error,
    isOtpModalOpen,
    setIsOtpModalOpen,
    formData,
    isNewPasswordValid,
    isConfirmPasswordValid,
    handleEdit,
    handleCancel,
    handleChange,
    handleSave,
    handleOtpVerify,
    handleOtpResend,
  } = useChangePassword(t)

  const containerRef = useRef(null)

  const isDirty = Boolean(
    formData.currentPassword ||
      formData.newPassword ||
      formData.confirmPassword,
  )
  const isSubmitting = isLoading || isSendingOtp

  const onEditClick = () => {
    handleEdit()
    setTimeout(() => {
      containerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      })
    }, 100)
  }

  const personalInfoText = t.profile?.personalInfo || {}
  const passwordLabel = personalInfoText.password || "Mật khẩu"

  const newPasswordError =
    formData.newPassword && isNewPasswordValid === false
      ? formData.newPassword === formData.currentPassword
        ? personalInfoText.newPasswordSameAsCurrent ||
          "Mật khẩu mới không được trùng với mật khẩu hiện tại"
        : personalInfoText.newPasswordMinLength ||
          "Mật khẩu mới phải có ít nhất 6 ký tự"
      : undefined

  const confirmPasswordError =
    formData.confirmPassword && isConfirmPasswordValid === false
      ? personalInfoText.passwordsMismatch ||
        "Mật khẩu xác nhận không khớp"
      : undefined

  return (
    <div ref={containerRef}>
      <SettingsSectionCard
        title={
          personalInfoText.passwordTitle || passwordLabel || "Mật khẩu"
        }
        isEditing={isEditing}
        onEdit={onEditClick}
        editLabel={personalInfoText.edit || "Chỉnh sửa"}
        isDirty={isDirty}
        isSaving={isSubmitting}
        onSave={handleSave}
        onCancel={handleCancel}
        saveLabel={personalInfoText.save || "Lưu"}
        cancelLabel={personalInfoText.cancel || "Hủy"}
      >
        {!isEditing ? (
          <SettingsReadRow label={passwordLabel}>
            <span className="tracking-widest">••••••••••••</span>
          </SettingsReadRow>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="change-current-password"
                className={SETTINGS_LABEL_TEXT}
              >
                {personalInfoText.currentPassword ||
                  "Mật khẩu hiện tại"}
              </label>
              <TextInput
                id="change-current-password"
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                value={formData.currentPassword}
                onChange={handleChange}
                focusVariant="settings"
                placeholder={
                  personalInfoText.enterCurrentPassword ||
                  personalInfoText.currentPassword ||
                  "Nhập mật khẩu hiện tại..."
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="change-new-password"
                  className={SETTINGS_LABEL_TEXT}
                >
                  {personalInfoText.newPassword || "Mật khẩu mới"}
                </label>
                <TextInput
                  id="change-new-password"
                  type="password"
                  name="newPassword"
                  autoComplete="new-password"
                  value={formData.newPassword}
                  onChange={handleChange}
                  focusVariant="settings"
                  placeholder={
                    personalInfoText.enterNewPassword ||
                    personalInfoText.newPassword ||
                    "Nhập mật khẩu mới..."
                  }
                  error={newPasswordError}
                  helperText={
                    isNewPasswordValid === true
                      ? personalInfoText.newPasswordLengthValid ||
                        "Độ dài mật khẩu hợp lệ"
                      : undefined
                  }
                  helperTextClassName={
                    isNewPasswordValid === true
                      ? "text-green-600 dark:text-green-400"
                      : undefined
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="change-confirm-password"
                  className={SETTINGS_LABEL_TEXT}
                >
                  {personalInfoText.confirmPassword ||
                    "Xác nhận mật khẩu mới"}
                </label>
                <TextInput
                  id="change-confirm-password"
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  focusVariant="settings"
                  placeholder={
                    personalInfoText.enterConfirmPassword ||
                    personalInfoText.confirmPassword ||
                    "Nhập lại mật khẩu mới..."
                  }
                  error={confirmPasswordError}
                  helperText={
                    isConfirmPasswordValid === true
                      ? personalInfoText.passwordsMatch ||
                        "Mật khẩu xác nhận khớp"
                      : undefined
                  }
                  helperTextClassName={
                    isConfirmPasswordValid === true
                      ? "text-green-600 dark:text-green-400"
                      : undefined
                  }
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400 px-1">
                {error}
              </p>
            )}
          </div>
        )}
      </SettingsSectionCard>

      <ProfileOtpModal
        open={isOtpModalOpen}
        onClose={() => setIsOtpModalOpen(false)}
        email={user?.email}
        onVerify={handleOtpVerify}
        isVerifying={isLoading}
        onResend={handleOtpResend}
        isResending={isSendingOtp}
        t={t}
      />
    </div>
  )
}

export default ChangePasswordSection

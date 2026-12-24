import React from "react"
import { Link } from "react-router-dom"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { SETTINGS_LABEL_TEXT } from "@/shared/constants/settingsTokens"
import {
  SettingsReadRow,
  SettingsSectionCard,
} from "./SettingsSectionCard"

const USERNAME_COOLDOWN_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

const getRemainingCooldownDays = (lastUsernameUpdate) => {
  if (!lastUsernameUpdate) return 0
  const lastDate = new Date(lastUsernameUpdate)
  if (Number.isNaN(lastDate.getTime())) return 0
  const nextAllowed = lastDate.getTime() + USERNAME_COOLDOWN_DAYS * DAY_MS
  const remaining = nextAllowed - Date.now()
  if (remaining <= 0) return 0
  return Math.max(1, Math.ceil(remaining / DAY_MS))
}

const AccountCredentialsForm = ({
  formData = {},
  profileData,
  editingField,
  isUpdating,
  isDirty = false,
  onEdit,
  onCancel,
  onSave,
  onChange,
  errors = {},
  t = {},
}) => {
  const personalInfoText = t.profile?.personalInfo || {}
  const isEditing =
    editingField === "credentials" || editingField === "username"

  const lastUsernameUpdate =
    profileData?.lastUsernameUpdate || profileData?.LastUsernameUpdate
  const remainingDays = getRemainingCooldownDays(lastUsernameUpdate)
  const isCoolingDown = remainingDays > 0
  const cooldownText = isCoolingDown
    ? (
        personalInfoText.usernameCooldownRemaining ||
        "Có thể đổi lại sau {days} ngày"
      ).replace("{days}", String(remainingDays))
    : personalInfoText.usernameAvailable ||
      "Bạn có thể đổi tên đăng nhập ngay bây giờ"
  const cooldownClass = isCoolingDown
    ? "text-amber-700 dark:text-amber-300"
    : "text-emerald-700 dark:text-emerald-300"

  const usernameValue =
    profileData?.username || formData?.username || ""
  const usernameInputValue = formData.username || ""

  return (
    <SettingsSectionCard
      title={personalInfoText.usernameSectionTitle || "Tên đăng nhập"}
      isEditing={isEditing}
      onEdit={() => onEdit?.("credentials")}
      editLabel={personalInfoText.edit || "Chỉnh sửa"}
      isDirty={isDirty}
      isSaving={isUpdating}
      onSave={() => onSave?.("credentials")}
      onCancel={onCancel}
      saveLabel={personalInfoText.save || "Lưu"}
      cancelLabel={personalInfoText.cancel || "Hủy"}
    >
      {!isEditing ? (
        <SettingsReadRow
          label={personalInfoText.username || "Tên đăng nhập"}
        >
          <div className="flex flex-col gap-1">
            <span className="font-medium break-all">
              {usernameValue
                ? `@${usernameValue}`
                : personalInfoText.notProvided || "Chưa cập nhật"}
            </span>
            <p className={`text-xs sm:text-sm ${cooldownClass}`}>
              {cooldownText}
            </p>
          </div>
        </SettingsReadRow>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-username" className={SETTINGS_LABEL_TEXT}>
              {personalInfoText.username || "Tên đăng nhập"}
            </label>
            <TextInput
              id="profile-username"
              name="username"
              value={usernameInputValue}
              onChange={onChange}
              disabled={isUpdating}
              focusVariant="settings"
              placeholder={
                personalInfoText.enterUsername || "Nhập tên đăng nhập..."
              }
              error={errors?.username}
            />
            <p className={`text-xs font-medium ${cooldownClass}`}>
              {cooldownText}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="profile-username-password"
              className={SETTINGS_LABEL_TEXT}
            >
              {personalInfoText.currentPassword || "Mật khẩu hiện tại"}
            </label>
            <TextInput
              id="profile-username-password"
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              value={formData.currentPassword || ""}
              onChange={onChange}
              disabled={isUpdating}
              focusVariant="settings"
              placeholder={
                personalInfoText.enterCurrentPassword ||
                "Nhập mật khẩu hiện tại..."
              }
              error={errors?.currentPassword}
            />
            <p className="text-xs text-[#475467] dark:text-neutral-300">
              {personalInfoText.currentPasswordHintGoogle ||
                "Tài khoản Google cần dùng Quên mật khẩu để đặt mật khẩu trước khi đổi tên người dùng."}
            </p>
            <p className="text-xs text-[#475467] dark:text-neutral-300">
              {personalInfoText.forgotPasswordHint ||
                "Quên mật khẩu hiện tại?"}{" "}
              <Link
                to="/reset-password"
                className="rounded font-semibold text-[#990011] dark:text-red-300 underline underline-offset-2 hover:text-[#7A000E] dark:hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40"
              >
                {personalInfoText.resetPasswordLink || "Đặt lại mật khẩu"}
              </Link>
            </p>
          </div>
        </div>
      )}
    </SettingsSectionCard>
  )
}

export default AccountCredentialsForm

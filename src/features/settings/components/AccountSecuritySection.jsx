import React from "react"
import { ChevronDown } from "lucide-react"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import Dropdown from "@/shared/components/ui/Dropdown"
import { phonePrefixes } from "@/shared/constants/countriesOptions"
import {
  SETTINGS_INPUT_BASE,
  SETTINGS_LABEL_TEXT,
} from "@/shared/constants/settingsTokens"
import { formatPhoneWithPrefix } from "../utils/profileValidation"
import {
  SettingsReadRow,
  SettingsSectionCard,
} from "./SettingsSectionCard"

const BADGE_BASE_CLASS =
  "whitespace-nowrap shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
const BADGE_SUCCESS_CLASS =
  "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700/50"
const BADGE_WARNING_CLASS =
  "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700/50"
const BADGE_NEUTRAL_CLASS =
  "bg-gray-100 text-[#475467] border border-gray-200 dark:bg-[#262626] dark:text-neutral-300 dark:border-[#3A3A3A]"

const PREFIX_TRIGGER_CLASS = `${SETTINGS_INPUT_BASE} flex items-center justify-between gap-1.5 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/25 dark:focus-visible:ring-red-400/40`

const AccountSecuritySection = ({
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
  isTeacherAccount = false,
}) => {
  if (isTeacherAccount) return null

  const personalInfoText = t.profile?.personalInfo || {}
  const isEditingSecurity = editingField === "securityInfo"
  const notProvided = personalInfoText.notProvided || "Chưa cập nhật"

  const emailValue = profileData?.email ?? formData?.email ?? ""
  const emailVerified = Boolean(
    profileData?.isEmailVerified ?? profileData?.IsEmailVerified,
  )
  const emailBadgeLabel = emailVerified
    ? personalInfoText.emailVerified || "Đã xác thực"
    : personalInfoText.emailUnverified || "Chưa xác thực"

  const phoneSource =
    profileData?.phoneNumber ?? formData?.phoneNumber ?? ""
  const displayPhone = String(phoneSource).trim()
    ? formatPhoneWithPrefix(formData?.phonePrefix, phoneSource)
    : ""
  const hasPhone = Boolean(String(phoneSource).trim())
  const phoneBadgeLabel = hasPhone
    ? personalInfoText.phoneLinked || "Đã liên kết"
    : personalInfoText.phoneNotAdded || "Chưa thêm"

  const selectedPrefix = phonePrefixes.find(
    (prefix) => prefix.value === formData.phonePrefix,
  )

  return (
    <SettingsSectionCard
      title={
        personalInfoText.contactAndVerification || "Liên hệ & Xác minh"
      }
      isEditing={isEditingSecurity}
      onEdit={() => onEdit?.("securityInfo")}
      editLabel={personalInfoText.edit || "Chỉnh sửa"}
      isDirty={isDirty}
      isSaving={isUpdating}
      onSave={() => onSave?.("securityInfo")}
      onCancel={onCancel}
      saveLabel={personalInfoText.save || "Lưu"}
      cancelLabel={personalInfoText.cancel || "Hủy"}
    >
      {!isEditingSecurity ? (
        <div className="flex flex-col">
          <SettingsReadRow label={personalInfoText.email || "Email"}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-all">{emailValue || notProvided}</span>
              <span
                className={`${BADGE_BASE_CLASS} ${
                  emailVerified
                    ? BADGE_SUCCESS_CLASS
                    : BADGE_WARNING_CLASS
                }`}
              >
                {emailBadgeLabel}
              </span>
            </div>
          </SettingsReadRow>
          <SettingsReadRow
            label={personalInfoText.phoneNumber || "Số điện thoại"}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-all">{displayPhone || notProvided}</span>
              <span
                className={`${BADGE_BASE_CLASS} ${
                  hasPhone ? BADGE_SUCCESS_CLASS : BADGE_NEUTRAL_CLASS
                }`}
              >
                {phoneBadgeLabel}
              </span>
            </div>
          </SettingsReadRow>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="profile-email" className={SETTINGS_LABEL_TEXT}>
              {personalInfoText.email || "Email"}
            </label>
            <TextInput
              id="profile-email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email || ""}
              onChange={onChange}
              disabled={isUpdating}
              focusVariant="settings"
              placeholder={
                personalInfoText.enterEmail || "Nhập địa chỉ email..."
              }
              error={errors?.email}
            />
          </div>

          <div className="grid grid-cols-[minmax(0,130px)_minmax(0,1fr)] gap-3 sm:col-span-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-phone-prefix"
                className={SETTINGS_LABEL_TEXT}
              >
                {personalInfoText.phonePrefixLabel ||
                  personalInfoText.phonePrefix ||
                  "Mã vùng"}
              </label>
              <Dropdown
                options={phonePrefixes}
                value={formData.phonePrefix || ""}
                onChange={(val) =>
                  onChange?.({ target: { name: "phonePrefix", value: val } })
                }
                disabled={isUpdating}
                enableSearch={true}
                searchPlaceholder={
                  personalInfoText.searchPhoneCode || "Tìm kiếm mã vùng..."
                }
                dropdownClassName="w-full min-w-[260px] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb:hover]:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px]"
                trigger={(isOpen, selectedOption, toggleDropdown) => (
                  <button
                    type="button"
                    id="profile-phone-prefix"
                    disabled={isUpdating}
                    onClick={toggleDropdown}
                    aria-haspopup="listbox"
                    aria-expanded={isOpen}
                    className={PREFIX_TRIGGER_CLASS}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="text-base leading-none shrink-0">
                        {(selectedOption || selectedPrefix)?.icon}
                      </span>
                      <span className="text-base sm:text-sm text-[#101828] dark:text-neutral-100 truncate">
                        {(selectedOption || selectedPrefix)?.value ||
                          formData.phonePrefix ||
                          "+84"}
                      </span>
                    </span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-[#667085] dark:text-neutral-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                )}
                renderOption={(option, isSelected) => (
                  <div
                    className={`w-full h-10 px-3 text-left text-sm flex items-center gap-3 rounded-lg ${
                      isSelected
                        ? "bg-[#F6F6F6] dark:bg-[#272727] dark:text-white font-semibold"
                        : "hover:bg-[#F6F6F6] dark:hover:bg-[#272727] dark:text-neutral-200"
                    }`}
                  >
                    <span className="text-base shrink-0">{option.icon}</span>
                    <span className="truncate flex-1">{option.label}</span>
                    <span className="text-[#475467] dark:text-neutral-300 shrink-0">
                      {option.value}
                    </span>
                  </div>
                )}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-phone-number"
                className={SETTINGS_LABEL_TEXT}
              >
                {personalInfoText.phoneNumber || "Số điện thoại"}
              </label>
              <TextInput
                id="profile-phone-number"
                type="tel"
                name="phoneNumber"
                autoComplete="tel"
                value={formData.phoneNumber || ""}
                onChange={onChange}
                disabled={isUpdating}
                focusVariant="settings"
                placeholder={
                  personalInfoText.enterPhoneNumber ||
                  "Nhập số điện thoại..."
                }
                error={errors?.phoneNumber}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label
              htmlFor="profile-security-password"
              className={SETTINGS_LABEL_TEXT}
            >
              {personalInfoText.currentPassword || "Mật khẩu hiện tại"}
            </label>
            <TextInput
              id="profile-security-password"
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
                "Tài khoản Google cần dùng Quên mật khẩu để đặt mật khẩu trước khi đổi email hoặc tên người dùng."}
            </p>
          </div>
        </div>
      )}
    </SettingsSectionCard>
  )
}

export default AccountSecuritySection

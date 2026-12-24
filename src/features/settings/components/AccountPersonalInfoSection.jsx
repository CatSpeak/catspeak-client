import React from "react"
import { Link } from "react-router-dom"
import { ChevronDown, Info } from "lucide-react"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { DatePicker } from "@/shared/components/ui/inputs"
import Dropdown from "@/shared/components/ui/Dropdown"
import {
  countryOptions,
  getCountryLabel,
  getCountryOption,
} from "@/shared/constants/countriesOptions"
import { getTimezoneOptions } from "@/shared/constants/timezones"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  SETTINGS_CARD_CLASS,
  SETTINGS_INPUT_BASE,
  SETTINGS_LABEL_TEXT,
} from "@/shared/constants/settingsTokens"
import {
  SettingsReadRow,
  SettingsSectionCard,
} from "./SettingsSectionCard"

const DROPDOWN_TRIGGER_CLASS = `${SETTINGS_INPUT_BASE} flex items-center justify-between gap-2 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/25 dark:focus-visible:ring-red-400/40`

const AccountPersonalInfoSection = ({
  formData = {},
  profileData,
  editingField,
  isUpdating,
  isDirty = false,
  onEdit,
  onCancel,
  onSave,
  onChange,
  onCountryChange,
  errors = {},
  t = {},
  isTeacherAccount = false,
}) => {
  const { language = "vi" } = useLanguage() || {}
  const personalInfoText = t.profile?.personalInfo || {}
  const bioText = t.profile?.bio || {}
  const isEditingPersonal =
    !isTeacherAccount && editingField === "personalInfo"
  const notProvided = personalInfoText.notProvided || "Chưa cập nhật"

  if (isTeacherAccount) {
    return (
      <section className={`${SETTINGS_CARD_CLASS} p-5 sm:p-6`}>
        <h2 className="text-base sm:text-lg font-semibold text-[#101828] dark:text-white mb-4">
          {personalInfoText.title || "Thông tin cá nhân"}
        </h2>
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-4 text-sm text-blue-900 dark:border-blue-500/30 dark:bg-blue-950/30 dark:text-blue-100">
          <div className="flex items-start gap-2.5">
            <Info className="w-5 h-5 shrink-0 mt-0.5 text-blue-700 dark:text-blue-300" />
            <div className="min-w-0 flex-1">
              <p className="leading-relaxed">
                {personalInfoText.teacherManagedNotice ||
                  "Bạn đang sử dụng tài khoản Giáo viên. Thông tin cá nhân, Email, Số điện thoại, Tài khoản ngân hàng và CCCD được quản lý tập trung tại Hồ sơ giáo viên."}
              </p>
              <Link
                to="/setting/instructor"
                className="mt-2 inline-flex min-h-[44px] sm:min-h-[40px] items-center rounded-lg font-semibold text-[#990011] dark:text-red-300 underline underline-offset-2 hover:text-[#7A000E] dark:hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40"
              >
                {personalInfoText.teacherManagedLinkLabel ||
                  "Mở Hồ sơ giáo viên"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  const profileSource = profileData ?? formData ?? {}
  const readName = profileSource.fullName || ""
  const readCountry = profileSource.country
    ? getCountryLabel(profileSource.country, "", language) ||
      profileSource.country
    : ""
  const timeZoneOptions = getTimezoneOptions(language)
  const readTimeZone =
    timeZoneOptions.find((option) => option.value === profileSource.timeZone)
      ?.label ||
    profileSource.timeZone ||
    ""
  const readDateOfBirth = profileSource.dateOfBirth
    ? String(profileSource.dateOfBirth).split("T")[0]
    : ""
  const readAddress = profileSource.address || ""
  const readBio = profileSource.bio || ""
  const bioValue = formData.bio || ""
  const bioLength = bioValue.trim().length
  const bioTooLong = bioLength > 300
  const formattedDateOfBirth = formData.dateOfBirth
    ? String(formData.dateOfBirth).split("T")[0]
    : ""

  const readRows = (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 gap-4"
      style={{ rowGap: 0 }}
    >
      <SettingsReadRow
        className="sm:col-span-2"
        label={personalInfoText.fullName || "Họ và tên"}
        value={readName || notProvided}
      />
      <SettingsReadRow
        className="sm:col-span-2"
        label={personalInfoText.country || "Quốc gia"}
        value={
          profileSource.country
            ? readCountry || notProvided
            : notProvided
        }
      />
      <SettingsReadRow
        className="sm:col-span-2"
        label={
          personalInfoText.timeZone || t.nav?.timezoneTitle || "Múi giờ"
        }
        value={
          profileSource.timeZone
            ? readTimeZone || notProvided
            : notProvided
        }
      />
      <SettingsReadRow
        className="sm:col-span-2"
        label={
          personalInfoText.dateOfBirth ||
          t.auth?.dateOfBirthLabel ||
          "Ngày sinh"
        }
        value={readDateOfBirth || notProvided}
      />
      <SettingsReadRow
        className="sm:col-span-2"
        label={personalInfoText.address || "Địa chỉ"}
      >
        <span className="whitespace-pre-wrap break-words">
          {readAddress || notProvided}
        </span>
      </SettingsReadRow>
      <SettingsReadRow
        className="sm:col-span-2"
        label={bioText.label || "Giới thiệu cá nhân (Bio)"}
      >
        <span className="whitespace-pre-wrap break-words">
          {readBio || notProvided}
        </span>
      </SettingsReadRow>
    </div>
  )

  return (
    <SettingsSectionCard
      title={personalInfoText.title || "Thông tin cá nhân"}
      isEditing={isEditingPersonal}
      onEdit={() => onEdit?.("personalInfo")}
      editLabel={personalInfoText.edit || "Chỉnh sửa"}
      isDirty={isDirty}
      isSaving={isUpdating}
      onSave={() => onSave?.("personalInfo")}
      onCancel={onCancel}
      saveLabel={personalInfoText.save || "Lưu"}
      cancelLabel={personalInfoText.cancel || "Hủy"}
    >
      {!isEditingPersonal ? (
        readRows
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="profile-fullName" className={SETTINGS_LABEL_TEXT}>
              {personalInfoText.fullName || "Họ và tên"}
            </label>
            <TextInput
              id="profile-fullName"
              name="fullName"
              value={formData.fullName || ""}
              onChange={onChange}
              disabled={isUpdating}
              focusVariant="settings"
              placeholder={
                personalInfoText.enterFullName || "Nhập họ và tên..."
              }
              error={errors?.fullName}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-country" className={SETTINGS_LABEL_TEXT}>
              {personalInfoText.country || "Quốc gia"}
            </label>
            <Dropdown
              fullWidth
              options={countryOptions}
              value={getCountryOption(formData.country)?.value || formData.country || ""}
              onChange={(val) => onCountryChange?.(val)}
              disabled={isUpdating}
              enableSearch={true}
              searchPlaceholder={
                personalInfoText.searchCountry || "Tìm kiếm quốc gia..."
              }
              placeholder={
                personalInfoText.selectCountry || "Chọn quốc gia"
              }
              trigger={(isOpen, selectedOption, toggle) => (
                <button
                  type="button"
                  id="profile-country"
                  onClick={toggle}
                  disabled={isUpdating}
                  aria-haspopup="listbox"
                  aria-expanded={isOpen}
                  className={`${DROPDOWN_TRIGGER_CLASS} ${
                    errors?.country ? "!border-red-500" : ""
                  }`}
                >
                  <div className="flex items-center gap-2 text-base sm:text-sm truncate min-w-0 flex-1">
                    {selectedOption?.icon}
                    <span
                      className={`truncate ${
                        selectedOption
                          ? "text-[#101828] dark:text-neutral-100"
                          : "text-[#667085] dark:text-neutral-400"
                      }`}
                    >
                      {selectedOption
                        ? selectedOption.label
                        : personalInfoText.selectCountry || "Chọn quốc gia"}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#667085] dark:text-neutral-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            />
            {errors?.country && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-300">
                {errors.country}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-timeZone" className={SETTINGS_LABEL_TEXT}>
              {personalInfoText.timeZone || t.nav?.timezoneTitle || "Múi giờ"}
            </label>
            <Dropdown
              fullWidth
              options={timeZoneOptions}
              value={formData.timeZone || ""}
              onChange={(val) =>
                onChange?.({ target: { name: "timeZone", value: val } })
              }
              disabled={isUpdating}
              enableSearch={true}
              searchPlaceholder={
                personalInfoText.searchTimeZone ||
                t.nav?.timezoneSelect ||
                "Chọn múi giờ"
              }
              placeholder={
                personalInfoText.selectTimeZone ||
                t.nav?.timezoneSelect ||
                "Chọn múi giờ"
              }
              trigger={(isOpen, selectedOption, toggle) => (
                <button
                  type="button"
                  id="profile-timeZone"
                  onClick={toggle}
                  disabled={isUpdating}
                  aria-haspopup="listbox"
                  aria-expanded={isOpen}
                  className={DROPDOWN_TRIGGER_CLASS}
                >
                  <span
                    className={`truncate min-w-0 flex-1 ${
                      selectedOption
                        ? "text-[#101828] dark:text-neutral-100"
                        : "text-[#667085] dark:text-neutral-400"
                    }`}
                  >
                    {selectedOption
                      ? selectedOption.label
                      : personalInfoText.selectTimeZone ||
                        t.nav?.timezoneSelect ||
                        "Chọn múi giờ"}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#667085] dark:text-neutral-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="profile-dateOfBirth"
              className={SETTINGS_LABEL_TEXT}
            >
              {personalInfoText.dateOfBirth ||
                t.auth?.dateOfBirthLabel ||
                "Ngày sinh"}
            </label>
            <DatePicker
              id="profile-dateOfBirth"
              value={formattedDateOfBirth}
              onChange={(d) => {
                if (!d) return
                const formattedDate =
                  d.getFullYear() +
                  "-" +
                  String(d.getMonth() + 1).padStart(2, "0") +
                  "-" +
                  String(d.getDate()).padStart(2, "0")
                onChange?.({
                  target: { name: "dateOfBirth", value: formattedDate },
                })
              }}
              disabled={isUpdating}
              error={Boolean(errors?.dateOfBirth)}
              className={`w-full flex [&>button]:!rounded-lg [&>button]:!min-h-[44px] sm:[&>button]:!min-h-[40px] sm:[&>button]:!h-10 [&>button]:!pl-3.5 [&>button]:!pr-3 [&>button]:!text-base sm:[&>button]:!text-sm [&>button]:focus-visible:!outline-none [&>button]:focus-visible:!ring-2 [&>button]:focus-visible:!ring-[#990011]/25 dark:[&>button]:focus-visible:!ring-red-400/40 ${
                errors?.dateOfBirth
                  ? "[&>button]:!border-red-500"
                  : "[&>button]:!border-[#D0D5DD] dark:[&>button]:!border-[#3F3F3F]"
              }`}
            />
            {errors?.dateOfBirth && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-300">
                {errors.dateOfBirth}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="profile-address" className={SETTINGS_LABEL_TEXT}>
              {personalInfoText.address || "Địa chỉ"}
            </label>
            <TextInput
              id="profile-address"
              name="address"
              value={formData.address || ""}
              onChange={onChange}
              disabled={isUpdating}
              focusVariant="settings"
              placeholder={
                personalInfoText.enterAddress || "Nhập địa chỉ của bạn..."
              }
              error={errors?.address}
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="profile-bio" className={SETTINGS_LABEL_TEXT}>
                {bioText.label || "Giới thiệu cá nhân (Bio)"}
              </label>
              <span
                className={`text-xs font-medium tabular-nums ${
                  bioTooLong
                    ? "text-red-500"
                    : "text-[#475467] dark:text-neutral-300"
                }`}
              >
                {bioLength}/300
              </span>
            </div>
            <textarea
              id="profile-bio"
              name="bio"
              rows={3}
              value={bioValue}
              onChange={onChange}
              disabled={isUpdating}
              placeholder={
                bioText.placeholder ||
                "Nhập giới thiệu cá nhân của bạn..."
              }
              aria-invalid={errors?.bio ? true : undefined}
              aria-describedby={errors?.bio ? "profile-bio-error" : undefined}
              className={`w-full min-h-[96px] resize-none rounded-lg border bg-white dark:bg-[#242424] px-3.5 py-2.5 text-base sm:text-sm text-[#101828] dark:text-neutral-100 placeholder:text-[#667085] dark:placeholder:text-neutral-400 transition-colors focus:outline-none focus:border-[#475467] dark:focus:border-neutral-300 focus:ring-2 focus:ring-[#990011]/20 dark:focus:ring-red-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 disabled:bg-[#F2F4F7] dark:disabled:bg-[#2A2A2A] disabled:text-[#667085] dark:disabled:text-neutral-300 disabled:cursor-not-allowed ${
                errors?.bio
                  ? "border-red-500"
                  : "border-[#D0D5DD] dark:border-[#3F3F3F]"
              }`}
            />
            <p className="text-xs text-[#475467] dark:text-neutral-300">
              {bioText.helper ||
                "Hiển thị trên trang hồ sơ cá nhân bên dưới tên của bạn."}
            </p>
            {errors?.bio && (
              <p
                id="profile-bio-error"
                role="alert"
                className="text-xs text-red-500"
              >
                {errors.bio}
              </p>
            )}
          </div>
        </div>
      )}
    </SettingsSectionCard>
  )
}

export default AccountPersonalInfoSection

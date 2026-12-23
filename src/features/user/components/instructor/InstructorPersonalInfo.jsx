import React from "react"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import { DatePicker } from "@/shared/components/ui/inputs"
import Dropdown from "@/shared/components/ui/Dropdown"
import { ChevronDown, Pencil } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"
import { countryOptions, phonePrefixes } from "@/shared/constants/countriesOptions"
import {
  SETTINGS_CARD_CLASS,
  SETTINGS_INPUT_BASE,
} from "@/shared/constants/settingsTokens"

const InstructorPersonalInfo = ({
  formData,
  onChange,
  readOnly = false,
  errors = {},
  t,
  canSectionEdit = false,
  isSectionEditing = false,
  onStartSectionEdit,
  onCancelSectionEdit,
  onSaveSectionEdit,
  isSavingSection = false,
}) => {
  const ins = t.profile?.instructor || {}
  // Explicit form: editable only when the section is being edited, regardless
  // of which readOnly value the parent passes (case B hardening).
  const effectiveReadOnly = readOnly && !isSectionEditing

  return (
    <FluentCard className={`${SETTINGS_CARD_CLASS} gap-6 !justify-start h-full min-h-[365px]`}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          {ins.yourInfo || "Thông tin của bạn"}
        </h2>
        {canSectionEdit && !isSectionEditing && (
          <button
            type="button"
            onClick={onStartSectionEdit}
            className="flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-semibold text-[#990011] dark:text-red-400 hover:text-white dark:hover:text-white bg-[#990011]/10 dark:bg-red-950/40 hover:bg-[#990011] dark:hover:bg-[#990011] border border-[#990011]/20 dark:border-red-900/40 rounded-lg transition-all cursor-pointer"
          >
            <Pencil size={13} />
            <span>{ins.editInfo || "Chỉnh sửa"}</span>
          </button>
        )}
        {canSectionEdit && isSectionEditing && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSavingSection}
              onClick={onCancelSectionEdit}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-[#272727] border border-border dark:border-[#3F3F3F] rounded-lg transition cursor-pointer disabled:opacity-50"
            >
              {ins.cancel || "Hủy"}
            </button>
            <button
              type="button"
              disabled={isSavingSection}
              onClick={onSaveSectionEdit}
              className="flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-white bg-[#990011] hover:bg-[#7a000e] rounded-lg transition cursor-pointer shadow-sm disabled:opacity-50"
            >
              {isSavingSection && (
                <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>{isSavingSection ? (ins.saving || "Đang lưu...") : (ins.save || "Lưu")}</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div id="field-fullName" className="flex flex-col gap-2">
            <label htmlFor="instructor-full-name" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.fullName || "Họ và tên"}
            </label>
            <TextInput
              id="instructor-full-name"
              name="fullName"
              value={formData.fullName}
              onChange={onChange}
              placeholder={ins.inputFieldPlaceholder || "Input field"}
              disabled={effectiveReadOnly}
              focusVariant="settings"
              className={`${SETTINGS_INPUT_BASE} ${errors.fullName ? "!border-red-500" : ""}`}
              containerClassName="!gap-0"
            />
            {errors.fullName && <p className="text-xs text-red-500">{errors.fullName}</p>}
          </div>

          <div id="field-email" className="flex flex-col gap-2">
            <label htmlFor="instructor-email" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.email || "Email"}
            </label>
            <TextInput
              id="instructor-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={onChange}
              placeholder={ins.inputFieldPlaceholder || "Input field"}
              disabled={effectiveReadOnly}
              focusVariant="settings"
              className={`${SETTINGS_INPUT_BASE} ${errors.email ? "!border-red-500" : ""}`}
              containerClassName="!gap-0"
            />
            {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div id="field-phoneNumber" className="flex flex-col gap-2 sm:col-span-2">
            <label htmlFor="instructor-phone" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.phoneNumber || "Số điện thoại"}
            </label>
            <Dropdown
              options={phonePrefixes}
              value={formData.phonePrefix}
              onChange={(val) => onChange({ target: { name: "phonePrefix", value: val } })}
              disabled={effectiveReadOnly}
              enableSearch={true}
              searchPlaceholder={ins.searchPhoneCode || "Tìm kiếm mã vùng..."}
              dropdownClassName="w-full min-w-[260px] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] dark:[&::-webkit-scrollbar-thumb]:bg-red-400 [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb:hover]:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px]"
              trigger={(isOpen, selectedOption, toggleDropdown) => (
                <TextInput
                  id="instructor-phone"
                  type="tel"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={onChange}
                  placeholder={ins.inputFieldPlaceholder || "Input field"}
                  disabled={effectiveReadOnly}
                  focusVariant="settings"
                  className={`${SETTINGS_INPUT_BASE} ${errors.phoneNumber ? "!border-red-500" : ""}`}
                  containerClassName="!gap-0"
                  leftContent={
                    <div className="flex items-center h-full">
                      <button
                        type="button"
                        disabled={effectiveReadOnly}
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleDropdown()
                        }}
                        className="flex items-center gap-1 pl-0 pr-1 min-h-[44px] sm:min-h-[40px] h-full focus:outline-none cursor-pointer disabled:opacity-50"
                      >
                        <span className="text-base leading-none">
                          {phonePrefixes.find((p) => p.value === formData.phonePrefix)?.icon}
                        </span>
                        <ChevronDown size={14} className="text-gray-500" />
                      </button>
                      <span className="text-[#606060] text-sm ml-1">
                        {formData.phonePrefix}
                      </span>
                    </div>
                  }
                />
              )}
              renderOption={(option, isSelected) => (
                <div className={`w-full h-10 px-3 text-left text-sm flex items-center gap-3 ${isSelected ? "bg-[#F6F6F6] dark:bg-[#272727] font-semibold text-gray-900 dark:text-white" : "hover:bg-[#F6F6F6] dark:hover:bg-[#272727] text-gray-700 dark:text-neutral-200"}`}>
                  <span className="text-base shrink-0">{option.icon}</span>
                  <span className="truncate flex-1">{option.label}</span>
                  <span className="text-[#606060] dark:text-neutral-400 shrink-0">{option.value}</span>
                </div>
              )}
            />
            {errors.phoneNumber && <p className="text-xs text-red-500">{errors.phoneNumber}</p>}
          </div>

          <div id="field-nationality" className="flex flex-col gap-2">
            <label htmlFor="instructor-nationality" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.nationality || "Quốc tịch"}
            </label>
            <Dropdown
              fullWidth
              options={countryOptions}
              value={formData.nationality}
              onChange={(val) => onChange({ target: { name: "nationality", value: val } })}
              disabled={effectiveReadOnly}
              enableSearch={true}
              searchPlaceholder={ins.searchCountry || "Tìm kiếm quốc gia..."}
              placeholder={ins.selectNationality || "Chọn quốc tịch"}
              trigger={(isOpen, selectedOption, toggle) => (
                <button
                  type="button"
                  id="instructor-nationality"
                  onClick={toggle}
                  disabled={effectiveReadOnly}
                  aria-haspopup="listbox"
                  aria-expanded={isOpen}
                  className={`${SETTINGS_INPUT_BASE} min-h-[44px] sm:min-h-[40px] sm:h-10 w-full flex items-center justify-between gap-2 pr-2 text-left hover:bg-gray-50 dark:hover:bg-[#2C2C2C] ${errors.nationality ? "!border-red-500" : ""}`}
                >
                  <div className={`flex items-center gap-2 text-base sm:text-sm truncate min-w-0 flex-1 ${!selectedOption ? "text-gray-400 dark:text-neutral-400" : ""}`}>
                    {selectedOption?.icon}
                    <span className="truncate">
                      {selectedOption ? selectedOption.label : (ins.selectNationality || "Chọn quốc tịch")}
                    </span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-gray-400 dark:text-neutral-400 shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                </button>
              )}
            />
            {errors.nationality && <p className="text-xs text-red-500">{errors.nationality}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div id="field-dateOfBirth" className="flex flex-col gap-2">
            <label htmlFor="instructor-dob" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.dateOfBirth || t.profile?.personalInfo?.dateOfBirth || t.auth?.dateOfBirthLabel || "Ngày sinh"}
            </label>
            <DatePicker
              id="instructor-dob"
              value={formData.dateOfBirth}
              onChange={(d) => {
                if (!d) {
                  onChange({ target: { name: "dateOfBirth", value: "" } })
                  return
                }
                const formattedDate =
                  d.getFullYear() +
                  "-" +
                  String(d.getMonth() + 1).padStart(2, "0") +
                  "-" +
                  String(d.getDate()).padStart(2, "0")
                onChange({ target: { name: "dateOfBirth", value: formattedDate } })
              }}
              disabled={effectiveReadOnly}
              className={`w-full flex ${errors.dateOfBirth ? "[&>button]:!border-red-500" : "[&>button]:!border-[#D0D5DD] dark:[&>button]:!border-[#3F3F3F]"} [&>button]:!h-11 sm:[&>button]:!h-10 [&>button]:!min-h-[44px] sm:[&>button]:!min-h-[40px] [&>button]:!rounded-lg [&>button]:!bg-white dark:[&>button]:!bg-[#242424] dark:[&>button]:!text-neutral-100 [&>button]:!text-base sm:[&>button]:!text-sm [&>button]:w-full [&>button]:justify-between`}
            />
            {errors.dateOfBirth && <p className="text-xs text-red-500">{errors.dateOfBirth}</p>}
          </div>

          <div id="field-address" className="flex flex-col gap-2">
            <label htmlFor="instructor-address" className="text-sm font-semibold text-gray-800 dark:text-neutral-200">
              {ins.address || "Địa chỉ của bạn"}
            </label>
            <TextInput
              id="instructor-address"
              name="address"
              value={formData.address}
              onChange={onChange}
              placeholder={ins.inputFieldPlaceholder || "Input field"}
              disabled={effectiveReadOnly}
              focusVariant="settings"
              className={`${SETTINGS_INPUT_BASE} ${errors.address ? "!border-red-500" : ""}`}
              containerClassName="!gap-0"
            />
            {errors.address && <p className="text-xs text-red-500">{errors.address}</p>}
          </div>
        </div>
      </div>
    </FluentCard>
  )
}

export default InstructorPersonalInfo

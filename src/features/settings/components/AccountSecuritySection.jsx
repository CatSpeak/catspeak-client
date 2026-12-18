import React from "react"
import { Pencil, ChevronDown } from "lucide-react"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import FluentCard from "@/shared/components/ui/FluentCard"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import Dropdown from "@/shared/components/ui/Dropdown"
import { phonePrefixes } from "@/shared/constants/countriesOptions"
import Label from "@/shared/components/ui/Label"

const AccountSecuritySection = ({
  formData,
  editingField,
  isUpdating,
  onEdit,
  onCancel,
  onSave,
  onChange,
  errors,
  t,
  isTeacherAccount = false,
}) => {
  if (isTeacherAccount) return null

  const isEditingSecurity = editingField === "securityInfo"
  const prefixLength = formData.phonePrefix?.length || 3
  const plClass =
    prefixLength <= 2
      ? "pl-[80px]"
      : prefixLength === 3
        ? "pl-[90px]"
        : prefixLength === 4
          ? "pl-[100px]"
          : prefixLength === 5
            ? "pl-[110px]"
            : "pl-[120px]"

  return (
    <div>
      <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
        {t.profile?.personalInfo?.accountAndPrivacy || "Tài khoản và bảo mật"}
      </h2>

      <FluentCard className="flex flex-col w-full p-4 gap-4 border-border rounded-xl shadow-sm !justify-start">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <Label>{t.profile?.personalInfo?.email || "Email"}</Label>

              <TextInput
                type="email"
                name="email"
                value={formData.email || ""}
                onChange={onChange}
                disabled={!isEditingSecurity || isUpdating}
                placeholder={
                  t.profile?.personalInfo?.enterEmail ||
                  "Nhập địa chỉ email..."
                }
                error={errors?.email}
                className={`!rounded ${errors?.email ? "border-red-500" : "border-border dark:border-[#3F3F3F]"}`}
              />
            </div>

            <div className="flex flex-col gap-1">
              <Label>
                {t.profile?.personalInfo?.phoneNumber || "Số điện thoại"}
              </Label>

              <Dropdown
                options={phonePrefixes}
                value={formData.phonePrefix}
                onChange={(val) =>
                  onChange({ target: { name: "phonePrefix", value: val } })
                }
                disabled={!isEditingSecurity || isUpdating}
                enableSearch={true}
                searchPlaceholder={
                  t.profile?.personalInfo?.searchPhoneCode ||
                  "Tìm kiếm mã vùng..."
                }
                dropdownClassName="w-full min-w-[260px] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb:hover]:border-0 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] [&::-webkit-scrollbar]:h-[6px]"
                trigger={(isOpen, selectedOption, toggleDropdown) => (
                  <TextInput
                    type="tel"
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={onChange}
                    disabled={!isEditingSecurity || isUpdating}
                    placeholder={
                      t.profile?.personalInfo?.enterPhoneNumber ||
                      "Nhập số điện thoại..."
                    }
                    error={errors?.phoneNumber}
                    className={`!rounded ${errors?.phoneNumber ? "border-red-500" : "border-border dark:border-[#3F3F3F]"}`}
                    containerClassName="!gap-0"
                    leftContentWidthClass={plClass}
                    leftContent={
                      <div className="flex items-center h-full">
                        <button
                          type="button"
                          disabled={!isEditingSecurity || isUpdating}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleDropdown()
                          }}
                          className="flex items-center gap-1 pl-4 h-full focus:outline-none cursor-pointer disabled:opacity-50"
                        >
                          <span className="text-base leading-none">
                            {
                              phonePrefixes.find(
                                (p) => p.value === formData.phonePrefix,
                              )?.icon
                            }
                          </span>

                          <ChevronDown size={20} className="text-gray-500" />
                        </button>
                        <span className="text-[#606060] dark:text-[#AAAAAA] text-base ml-2">
                          {formData.phonePrefix}
                        </span>
                      </div>
                    }
                  />
                )}
                renderOption={(option, isSelected) => (
                  <div
                    className={`w-full h-10 px-3 text-left text-sm flex items-center gap-3 ${isSelected ? "bg-[#F6F6F6] dark:bg-[#272727] dark:text-white font-semibold" : "hover:bg-[#F6F6F6] dark:hover:bg-[#272727] dark:text-neutral-200"}`}
                  >
                    <span className="text-base shrink-0">{option.icon}</span>
                    <span className="truncate flex-1">{option.label}</span>
                    <span className="text-[#606060] dark:text-[#AAAAAA] shrink-0">
                      {option.value}
                    </span>
                  </div>
                )}
              />
            </div>
          </div>

          <AnimatePresence initial={false}>
            {isEditingSecurity && (
              <Motion.div
                key="security-current-password"
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                transition={{
                  height: M3_MOTION.standard.spatial.fast,
                  y: M3_MOTION.standard.spatial.fast,
                  opacity: M3_MOTION.standard.effects.fast,
                }}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-1 pt-4">
                  <Label>
                    {t.profile?.personalInfo?.currentPassword ||
                      "Mật khẩu hiện tại"}
                  </Label>
                  <TextInput
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                    value={formData.currentPassword || ""}
                    onChange={onChange}
                    disabled={isUpdating}
                    placeholder={
                      t.profile?.personalInfo?.enterCurrentPassword ||
                      "Nhập mật khẩu hiện tại..."
                    }
                    error={errors?.currentPassword}
                    className={`!rounded ${errors?.currentPassword ? "border-red-500" : "border-border dark:border-[#3F3F3F]"}`}
                  />
                  <p className="text-[11px] text-[#667085] dark:text-neutral-400">
                    {t.profile?.personalInfo?.currentPasswordHintGoogle ||
                      "Tài khoản Google cần dùng Quên mật khẩu để đặt mật khẩu trước khi đổi email hoặc tên người dùng."}
                  </p>
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
          </div>

          <div className="flex items-center justify-end">
            {!isEditingSecurity ? (
              <PillButton
                onClick={() => onEdit("securityInfo")}
                variant="outline"
                startIcon={<Pencil size={18} />}
              >
                {t.profile?.personalInfo?.edit || "Sửa"}
              </PillButton>
            ) : (
              <div className="flex items-center gap-2">
                <PillButton
                  onClick={onCancel}
                  variant="secondary"
                  disabled={isUpdating}
                >
                  {t.profile?.personalInfo?.cancel || "Hủy"}
                </PillButton>

                <PillButton
                  onClick={() => onSave("securityInfo")}
                  variant="primary"
                  disabled={isUpdating}
                >
                  {t.profile?.personalInfo?.save || "Lưu"}
                </PillButton>
              </div>
            )}
          </div>
        </div>
      </FluentCard>
    </div>
  )
}

export default AccountSecuritySection

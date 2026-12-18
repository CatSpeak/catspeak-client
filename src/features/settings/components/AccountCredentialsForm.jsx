import React from "react"
import { Pencil } from "lucide-react"
import { AnimatePresence, motion as Motion } from "framer-motion"
import { M3_MOTION } from "@/shared/constants/motion"
import FluentCard from "@/shared/components/ui/FluentCard"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import Label from "@/shared/components/ui/Label"

const AccountCredentialsForm = ({
  formData,
  editingField,
  isUpdating,
  onEdit,
  onCancel,
  onSave,
  onChange,
  errors,
  t,
  isTeacher = false,
}) => {
  const isEditing = editingField === "credentials"

  return (
    <div>
      <h2 className="text-base font-bold text-gray-900 dark:text-white mb-1">
        {t.profile?.personalInfo?.accountCredentialsTitle ||
          "Tên tài khoản & Hiển thị"}
      </h2>

      <FluentCard className="flex flex-col w-full p-4 gap-4 border-border rounded-xl !justify-start">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isTeacher && (
              <div className="flex flex-col gap-1">
                <Label>{t.profile?.personalInfo?.fullName || "Họ và tên"}</Label>
                <TextInput
                  name="fullName"
                  value={formData.fullName}
                  onChange={onChange}
                  disabled={!isEditing || isUpdating}
                  placeholder={
                    t.profile?.personalInfo?.enterFullName || "Nhập họ và tên..."
                  }
                  error={errors?.fullName}
                  className={`!rounded bg-gray-50/50 dark:bg-[#242424] border px-3 ${
                    errors?.fullName
                      ? "border-red-500"
                      : "border-border dark:border-[#3F3F3F]"
                  }`}
                  containerClassName="!gap-0"
                />
              </div>
            )}

            <div className={`flex flex-col gap-1 ${isTeacher ? "sm:col-span-2" : ""}`}>
              <Label>
                {t.profile?.personalInfo?.username || "Tên đăng nhập"}
              </Label>
              <TextInput
                name="username"
                value={formData.username}
                onChange={onChange}
                disabled={!isEditing || isUpdating}
                placeholder={
                  t.profile?.personalInfo?.enterUsername ||
                  "Nhập tên đăng nhập..."
                }
                error={errors?.username}
                className={`!rounded bg-gray-50/50 dark:bg-[#242424] border px-3 ${
                  errors?.username
                    ? "border-red-500"
                    : "border-border dark:border-[#3F3F3F]"
                }`}
                containerClassName="!gap-0"
              />
            </div>
          </div>

          <AnimatePresence initial={false}>
            {isEditing && (
              <Motion.div
                key="credentials-current-password"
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
                    {t.profile?.personalInfo?.currentPassword || "Mật khẩu hiện tại"}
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
                    className={`!rounded bg-gray-50/50 dark:bg-[#242424] border px-3 ${
                      errors?.currentPassword
                        ? "border-red-500"
                        : "border-border dark:border-[#3F3F3F]"
                    }`}
                    containerClassName="!gap-0"
                  />
                  <p className="text-[11px] text-gray-500 dark:text-neutral-400">
                    {t.profile?.personalInfo?.currentPasswordHintGoogle ||
                      "Tài khoản Google cần dùng Quên mật khẩu để đặt mật khẩu trước khi đổi tên người dùng."}
                  </p>
                </div>
              </Motion.div>
            )}
          </AnimatePresence>
          </div>

          <div className="flex items-center justify-end">
            {!isEditing ? (
              <PillButton
                onClick={() => onEdit("credentials")}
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
                  onClick={() => onSave("credentials")}
                  variant="primary"
                  disabled={isUpdating}
                  loading={isUpdating}
                  loadingText={t.profile?.personalInfo?.saving || "Đang lưu..."}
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

export default AccountCredentialsForm

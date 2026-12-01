import React, { useEffect, useState } from "react"
import toast from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { useUpdateInstructorIntroductionMutation } from "@/store/api/userApi"

const MAX_LENGTH = 1000

const EditTeacherBioModal = ({ open, onClose, teacher, t }) => {
  const initialValue = teacher?.introduction || ""
  const [value, setValue] = useState(initialValue)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [updateIntroduction] = useUpdateInstructorIntroductionMutation()

  useEffect(() => {
    if (open) {
      setValue(teacher?.introduction || "")
      setIsConfirmOpen(false)
    }
  }, [open, teacher?.introduction])

  const isDirty = value !== initialValue
  const isTooLong = value.length > MAX_LENGTH

  const requestClose = () => {
    if (isSaving) return
    if (isDirty) setIsConfirmOpen(true)
    else onClose?.()
  }

  const handleSave = async () => {
    if (isSaving || isTooLong) return
    setIsSaving(true)
    try {
      await updateIntroduction({ introduction: value }).unwrap()
      toast.success(
        t?.profile?.teacherProfile?.bioSaved || "Cập nhật giới thiệu thành công",
      )
      onClose?.()
    } catch {
      toast.error(
        t?.profile?.teacherProfile?.bioSaveError ||
          "Không thể cập nhật giới thiệu. Vui lòng thử lại.",
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        title={
          <span className="text-base font-extrabold text-slate-900 dark:text-white">
            {t?.profile?.teacherProfile?.editBioTitle || "Chỉnh sửa giới thiệu"}
          </span>
        }
        className="md:max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#3F3F3F] dark:text-gray-300 dark:hover:bg-[#222222]"
            >
              {t?.profile?.personalInfo?.cancel || "Hủy"}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving || isTooLong}
              className="rounded-xl bg-[#990011] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#80000e] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
            >
              {isSaving
                ? t?.profile?.personalInfo?.saving || "Đang lưu..."
                : t?.profile?.personalInfo?.save || "Lưu"}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2">
          <textarea
            value={value}
            onChange={(event) => setValue(event.target.value)}
            rows={8}
            autoFocus
            placeholder={
              t?.profile?.teacherProfile?.bioPlaceholder ||
              "Giới thiệu về bản thân, kinh nghiệm và phương pháp giảng dạy..."
            }
            className={`w-full resize-y rounded-xl border px-3 py-2 text-sm leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#990011]/20 dark:text-white bg-white dark:bg-[#242424] ${
              isTooLong
                ? "border-red-500"
                : "border-slate-200 dark:border-[#3F3F3F]"
            }`}
          />
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 dark:text-neutral-500">
              {t?.profile?.teacherProfile?.bioEmptyHint ||
                "Có thể để trống để xóa phần giới thiệu."}
            </span>
            <span
              className={
                isTooLong
                  ? "font-bold text-red-500"
                  : "font-medium text-slate-400 dark:text-neutral-500"
              }
            >
              {value.length}/{MAX_LENGTH}
            </span>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        open={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => {
          setIsConfirmOpen(false)
          onClose?.()
        }}
        title={
          t?.profile?.teacherProfile?.discardTitle ||
          "Bỏ thay đổi giới thiệu?"
        }
        message={
          t?.profile?.teacherProfile?.discardMessage ||
          "Bạn có thay đổi chưa lưu. Nếu thoát bây giờ, nội dung vừa nhập sẽ bị mất."
        }
        cancelText={t?.profile?.teacherProfile?.keepEditing || "Tiếp tục chỉnh sửa"}
        confirmText={t?.profile?.teacherProfile?.discard || "Bỏ thay đổi"}
        confirmVariant="destructive"
      />
    </>
  )
}

export default EditTeacherBioModal

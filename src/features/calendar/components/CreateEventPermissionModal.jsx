import { useNavigate } from "react-router-dom"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"

/**
 * Explains that event creation is reserved for instructors / verified partners
 * and points non-teacher users to the instructor onboarding page.
 */
const CreateEventPermissionModal = ({ open, onClose }) => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const cal = t.calendar || {}

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={cal.createEventRestrictedTitle || "Tạo sự kiện dành cho Giảng viên"}
      className="max-w-md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <PillButton variant="secondary" onClick={onClose} className="w-full sm:w-auto">
            {cal.close || "Đóng"}
          </PillButton>
          <PillButton
            onClick={() => {
              onClose?.()
              navigate("/setting/instructor")
            }}
            className="w-full sm:w-auto"
          >
            {cal.becomeInstructorCta || "Trở thành giảng viên"}
          </PillButton>
        </div>
      }
    >
      <p className="text-[15px] leading-relaxed text-gray-700 dark:text-neutral-300">
        {cal.createEventRestrictedDesc ||
          "Tính năng tạo sự kiện chỉ dành cho Giảng viên hoặc Đối tác đã xác minh. Vui lòng hoàn tất hồ sơ giảng viên để tiếp tục."}
      </p>
    </Modal>
  )
}

export default CreateEventPermissionModal

import React from "react"
import { GraduationCap } from "lucide-react"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens"

const InstructorEmptyState = ({ onApply, t }) => {
  const ins = t.profile?.instructor || {}

  return (
    <div className={`${SETTINGS_CARD_CLASS} scroll-mt-24 flex flex-col items-center justify-center p-10 shadow-sm text-center mt-4`}>
      <div className="w-20 h-20 bg-red-50 dark:bg-rose-950/40 rounded-full flex items-center justify-center mb-6">
        <GraduationCap
          className="w-8 h-8 text-cath-red-700 dark:text-red-400"
          aria-hidden="true"
        />
      </div>

      <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
        {ins.notAppliedTitle || "Bạn chưa đăng ký"}
      </h2>

      <p className="text-sm text-gray-500 dark:text-neutral-400 max-w-md mb-8 leading-relaxed">
        {ins.notAppliedDescription || "Chia sẻ chuyên môn của bạn với học viên trên toàn thế giới. Đăng ký trở thành giáo viên và bắt đầu giảng dạy ngay hôm nay."}
      </p>

      <PillButton onClick={onApply} className="px-8 min-h-[44px]">
        {ins.applyNow || "Đăng ký ngay"}
      </PillButton>
    </div>
  )
}

export default InstructorEmptyState

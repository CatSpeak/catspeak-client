import React from "react"
import { Star, X } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { MASCOT_REWARD_COIN } from "../constants/teacherEvaluation"

/**
 * Popup thành công sau khi học viên gửi đánh giá khóa học / giảng viên.
 * Bao phủ 3 trạng thái của mockup image2–image4.
 */
const EvaluationSuccessModal = ({
  open,
  onClose,
  evaluatedType = "class",
  hasClassReview = false,
  hasTeacherReview = false,
  rewardPoints = 50,
  totalClassEvaluationPoints = 50,
  onEvaluateRemaining,
  onGoProfile,
  canEvaluateRemaining = true,
}) => {
  const { t } = useLanguage()
  const successT = t?.profile?.review?.success || {}

  const bothCompleted = hasClassReview && hasTeacherReview
  const showEvaluateTeacher =
    evaluatedType === "class" && !hasTeacherReview
  const showEvaluateCourse =
    evaluatedType === "teacher" && !hasClassReview
  const showRemainingAction =
    canEvaluateRemaining && (showEvaluateTeacher || showEvaluateCourse)

  const description = bothCompleted
    ? successT.bothThanks ||
      "Cảm ơn bạn đã hoàn thành đánh giá cả khóa học và giảng viên. Đóng góp của bạn giúp cộng đồng học tập ngày càng tốt hơn!"
    : showEvaluateTeacher
      ? successT.classThanks ||
        "Cảm ơn bạn đã chia sẻ trải nghiệm về khóa học. Đánh giá giảng viên ngay để nhận thêm 50 Points thưởng!"
      : successT.teacherThanks ||
        "Cảm ơn bạn đã chia sẻ trải nghiệm về giảng viên. Đánh giá khóa học ngay để nhận thêm 50 Points thưởng!"

  const rewardText = bothCompleted
    ? (successT.rewardTotal || "+{points} Points (Tổng đã nhận {total} Points)")
        .replace("{points}", String(rewardPoints))
        .replace("{total}", String(totalClassEvaluationPoints))
    : (successT.rewardReceived || "Bạn đã nhận được {points} Points").replace(
        "{points}",
        String(rewardPoints),
      )

  const goProfile = () => {
    onGoProfile?.()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      showCloseButton={false}
      fullScreenOnMobile={false}
      ariaLabel={successT.title || "Đánh giá thành công"}
      bodyClassName="p-0 !mb-0"
      className="max-w-[440px] w-full rounded-3xl border border-gray-100 dark:border-[#3F3F3F] shadow-2xl overflow-hidden bg-white dark:bg-[#1A1A1A]"
    >
      <div className="relative flex flex-col items-center px-6 pb-6 pt-5 text-center sm:px-7">
        <button
          type="button"
          aria-label={successT.close || "Đóng"}
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-gray-400 dark:hover:bg-[#2A2A2A] dark:hover:text-gray-300"
        >
          <X size={18} />
        </button>

        <img
          src={MASCOT_REWARD_COIN}
          alt=""
          aria-hidden="true"
          className="h-28 w-auto object-contain sm:h-32"
        />

        <h2 className="mt-1 text-xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-2xl">
          {successT.title || "Đánh giá thành công!"}
        </h2>

        <p className="mx-auto mt-2 max-w-[340px] text-xs leading-relaxed text-gray-500 dark:text-gray-400 sm:text-[13px]">
          {description}
        </p>

        <div className="mt-5 flex w-full items-center gap-3.5 rounded-2xl border border-[#f5d0ce] bg-[#f9fafb] p-4 text-left dark:border-[#FF6B6B]/30 dark:bg-[#222222]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fef3c7] dark:bg-[#f59e0b]/20">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f59e0b] text-white shadow-sm">
              <Star size={13} className="fill-white text-white" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
              {successT.rewardTitle || "Phần thưởng"}
            </p>
            <p className="break-words text-sm font-bold leading-snug text-gray-900 dark:text-white sm:text-base">
              {rewardText}
            </p>
          </div>
        </div>

        <div className="mt-6 flex w-full flex-col gap-2.5">
          {showRemainingAction && (
            <PillButton
              variant="outline"
              onClick={() => onEvaluateRemaining?.()}
              className="w-full"
            >
              {showEvaluateTeacher
                ? successT.evaluateTeacher || "Đánh giá giảng viên"
                : successT.evaluateCourse || "Đánh giá khóa học"}
            </PillButton>
          )}

          <PillButton variant="primary" onClick={goProfile} className="w-full">
            {successT.goProfile || "Về trang cá nhân"}
          </PillButton>
        </div>
      </div>
    </Modal>
  )
}

export default EvaluationSuccessModal

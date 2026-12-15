import { useNavigate } from "react-router-dom"
import { AlertTriangle, BookOpen, RotateCw } from "lucide-react"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import FluentCard from "@/shared/components/ui/FluentCard"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import { PillButton } from "@/shared/components/ui/buttons"

export function CheckoutClassUnavailable({ tc }) {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-primaryBg dark:bg-[#0F0F0F] flex items-center justify-center">
      <EmptyState
        icon={BookOpen}
        title={tc.classNotFound}
        description={tc.classNotFoundDesc}
      >
        <div className="mt-4">
          <PillButton onClick={() => navigate("/")}>{tc.backToHome}</PillButton>
        </div>
      </EmptyState>
    </div>
  )
}

export function CheckoutVoucherLoadError({ tc, onRetry }) {
  return (
    <FluentCard role="alert">
      <div className="flex items-start gap-4">
        <AlertTriangle className="text-rose-600 dark:text-rose-400 shrink-0" />
        <div className="flex-1">
          <p className="text-base font-bold text-rose-800 dark:text-rose-200">
            {tc.voucherLoadErrorTitle || "Không thể tải voucher"}
          </p>
          <p className="mb-4 text-sm text-rose-700 dark:text-rose-300">
            {tc.voucherLoadErrorDesc ||
              "Đã xảy ra lỗi khi tải danh sách voucher. Vui lòng thử lại để xem ưu đãi áp dụng."}
          </p>

          <PillButton
            variant="secondary"
            startIcon={<RotateCw aria-hidden="true" />}
            onClick={onRetry}
          >
            {tc.retry}
          </PillButton>
        </div>
      </div>
    </FluentCard>
  )
}

export function CheckoutScheduleConflict({
  tc,
  conflictClasses,
  onClose,
  onConfirm,
}) {
  return (
    <ConfirmationModal
      open={!!conflictClasses}
      onClose={onClose}
      onConfirm={onConfirm}
      title={tc.scheduleConflictTitle || "Lịch học bị trùng"}
      cancelText={tc.cancel || "Hủy"}
      confirmText={tc.confirmEnroll || "Vẫn đăng ký"}
      confirmVariant="primary"
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-secondary">
          {tc.scheduleConflictDesc ||
            "Lịch học của lớp này trùng với lớp bạn đang học:"}
        </p>
        {(conflictClasses?.names || []).length > 0 && (
          <ul className="flex flex-col gap-1">
            {conflictClasses.names.map((name) => (
              <li
                key={name}
                className="flex min-h-14 items-center rounded border border-border bg-neutral-50 px-4 py-2 text-base text-foreground first:rounded-t-xl last:rounded-b-xl dark:border-darkBorder dark:bg-[#2B2B2B] dark:text-white"
              >
                {name}
              </li>
            ))}
          </ul>
        )}
      </div>
    </ConfirmationModal>
  )
}

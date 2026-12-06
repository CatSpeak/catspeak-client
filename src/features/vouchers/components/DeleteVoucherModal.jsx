import React from "react"
import { toast } from "react-hot-toast"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useDeleteVoucherMutation } from "../api/vouchersApi"

/**
 * DeleteVoucherModal - Confirms soft-deleting an unused voucher
 * (DELETE /api/vouchers/{id}) and recovers gracefully when the voucher was
 * already deleted or changed concurrently.
 */
const DeleteVoucherModal = ({ open = false, onClose, voucher, onStale }) => {
  const { t } = useLanguage()
  const vm = t?.vouchers?.modals || {}
  const vt = t?.vouchers || {}
  const [deleteVoucher, { isLoading }] = useDeleteVoucherMutation()

  const code = voucher?.code || ""

  const message = vm.deleteDesc
    ? vm.deleteDesc.replace("{{code}}", code)
    : `Bạn có chắc chắn muốn xóa voucher "${code}"? Voucher đã xóa sẽ không thể khôi phục.`

  const handleConfirm = async () => {
    if (!voucher?.id) return
    try {
      await deleteVoucher(voucher.id).unwrap()
      toast.success(vm.deleteSuccess || "Đã xóa voucher thành công!")
      onClose?.()
    } catch (err) {
      const status = Number(err?.status)
      const notFound = status === 404
      const stale = notFound || status === 409
      if (stale) {
        // The list is outdated (already deleted / status changed). Refresh it
        // so the user stops seeing the stale row, then explain why.
        onStale?.()
        toast.error(
          vm.deleteStale ||
            "Voucher này vừa được thay đổi hoặc đã bị xóa. Danh sách đã được làm mới.",
        )
      } else {
        toast.error(
          err?.data?.message ||
            err?.data?.data?.message ||
            vm.deleteError ||
            "Có lỗi xảy ra khi xóa voucher. Vui lòng thử lại.",
        )
      }
      onClose?.()
    }
  }

  return (
    <ConfirmationModal
      open={open}
      onClose={onClose}
      onConfirm={handleConfirm}
      title={vm.deleteTitle || vt.actions?.delete || "Xóa voucher"}
      message={message}
      confirmText={vm.deleteConfirm || "Xóa voucher"}
      cancelText={vm.cancel || t?.cancel || "Hủy"}
      confirmVariant="destructive"
      isPending={isLoading}
    />
  )
}

export default DeleteVoucherModal

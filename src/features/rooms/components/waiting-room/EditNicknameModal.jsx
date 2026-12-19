import React, { useState, useEffect } from "react"
import { toast } from "react-hot-toast"
import Modal from "@/shared/components/ui/Modal"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useUpdateUserProfileMutation } from "@/store/api/userApi"

const EditNicknameModal = ({ open, onClose, user, t }) => {
  const [tempName, setTempName] = useState("")
  const [updateProfile, { isLoading: isUpdating }] =
    useUpdateUserProfileMutation()

  useEffect(() => {
    if (open) {
      const initialName = user?.fullName || user?.username || ""
      queueMicrotask(() => {
        setTempName(initialName)
      })
    }
  }, [open, user?.fullName, user?.username])

  const handleSaveName = async () => {
    if (!tempName.trim()) {
      onClose()
      return
    }
    try {
      await updateProfile({ fullName: tempName.trim() }).unwrap()
      toast.success(
        t?.rooms?.waitingScreen?.updateNameSuccess ||
          "Name updated successfully",
      )
      onClose()
    } catch {
      toast.error(
        t?.rooms?.waitingScreen?.updateNameError || "Failed to update name",
      )
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t?.rooms?.waitingScreen?.editName || "Edit Name"}
      showCloseButton={false}
      className="md:max-w-[400px]"
      headerClassName="flex items-center justify-between p-4"
      bodyClassName="px-4"
      footerClassName="p-4"
      footer={
        <div className="flex gap-2 justify-end">
          <PillButton
            variant="secondary"
            onClick={onClose}
            disabled={isUpdating}
            className="flex-1 sm:flex-none w-20 h-auto font-medium"
          >
            {t?.rooms?.waitingScreen?.cancelEdit || "Cancel"}
          </PillButton>
          <PillButton
            onClick={handleSaveName}
            disabled={isUpdating || !tempName.trim()}
            loading={isUpdating}
            className="flex-1 sm:flex-none w-20 h-auto"
          >
            {t?.rooms?.waitingScreen?.saveName || "Save"}
          </PillButton>
        </div>
      }
    >
      <TextInput
        type="text"
        value={tempName}
        onChange={(e) => setTempName(e.target.value)}
        placeholder={
          t?.rooms?.waitingScreen?.fullNamePlaceholder ||
          t?.profile?.personalInfo?.enterFullName ||
          "Enter your name"
        }
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSaveName()
        }}
        disabled={isUpdating}
        variant="square"
      />
    </Modal>
  )
}

export default EditNicknameModal

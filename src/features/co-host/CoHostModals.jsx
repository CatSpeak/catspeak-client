import React from "react"
import { CheckCircle2 } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import Modal from "@/shared/components/ui/Modal"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import CoHostModal from "./CoHostModal"

/**
 * Renders the Co-host assignment, revoke confirmation, and revoke success modals.
 */
const CoHostModals = ({
  roomName = "",
  roomType = "room",
  enableFriendSearch = false,
  isSaving = false,
  isRevoking = false,
  serverError = "",
  coHostState,
}) => {
  const { t } = useLanguage()
  const {
    hasCoHost,
    initialAccountId,
    initialPermissions,
    mergedCandidates,
    isFriendsFetching,
    modalOpen,
    setModalOpen,
    confirmOpen,
    setConfirmOpen,
    revokeSuccessOpen,
    setRevokeSuccessOpen,
    handleSubmit,
    handleRevoke,
  } = coHostState

  return (
    <>
      <CoHostModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={t.rooms?.coHost?.assignCoHost || "Assign co-host"}
        roomName={roomName}
        roomType={roomType}
        candidates={mergedCandidates}
        isSearchingCandidates={isFriendsFetching}
        allowOutOfRoom={enableFriendSearch}
        initialAccountId={initialAccountId}
        initialPermissions={initialPermissions}
        confirmLabel={
          hasCoHost
            ? t.rooms?.coHost?.saveChanges || "Save changes"
            : t.rooms?.coHost?.assignCoHost || "Assign co-host"
        }
        isSaving={isSaving}
        serverError={serverError}
        onSubmit={handleSubmit}
      />

      <ConfirmationModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleRevoke}
        title={t.rooms?.coHost?.confirmRevokeTitle || "Confirm co-host removal"}
        message={
          t.rooms?.coHost?.confirmRevokeMessage ||
          "Are you sure you want to remove this co-host assignment? This cannot be undone."
        }
        cancelText={t.rooms?.coHost?.cancel || "Hủy"}
        confirmText={t.rooms?.coHost?.delete || "Xóa"}
        confirmVariant="destructive"
        isPending={isRevoking}
      />

      <Modal
        open={revokeSuccessOpen}
        onClose={() => setRevokeSuccessOpen(false)}
        showCloseButton={false}
        bodyClassName="p-6 !mb-0"
        className="max-w-md"
      >
        <div className="flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-3 animate-in zoom-in-75">
            <CheckCircle2 size={30} />
          </div>
          <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-1.5">
            {t.rooms?.coHost?.revokeSuccessTitle ||
              "Co-host assignment removed!"}
          </h3>
          <p className="text-sm text-gray-500 dark:text-neutral-400 mb-5 max-w-sm leading-relaxed">
            {t.rooms?.coHost?.revokeSuccessMessage ||
              "The co-host assignment was removed successfully."}
          </p>
          <PillButton onClick={() => setRevokeSuccessOpen(false)} fullWidth>
            {t.rooms?.coHost?.done || "Done"}
          </PillButton>
        </div>
      </Modal>
    </>
  )
}

export default CoHostModals

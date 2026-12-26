import React, { useCallback } from "react"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Modal from "@/shared/components/ui/Modal"

const TroubleshootModal = ({ open, onClose }) => {
  const { t } = useLanguage()
  const { lkRoom, setShowTroubleshoot } = useGlobalVideoCall()

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose()
    } else {
      setShowTroubleshoot?.(false)
    }
  }, [onClose, setShowTroubleshoot])

  const handleReconnect = useCallback(() => {
    lkRoom?.simulateScenario("full-reconnect")
    handleClose()
  }, [lkRoom, handleClose])

  return (
    <Modal
      open={Boolean(open)}
      onClose={handleClose}
      showCloseButton={false}
      fullScreenOnMobile={false}
      className="md:max-w-md overflow-hidden"
      headerClassName="flex items-center justify-between h-16 gap-1 p-4"
      bodyClassName="px-4 pb-4"
      footerClassName="px-4 pb-4 flex justify-end gap-2"
      title={
        <h2 className="text-xl font-bold truncate">
          {t?.rooms?.videoCall?.reconnect || "Troubleshoot connection"}
        </h2>
      }
      footer={
        <>
          <PillButton variant="secondary" onClick={handleClose}>
            {t?.cancel || "Hủy"}
          </PillButton>
          <PillButton variant="primary" onClick={handleReconnect}>
            {t?.rooms?.videoCall?.troubleshoot?.forceReconnect ||
              "Force Reconnect"}
          </PillButton>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {t?.rooms?.videoCall?.troubleshoot?.havingIssues || "Having issues?"}
        </h3>
        <p className="text-sm text-secondary">
          {t?.rooms?.videoCall?.troubleshoot?.description ||
            "If you're experiencing lag, frozen video, or audio dropouts, try forcing a full reconnection. Your call will pause briefly while we re-establish the connection."}
        </p>
      </div>
    </Modal>
  )
}

export default TroubleshootModal

import React from "react"
import { Circle, AlertTriangle, Lock } from "lucide-react"
import { toast } from "react-hot-toast"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import ProgressBar from "@/shared/components/ui/ProgressBar"
import IconButton from "@/shared/components/ui/buttons/IconButton"

const RecordingButton = ({
  isRecording: propIsRecording,
  isTogglingRecording: propIsTogglingRecording,
  onToggleRecording: propOnToggleRecording,
}) => {
  const { t } = useLanguage()
  const globalCall = useGlobalVideoCall()

  const isRecording = propIsRecording ?? globalCall?.isRecording ?? false
  const isTogglingRecording =
    propIsTogglingRecording ?? globalCall?.isTogglingRecording ?? false
  const isClassExempt = Boolean(
    globalCall?.isClassExempt ??
      globalCall?.recordingStatus?.isClassExempt ??
      false,
  )
  const hasPersonalRecordPrivilege =
    globalCall?.hasRecordPrivilege ??
    globalCall?.hasPersonalRecordPrivilege ??
    true
  const showProLock = !isClassExempt && !hasPersonalRecordPrivilege
  const onToggleRecording =
    propOnToggleRecording ?? globalCall?.handleToggleRecording

  // RC-10: recording with mic, camera and screen share all off used to fail
  // silently. Surface actionable guidance instead of a dead click.
  const micOn = globalCall?.micOn
  const cameraOn = globalCall?.cameraOn
  const isLocalScreenShare = globalCall?.isLocalScreenShare === true
  const handleToggleWithMediaCheck = () => {
    if (
      !isRecording &&
      micOn === false &&
      cameraOn === false &&
      !isLocalScreenShare
    ) {
      toast.error(
        t?.recordings?.errors?.noMedia ||
          "Bật camera, micrô hoặc chia sẻ màn hình trước khi ghi hình.",
      )
      return
    }
    onToggleRecording?.()
  }

  const {
    formattedTime = "00:00",
    totalUsedMb = 0,
    limitMb = null,
    usagePercent = 0,
    isDanger = false,
    isWarning = false,
  } = globalCall?.recordingStatus || {}

  const title = isRecording
    ? t.rooms?.videoCall?.controls?.recordOff || "Stop recording"
    : showProLock
      ? t.recordings?.errors?.proRequired ||
        "Recording is a Pro feature. Upgrade to Pro to record."
      : t.rooms?.videoCall?.controls?.recordOn || "Start recording"

  const lockBadge =
    !isRecording && showProLock ? (
      <span
        data-testid="recording-pro-lock-badge"
        className="absolute -top-1 -right-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#990011] text-white ring-2 ring-white dark:ring-[#1A1A1A]"
        aria-hidden="true"
      >
        <Lock size={11} />
      </span>
    ) : null

  const progressColor = isDanger
    ? "bg-red-500 animate-pulse"
    : isWarning
      ? "bg-amber-500"
      : "bg-emerald-500"

  if (!isRecording) {
    return (
      <IconButton
        variant="control"
        disabled={isTogglingRecording}
        onClick={handleToggleWithMediaCheck}
        title={title}
        aria-label={title}
        badge={lockBadge}
      >
        <Circle />
      </IconButton>
    )
  }

  return (
    <div className="relative group flex items-center">
      <button
        onClick={handleToggleWithMediaCheck}
        disabled={isTogglingRecording}
        title={title}
        className="inline-flex items-center justify-center rounded-full focus:outline-none shrink-0 h-12"
      >
        <span className="relative inline-flex items-center justify-center rounded-full transition-colors shadow-sm overflow-hidden bg-red-600 hover:bg-red-700 text-white px-4 h-10">
          <div className="flex items-center justify-center gap-2 w-full">
            <span className="relative flex h-5 w-5 flex-shrink-0 items-center justify-center">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
            </span>

            <span className="text-sm font-semibold tracking-wider">
              {formattedTime}
            </span>
          </div>
        </span>
      </button>

      {/* Hover Popover (Storage Details or Class Exemption) */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 pb-3 z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none group-hover:pointer-events-auto w-[360px]">
        {isClassExempt ? (
          <div
            data-testid="recording-class-unlimited"
            className="bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white border border-border dark:border-[#3F3F3F] rounded-xl px-4 py-3 shadow-xl flex items-center justify-between gap-2 text-xs"
          >
            <span className="font-medium text-gray-700 dark:text-neutral-200">
              {t?.recordings?.badge?.rec || "REC"} · {formattedTime}
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {t?.recordings?.storage?.classUnlimited ||
                "Không giới hạn cho lớp học"}
            </span>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white border border-border dark:border-[#3F3F3F] rounded-xl p-4 shadow-xl flex flex-col">
            <div className="text-xs flex items-center justify-between">
              <span className="font-medium text-gray-700 dark:text-neutral-200">
                {t?.recordings?.storage?.title || "Storage"}
              </span>

              <span className="font-medium text-gray-600 dark:text-neutral-300">
                {totalUsedMb.toFixed(1)}MB{" "}
                {limitMb != null && limitMb > 0
                  ? `/ ${limitMb.toFixed(0)}MB`
                  : "(Unlimited)"}
              </span>
            </div>

            <div className="w-full flex items-center">
              <ProgressBar
                progress={usagePercent}
                heightClass="h-2"
                trackColorClass="bg-primaryBg dark:bg-[#272727]"
                colorClass={progressColor}
              />
            </div>

            {isDanger && (
              <div className="flex items-center gap-1 text-[11px] text-red-600 font-bold animate-pulse">
                <AlertTriangle size={12} />
                <span>Critical Space!</span>
              </div>
            )}
            {isWarning && !isDanger && (
              <div className="flex items-center gap-1 text-[11px] text-amber-600 font-semibold">
                <AlertTriangle size={12} />
                <span>Approaching Limit.</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default RecordingButton

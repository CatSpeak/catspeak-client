import React, { useEffect, useState } from "react"
import Switch from "@/shared/components/ui/inputs/Switch"
import ListItem from "@/shared/components/ui/ListItem"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGlobalVideoCall as useVideoCallContext } from "@/features/video-call/context/GlobalVideoCallProvider"

/**
 * Personal ("My preferences") settings tab.
 *
 * Only preferences that apply to the current user and are reused across rooms.
 * Account-scoped persistence lives in GlobalVideoCallProvider. Room-wide
 * policies (recording, private AI, games, high quality, lock...) belong to the
 * participant panel's room management section instead.
 */
const PersonalSettingsTab = ({
  receiveSystemMsgs = true,
  setReceiveSystemMsgs,
}) => {
  const { t } = useLanguage()
  const gt = t?.rooms?.videoCall?.general || {}
  const modeT = t?.rooms?.videoCall?.screenShareMode || {}
  const {
    joinLeaveSound,
    setJoinLeaveSound,
    screenShareVideoMode = false,
    setScreenShareVideoMode,
    autoPiP = true,
    setAutoPiP,
  } = useVideoCallContext()

  const isDocumentPiPSupported =
    typeof window !== "undefined" && "documentPictureInPicture" in window
  const [pipPermissionState, setPipPermissionState] = useState(null)

  useEffect(() => {
    if (!isDocumentPiPSupported) return undefined
    let cancelled = false
    let permissionStatus = null

    const handleChange = () => {
      if (!cancelled && permissionStatus) {
        setPipPermissionState(permissionStatus.state ?? null)
      }
    }

    const queryPermission = async () => {
      try {
        if (typeof navigator === "undefined" || !navigator.permissions?.query) {
          return
        }
        permissionStatus = await navigator.permissions.query({
          name: "automatic-picture-in-picture",
        })
        if (cancelled || !permissionStatus) return
        setPipPermissionState(permissionStatus.state ?? null)
        permissionStatus.onchange = handleChange
      } catch {
        // Unsupported permission name on older browsers — ignore gracefully.
      }
    }

    queryPermission()

    return () => {
      cancelled = true
      if (permissionStatus && permissionStatus.onchange === handleChange) {
        permissionStatus.onchange = null
      }
    }
  }, [isDocumentPiPSupported])

  return (
    <div className="flex flex-col divide-y divide-border dark:divide-[#3F3F3F]">
      <ListItem
        lines="auto"
        className="!py-0 !min-h-0"
        contentClassName="!py-3 !px-4 !min-h-0"
        rightContent={
          <Switch
            checked={receiveSystemMsgs}
            onChange={(e) => setReceiveSystemMsgs?.(e.target.checked)}
            colorClass="peer-checked:bg-green-500"
          />
        }
      >
        <span className="text-neutral-900 dark:text-white font-medium">
          {gt.receiveSystemMsgs || "Receive system notifications"}
        </span>
        <span className="text-sm text-[#606060] dark:text-[#AAAAAA]">
          {gt.receiveSystemMsgsDesc ||
            "Show automatic system notifications while the meeting is running."}
        </span>
      </ListItem>

      <ListItem
        lines="auto"
        className="!py-0 !min-h-0"
        contentClassName="!py-3 !px-4 !min-h-0"
        rightContent={
          <Switch
            checked={joinLeaveSound === true}
            onChange={(e) => setJoinLeaveSound?.(e.target.checked)}
            colorClass="peer-checked:bg-green-500"
          />
        }
      >
        <span className="text-neutral-900 dark:text-white font-medium">
          {gt.joinLeaveSound || "Join / leave sound"}
        </span>
        <span className="text-sm text-[#606060] dark:text-[#AAAAAA]">
          {gt.joinLeaveSoundDesc ||
            "Play a sound when a member joins or leaves the meeting."}
        </span>
      </ListItem>

      <ListItem
        lines="auto"
        className="!py-0 !min-h-0"
        contentClassName="!py-3 !px-4 !min-h-0"
        rightContent={
          <Switch
            checked={screenShareVideoMode === true}
            onChange={(e) => setScreenShareVideoMode?.(e.target.checked)}
            colorClass="peer-checked:bg-green-500"
          />
        }
      >
        <span className="text-neutral-900 dark:text-white font-medium">
          {modeT.settingTitle || "Optimize screen sharing for video (15 fps)"}
        </span>
        <span className="text-sm text-[#606060] dark:text-[#AAAAAA]">
          {modeT.settingDesc ||
            "Use 15 fps smooth motion instead of 8 fps crisp slides when sharing video or animations."}
        </span>
      </ListItem>

      {isDocumentPiPSupported && (
        <ListItem
          lines="auto"
          className="!py-0 !min-h-0"
          contentClassName="!py-3 !px-4 !min-h-0"
          rightContent={
            <Switch
              checked={autoPiP !== false}
              onChange={(e) => setAutoPiP?.(e.target.checked)}
              colorClass="peer-checked:bg-green-500"
            />
          }
        >
          <span className="text-neutral-900 dark:text-white font-medium">
            {gt.autoPiP ||
              "Auto-open floating window (PiP) on tab switch or screen share"}
          </span>
          <span className="text-sm text-[#606060] dark:text-[#AAAAAA]">
            {gt.autoPiPDesc ||
              "Automatically open the Floating Call Window when switching tabs or sharing your screen."}
          </span>
          {pipPermissionState === "denied" && (
            <span className="text-xs text-amber-700 dark:text-amber-400 mt-1">
              {gt.autoPiPPermissionDenied ||
                "Automatic PiP on tab switch is blocked by your browser. Re-enable it in your browser's site settings."}
            </span>
          )}
        </ListItem>
      )}
    </div>
  )
}

export default PersonalSettingsTab

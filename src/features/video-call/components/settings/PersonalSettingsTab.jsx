import React from "react"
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
  } = useVideoCallContext()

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
    </div>
  )
}

export default PersonalSettingsTab

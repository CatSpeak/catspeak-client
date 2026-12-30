import { useCallback, useMemo, useState } from "react"

/**
 * Manages the exclusive side-panel state for the video call UI.
 *
 * Only one panel can be active at a time. Opening a new panel
 * automatically closes the previous one.
 *
 * Panel keys: "chat" | "participants" | "virtualBackground" | "avatarPicker" | "breakout" | "speakingTimeBalance" | "layout"
 *
 * To add a new panel in the future:
 *   1. Add a derived boolean (e.g. `const showFoo = activeSidePanel === "foo"`)
 *   2. Add a convenience setter (e.g. `const setShowFoo = useCallback((show) => set(show ? "foo" : null), [])`)
 *   3. Include both in the memoized return object
 */
export const useSidePanelState = () => {
  const [activeSidePanel, setActiveSidePanel] = useState(null)

  // Derived booleans
  const showChat = activeSidePanel === "chat"
  const showParticipants = activeSidePanel === "participants"
  const showVirtualBackground = activeSidePanel === "virtualBackground"
  const showAvatarPicker = activeSidePanel === "avatarPicker"
  const [showTroubleshoot, setShowTroubleshoot] = useState(false)
  const showBreakout = activeSidePanel === "breakout"
  const showSpeakingTimeBalance = activeSidePanel === "speakingTimeBalance"
  const showLayout = activeSidePanel === "layout"

  // Convenience setters (accept boolean toggle style). Stable identity keeps
  // panelState memoized for GlobalCallContent's context value.
  const setShowChat = useCallback(
    (show) => setActiveSidePanel(show ? "chat" : null),
    [],
  )
  const setShowParticipants = useCallback(
    (show) => setActiveSidePanel(show ? "participants" : null),
    [],
  )
  const setShowVirtualBackground = useCallback(
    (show) => setActiveSidePanel(show ? "virtualBackground" : null),
    [],
  )
  const setShowAvatarPicker = useCallback(
    (show) => setActiveSidePanel(show ? "avatarPicker" : null),
    [],
  )
  const setShowBreakout = useCallback(
    (show) => setActiveSidePanel(show ? "breakout" : null),
    [],
  )
  const setShowSpeakingTimeBalance = useCallback(
    (show) => setActiveSidePanel(show ? "speakingTimeBalance" : null),
    [],
  )
  const setShowLayout = useCallback(
    (show) => setActiveSidePanel(show ? "layout" : null),
    [],
  )

  // Chat sub-panel collapse state (tightly coupled to panel visibility)
  const [isChatCollapsed, setIsChatCollapsed] = useState(false)
  const [isAiCollapsed, setIsAiCollapsed] = useState(true)

  // Persisted chat tab selection so it survives open/close cycles
  const [activeChatTab, setActiveChatTab] = useState("room") // "room" | "ai"

  return useMemo(
    () => ({
      activeSidePanel,
      setActiveSidePanel,
      showChat,
      setShowChat,
      showParticipants,
      setShowParticipants,
      showVirtualBackground,
      setShowVirtualBackground,
      showAvatarPicker,
      setShowAvatarPicker,
      showTroubleshoot,
      setShowTroubleshoot,
      showBreakout,
      setShowBreakout,
      showSpeakingTimeBalance,
      setShowSpeakingTimeBalance,
      showLayout,
      setShowLayout,
      isChatCollapsed,
      setIsChatCollapsed,
      isAiCollapsed,
      setIsAiCollapsed,
      activeChatTab,
      setActiveChatTab,
    }),
    [
      activeSidePanel,
      showChat,
      showParticipants,
      showVirtualBackground,
      showAvatarPicker,
      showTroubleshoot,
      showBreakout,
      showSpeakingTimeBalance,
      showLayout,
      setShowChat,
      setShowParticipants,
      setShowVirtualBackground,
      setShowAvatarPicker,
      setShowTroubleshoot,
      setShowBreakout,
      setShowSpeakingTimeBalance,
      setShowLayout,
      isChatCollapsed,
      isAiCollapsed,
      activeChatTab,
    ],
  )
}

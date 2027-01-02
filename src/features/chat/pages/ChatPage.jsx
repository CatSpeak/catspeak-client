import { useState, useCallback, useMemo, useEffect } from "react"
import { createPortal } from "react-dom"
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom"
import { MessageCircle } from "lucide-react"
import { useSelector, useDispatch } from "react-redux"
import { motion as Motion, AnimatePresence } from "framer-motion"
import ChatSidebar from "../components/ChatSidebar"
import ChatArea from "../components/ChatArea"
import ChatUserPanel from "../components/ChatUserPanel"
import NewChatModal from "../components/modals/NewChatModal"
import AddMembersModal from "../components/modals/AddMembersModal"
import FileSizeLimitModal from "../components/modals/FileSizeLimitModal"
import { useAuth } from "@/features/auth"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { conversationsApi } from "@/store/api/social/conversationsApi"
import { setActiveChatPageConversation } from "@/store/slices/messageWidgetSlice"
import useMessageSignalR from "@/features/chat/hooks/useMessageSignalR"
import useChatMessageActions from "@/features/chat/hooks/useChatMessageActions"
import useChatMessages from "@/features/chat/hooks/useChatMessages"
import useChatConversations from "@/features/chat/hooks/useChatConversations"
import {
  getConversationDraft,
  setConversationDraft,
  clearConversationDraft,
} from "../utils/chatDraftStorage"
import { EmptyState } from "@/shared/components/ui/indicators"
import useMediaQuery from "@/shared/hooks/useMediaQuery"
import { useLanguage } from "@/shared/context/LanguageContext"
import { FluentAnimation } from "@/shared/components/ui/animations"

/**
 * ChatPage — fullscreen chat page.
 *
 * Orchestrates the three-panel layout:
 *   Sidebar (360px) | Chat Area (flex-1) | Info Panel (360px, toggleable inline or drawer)
 */
const ChatPage = () => {
  const { t } = useLanguage()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { id: routeId } = useParams()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  // C9a-06: when the user opened chat from a class, keep a way back. Accept a
  // same-origin workspace class path via `?from=` or router state; ignore
  // anything else so we never navigate to an unexpected target.
  const rawFrom = searchParams.get("from") || location.state?.from || null
  const classBackTarget =
    typeof rawFrom === "string" &&
    /^\/workspace\/(?:learning|courses)\/class\/\d+$/.test(rawFrom)
      ? rawFrom
      : null
  // Wide screen breakpoint: only show 3 inline columns when >= 1440px to prevent crushing ChatArea
  const isWideScreen = useMediaQuery("(min-width: 1440px)")

  // ── Auth & Profile ─────────────────────────────────────
  const { user: authUser } = useAuth()
  const { data: userProfile } = useGetUserProfileQuery()

  // ── Route & Selection State ─────────────────────────────
  const selectedId = routeId || null
  // Chat ids are numeric; reject junk route params instead of querying them.
  const isInvalidRouteId =
    Boolean(selectedId) && !/^\d+$/.test(String(selectedId))
  const queryId = isInvalidRouteId ? null : selectedId

  // ── UI State ───────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState("")
  const [showInfoPanel, setShowInfoPanel] = useState(false)
  const [infoPanelView, setInfoPanelView] = useState("main")
  const [draftSyncConvId, setDraftSyncConvId] = useState(selectedId)
  const [inputValue, setInputValue] = useState(() =>
    getConversationDraft(selectedId),
  )
  const [isNewChatOpen, setIsNewChatOpen] = useState(false)
  const [isQuickAddMembersOpen, setIsQuickAddMembersOpen] = useState(false)

  // Restore saved draft immediately whenever active conversation changes
  if (selectedId !== draftSyncConvId) {
    setDraftSyncConvId(selectedId)
    setInputValue(getConversationDraft(selectedId))
  }

  const handleInputChange = useCallback(
    (nextVal) => {
      const text = typeof nextVal === "string" ? nextVal : nextVal?.target?.value ?? ""
      setInputValue(text)
      if (selectedId) {
        setConversationDraft(selectedId, text)
      }
    },
    [selectedId],
  )

  // ── Chat Custom Hooks ──────────────────────────────────
  const {
    activeMessages,
    accumulatedMessagesCount,
    isLoadingMessages,
    isFetchingOlder,
    isFetchingNewer,
    hasMoreMessages,
    hasMoreAfter,
    isViewingAroundWindow,
    targetHighlightId,
    jumpToMessage,
    clearTargetHighlight,
    handleLoadMoreMessages,
    handleLoadNewerMessages,
    resetToLatest,
    optimisticEditMessage,
    optimisticToggleReaction,
    addOptimisticMessage,
    resolveOptimisticMessage,
    failOptimisticMessage,
    retryOptimisticMessageMarkSending,
    removeOptimisticMessage,
    removeMessageLocal,
  } = useChatMessages(queryId)

  const {
    conversations,
    activeConversation,
    isLoadingConversations,
    isFetchingConversations,
    isConversationsError,
    refetchConversations,
    unreadCountAtOpen,
    clearUnreadDivider,
  } = useChatConversations(queryId, accumulatedMessagesCount)

  const isConversationUnavailable =
    Boolean(selectedId) &&
    !isInvalidRouteId &&
    !activeConversation &&
    !isLoadingConversations &&
    !isFetchingConversations

  const {
    replyingTo,
    pendingUpload,
    isFileSizeModalOpen,
    closeFileSizeModal,
    handleReply,
    handleCancelReply,
    handleSend: sendAction,
    handleSendVoice: sendVoiceAction,
    handleRetryUpload,
    handleCancelUpload,
    handleDeleteForMe: deleteForMeAction,
    handleRecall,
    handleEditMessage: editMessageAction,
    handleToggleReaction: toggleReactionAction,
    handlePinMessage,
    handleUnpinMessage,
  } = useChatMessageActions(selectedId)

  const handleDeleteForMe = useCallback(
    async (message) => {
      const msgId = message?.id || message?.messageId
      await deleteForMeAction(message)
      if (msgId) removeMessageLocal(msgId)
    },
    [deleteForMeAction, removeMessageLocal],
  )

  const handleEditMessage = useCallback(
    async (message, newContent) => {
      const msgId = message?.id || message?.messageId
      if (msgId) optimisticEditMessage(msgId, newContent)
      await editMessageAction(message, newContent)
    },
    [optimisticEditMessage, editMessageAction],
  )

  const handleToggleReaction = useCallback(
    async (message, emoji) => {
      const msgId = message?.id || message?.messageId
      if (msgId) optimisticToggleReaction(msgId, emoji)
      await toggleReactionAction(message, emoji)
    },
    [optimisticToggleReaction, toggleReactionAction],
  )

  const { startTyping, stopTyping, typingUsers } = useMessageSignalR({
    activeConversationId: queryId,
  })

  // Get Friend Status Map from Redux
  const friendOnlineStatus = useSelector(
    (state) => state.notification.friendOnlineStatus,
  )

  // ── Sync Active Conversation with Redux ────────────────
  useEffect(() => {
    dispatch(setActiveChatPageConversation(queryId || null))
    return () => {
      dispatch(setActiveChatPageConversation(null))
    }
  }, [queryId, dispatch])

  // ── Current User Formatting ────────────────────────────
  const currentUser = useMemo(() => {
    const profile = userProfile?.data
    return {
      id: authUser?.accountId,
      sourceAccountId: authUser?.sourceAccountId ?? profile?.sourceAccountId ?? null,
      name: profile?.username || authUser?.username || t?.chat?.me || "Me",
      avatar: profile?.avatarImageUrl || authUser?.avatarImageUrl || null,
      status: "online",
      about: profile?.level || t?.chat?.userPanel?.student || "Student",
    }
  }, [authUser, userProfile, t])

  // ── Handlers ───────────────────────────────────────────
  const handleSelectConversation = useCallback(
    (convId) => {
      navigate(`/chat/${convId}`)
      setInfoPanelView("main")
      handleCancelReply()
    },
    [navigate, handleCancelReply],
  )

  const handleBack = useCallback(() => {
    if (classBackTarget) {
      navigate(classBackTarget)
    } else {
      navigate("/chat")
    }
    setShowInfoPanel(false)
    setInfoPanelView("main")
    handleCancelReply()
  }, [navigate, handleCancelReply, classBackTarget])

  const handleToggleInfo = useCallback(() => {
    setShowInfoPanel((prev) => {
      if (prev && infoPanelView === "main") {
        return false
      }
      setInfoPanelView("main")
      return true
    })
  }, [infoPanelView])

  const handleToggleSearch = useCallback(() => {
    setShowInfoPanel((prev) => {
      if (prev && infoPanelView === "search") {
        return false
      }
      setInfoPanelView("search")
      return true
    })
  }, [infoPanelView])

  const handleJumpToMessage = useCallback(
    (messageId) => {
      jumpToMessage(messageId)
    },
    [jumpToMessage],
  )

  const handleLeaveGroup = useCallback(() => {
    navigate("/chat")
    setShowInfoPanel(false)
    handleCancelReply()
    dispatch(conversationsApi.util.invalidateTags(["Conversations"]))
  }, [navigate, dispatch, handleCancelReply])

  // Close drawer on Escape key when open in drawer mode
  useEffect(() => {
    if (!showInfoPanel || isWideScreen) return
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowInfoPanel(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [showInfoPanel, isWideScreen])

  const handleSend = useCallback(
    async (text, file, extraOptions = {}) => {
      if (hasMoreAfter || isViewingAroundWindow) {
        resetToLatest()
      }
      clearUnreadDivider()

      // Media uploads (single or multi-file array) use MediaUploadBubble progress flow
      const hasFiles = Array.isArray(file) ? file.length > 0 : Boolean(file)
      if (hasFiles) {
        const result = await sendAction(text, file, extraOptions)
        setInputValue("")
        clearConversationDraft(selectedId)
        return result
      }

      const trimmed = (text || "").trim()
      if (!trimmed || !selectedId) return

      // Optimistic UI for text messages (0ms instant render + retry on failure)
      const clientMessageId =
        extraOptions.clientMessageId ||
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)

      const currentReply = replyingTo
      const parentMessageId =
        currentReply?.id || currentReply?.messageId || null

      setInputValue("")
      clearConversationDraft(selectedId)
      handleCancelReply()

      addOptimisticMessage({
        conversationId: selectedId,
        content: trimmed,
        messageType: extraOptions.messageType || "Text",
        clientMessageId,
        sender: currentUser,
        parentMessageId,
        replyToMessage: currentReply,
        mentionedAccountIds: extraOptions.mentionedAccountIds || [],
        retryPayload: {
          text: trimmed,
          extraOptions: {
            ...extraOptions,
            clientMessageId,
            parentMessageId,
          },
        },
      })

      sendAction(trimmed, null, {
        ...extraOptions,
        clientMessageId,
        parentMessageId,
        clearReply: false,
        silentErrorToast: true,
      })
        .then((serverMsg) => {
          resolveOptimisticMessage(clientMessageId, serverMsg)
        })
        .catch((err) => {
          failOptimisticMessage(
            clientMessageId,
            err?.data?.message || err?.message || "Failed to send",
          )
        })
    },
    [
      hasMoreAfter,
      isViewingAroundWindow,
      resetToLatest,
      sendAction,
      selectedId,
      replyingTo,
      handleCancelReply,
      addOptimisticMessage,
      currentUser,
      resolveOptimisticMessage,
      failOptimisticMessage,
      clearUnreadDivider,
    ],
  )

  const handleRetryFailedMessage = useCallback(
    (failedMsg) => {
      const clientMessageId = failedMsg?.clientMessageId
      const payload = failedMsg?._retryPayload
      if (!clientMessageId || !payload?.text) return

      retryOptimisticMessageMarkSending(clientMessageId)
      sendAction(payload.text, null, {
        ...(payload.extraOptions || {}),
        clientMessageId,
        clearReply: false,
        silentErrorToast: true,
      })
        .then((serverMsg) => {
          resolveOptimisticMessage(clientMessageId, serverMsg)
        })
        .catch((err) => {
          failOptimisticMessage(
            clientMessageId,
            err?.data?.message || err?.message || "Failed to send",
          )
        })
    },
    [
      retryOptimisticMessageMarkSending,
      sendAction,
      resolveOptimisticMessage,
      failOptimisticMessage,
    ],
  )

  const handleDiscardFailedMessage = useCallback(
    (failedMsg) => {
      if (failedMsg?.clientMessageId) {
        removeOptimisticMessage(failedMsg.clientMessageId)
      }
    },
    [removeOptimisticMessage],
  )

  const handleSendVoice = useCallback(
    async (file, duration) => {
      if (hasMoreAfter || isViewingAroundWindow) {
        resetToLatest()
      }
      return sendVoiceAction(file, duration)
    },
    [hasMoreAfter, isViewingAroundWindow, resetToLatest, sendVoiceAction],
  )

  return (
    <FluentAnimation className="flex lg:gap-4 lg:p-4 h-[calc(100dvh-56px)] min-h-0 overflow-hidden bg-primary2 dark:bg-[#0F0F0F]">
      {/* ── Sidebar ──────────────────────────────────── */}
      <div
        className={`${selectedId ? "hidden lg:flex" : "flex"} flex-col w-full lg:w-[360px] shrink-0 min-h-0`}
      >
        {classBackTarget && (
          <button
            type="button"
            onClick={handleBack}
            className="mb-2 flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#990011] dark:text-red-400 hover:bg-[#990011]/5 dark:hover:bg-red-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-red-400"
          >
            <span aria-hidden="true">←</span>
            {t?.chat?.backToClass || "Quay lại lớp"}
          </button>
        )}
        <div className="flex-1 min-h-0">
        <ChatSidebar
          conversations={conversations}
          currentUser={currentUser}
          friendOnlineStatus={friendOnlineStatus}
          selectedId={selectedId}
          onSelect={handleSelectConversation}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNewChatClick={() => setIsNewChatOpen(true)}
          isLoading={isLoadingConversations}
          isError={isConversationsError}
          onRetry={refetchConversations}
        />
        </div>
      </div>

      {/* ── Chat Area ────────────────────────────────── */}
      {selectedId ? (
        isInvalidRouteId || isConversationUnavailable ? (
          <EmptyState
            variant="detailed"
            className="flex-1"
            icon={MessageCircle}
            title={t?.chat?.conversationNotFound || "Conversation not found"}
            description={
              t?.chat?.conversationNotFoundDesc ||
              "This conversation does not exist or you don't have access to it."
            }
            action={
              <button
                type="button"
                onClick={handleBack}
                className="mt-4 px-4 py-2 rounded-full bg-[#990011] text-white text-sm font-semibold hover:bg-[#80000e]"
              >
                {t?.chat?.backToChats || "Back to messages"}
              </button>
            }
          />
        ) : (
        <ChatArea
          conversation={activeConversation}
          conversationId={selectedId}
          messages={activeMessages}
          currentUser={currentUser}
          inputValue={inputValue}
          onInputChange={handleInputChange}
          unreadCountAtOpen={unreadCountAtOpen}
          onSend={handleSend}
          onSendVoice={handleSendVoice}
          onBack={handleBack}
          backLabel={classBackTarget ? (t?.chat?.backToClass || "Quay lại lớp") : undefined}
          onToggleInfo={handleToggleInfo}
          onToggleSearch={handleToggleSearch}
          onAddMembers={
            activeConversation?.isGroup
              ? () => setIsQuickAddMembersOpen(true)
              : undefined
          }
          isSearchOpen={showInfoPanel && infoPanelView === "search"}
          showInfoActive={showInfoPanel}
          friendOnlineStatus={friendOnlineStatus}
          isLoading={
            isLoadingMessages ||
            (!activeConversation &&
              (isLoadingConversations || isFetchingConversations))
          }
          isLoadingMore={isFetchingOlder}
          isLoadingNewer={isFetchingNewer}
          hasMoreMessages={hasMoreMessages}
          hasMoreAfter={hasMoreAfter}
          isViewingAroundWindow={isViewingAroundWindow}
          onLoadMoreMessages={handleLoadMoreMessages}
          onLoadNewerMessages={handleLoadNewerMessages}
          onResetToLatest={resetToLatest}
          targetHighlightId={targetHighlightId}
          clearTargetHighlight={clearTargetHighlight}
          onJumpToMessage={handleJumpToMessage}
          typingUsers={typingUsers}
          onStartTyping={startTyping}
          onStopTyping={stopTyping}
          replyingTo={replyingTo}
          onReply={handleReply}
          onCancelReply={handleCancelReply}
          onDeleteForMe={handleDeleteForMe}
          onRecall={handleRecall}
          onEdit={handleEditMessage}
          onToggleReaction={handleToggleReaction}
          onPin={handlePinMessage}
          onUnpin={handleUnpinMessage}
          pendingUpload={pendingUpload}
          onRetryUpload={handleRetryUpload}
          onCancelUpload={handleCancelUpload}
          onRetryFailedMessage={handleRetryFailedMessage}
          onDiscardFailedMessage={handleDiscardFailedMessage}
        />
        )
      ) : (
        <EmptyState
          variant="detailed"
          className="flex-1 hidden lg:flex"
          message={
            <div className="flex flex-col items-center justify-center">
              <MessageCircle size={48} className="text-[#990011] dark:text-red-400 mb-4" />
              <h2 className="text-lg font-semibold text-black dark:text-white mb-1">
                {t?.chat?.yourMessages || "Your Messages"}
              </h2>
              <p className="text-sm text-[#606060] dark:text-[#AAAAAA] text-center max-w-[260px]">
                {t?.chat?.selectConversationPrompt ||
                  "Select a conversation from the sidebar to start chatting"}
              </p>
            </div>
          }
        />
      )}

      {/* ── Info Panel (desktop inline on extra-wide screens) ── */}
      {showInfoPanel &&
        selectedId &&
        !isInvalidRouteId &&
        !isConversationUnavailable &&
        isWideScreen && (
        <div className="flex shrink-0 h-full">
          <ChatUserPanel
            conversation={activeConversation}
            currentUser={currentUser}
            onClose={() => setShowInfoPanel(false)}
            onLeaveGroup={handleLeaveGroup}
            friendOnlineStatus={friendOnlineStatus}
            isDrawer={false}
            initialView={infoPanelView}
            onJumpToMessage={handleJumpToMessage}
          />
        </div>
      )}

      {/* ── Info Panel Drawer (slide-over overlay on laptops, tablets, mobile) ── */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {showInfoPanel &&
              selectedId &&
              !isInvalidRouteId &&
              !isConversationUnavailable &&
              !isWideScreen && (
              <div className="fixed inset-0 z-[100] flex justify-end">
                {/* Backdrop */}
                <Motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 bg-black/40 backdrop-blur-xs"
                  onClick={() => setShowInfoPanel(false)}
                />

                {/* Drawer Container */}
                <Motion.div
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ type: "spring", damping: 28, stiffness: 300 }}
                  className="relative z-10 h-full w-full max-w-full sm:w-[360px] sm:max-w-[360px] shadow-2xl bg-white dark:bg-[#1A1A1A] border-l border-border dark:border-[#3F3F3F] overflow-hidden flex flex-col"
                >
                  <ChatUserPanel
                    conversation={activeConversation}
                    currentUser={currentUser}
                    onClose={() => setShowInfoPanel(false)}
                    onLeaveGroup={handleLeaveGroup}
                    friendOnlineStatus={friendOnlineStatus}
                    isDrawer={true}
                    initialView={infoPanelView}
                    onJumpToMessage={handleJumpToMessage}
                  />
                </Motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* ── New Chat Modal ───────────────────────────── */}
      <NewChatModal
        open={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onConversationCreated={handleSelectConversation}
      />

      {/* ── Quick Add Members Modal (from ChatHeader) ── */}
      {activeConversation?.isGroup && (
        <AddMembersModal
          open={isQuickAddMembersOpen}
          onClose={() => setIsQuickAddMembersOpen(false)}
          conversationId={activeConversation.id}
          currentUser={currentUser}
          groupParticipantIds={(activeConversation.participants || []).map(
            (p) => p.accountId || p.id,
          )}
        />
      )}

      {/* ── File Size Limit Modal ────────────────────── */}
      <FileSizeLimitModal
        open={isFileSizeModalOpen}
        onClose={closeFileSizeModal}
      />
    </FluentAnimation>
  )
}

export default ChatPage

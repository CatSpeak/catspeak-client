import React, {
  useState,
  useRef,
  useEffect,
  useContext,
  useMemo,
  useCallback,
} from "react"
import { useDispatch, useSelector } from "react-redux"
import { useAuth } from "@/features/auth"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import AuthModalContext from "@/shared/context/AuthModalContext"
import {
  useGetConversationsQuery,
  useMarkConversationAsReadMutation,
  conversationsApi,
} from "@/store/api/social/conversationsApi"
import useMessageSignalR from "../../hooks/useMessageSignalR"
import useChatMessageActions from "@/features/chat/hooks/useChatMessageActions"
import useChatMessages from "@/features/chat/hooks/useChatMessages"
import useClickOutside from "@/shared/hooks/useClickOutside"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import { StackTransition } from "@/shared/components/ui/animations"
import {
  closeWidget,
  setActiveConversation,
  toggleWidget,
  setView,
} from "@/store/slices/messageWidgetSlice"
import {
  selectTotalUnread,
  clearUnread,
} from "@/store/slices/notificationSlice"
import { MessageCircle } from "lucide-react"
import { Link } from "react-router-dom"
import MessageModal from "./MessageModal"
import ConversationListHeader from "./ConversationListHeader"
import ConversationDetailHeader from "./ConversationDetailHeader"
import ConversationList from "./ConversationList"
import ConversationDetail from "./ConversationDetail"
import FileSizeLimitModal from "../modals/FileSizeLimitModal"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  getConversationDraft,
  setConversationDraft,
  clearConversationDraft,
} from "../../utils/chatDraftStorage"

const MessageWidget = () => {
  const dispatch = useDispatch()
  const { t } = useLanguage()
  const { user: authUser, isAuthenticated } = useAuth()
  const { data: userProfile } = useGetUserProfileQuery(undefined, {
    skip: !isAuthenticated,
  })
  const { openAuthModal } = useContext(AuthModalContext)
  const { isOpen, activeConversationId, view } = useSelector(
    (state) => state.messageWidget,
  )
  const [input, setInput] = useState("")
  const [draftSyncConvId, setDraftSyncConvId] = useState(null)
  const [widgetUnreadAtOpen, setWidgetUnreadAtOpen] = useState(0)
  const [slideDirection, setSlideDirection] = useState(1)
  const [widgetSearch, setWidgetSearch] = useState("")
  const [widgetFilter, setWidgetFilter] = useState("all")

  // Restore saved draft whenever active widget conversation changes
  if (activeConversationId !== draftSyncConvId) {
    setDraftSyncConvId(activeConversationId)
    setInput(getConversationDraft(activeConversationId))
  }

  // ── Chat Message Actions Hook ──────────────────────────
  const {
    replyingTo,
    pendingUpload,
    isFileSizeModalOpen,
    closeFileSizeModal,
    handleReply,
    handleCancelReply,
    handleSend: sendAction,
    handleSendVoice,
    handleRetryUpload,
    handleCancelUpload,
    handleDeleteForMe: deleteForMeAction,
    handleRecall,
    handleEditMessage: editMessageAction,
    handleToggleReaction: toggleReactionAction,
  } = useChatMessageActions(activeConversationId)

  const totalUnreadCountRedux = useSelector(selectTotalUnread)
  const friendOnlineStatus = useSelector(
    (state) => state.notification?.friendOnlineStatus || {},
  )
  const widgetRef = useRef(null)

  const currentUser = useMemo(() => {
    const profile = userProfile?.data
    return {
      id: authUser?.accountId,
      sourceAccountId: authUser?.sourceAccountId ?? profile?.sourceAccountId ?? null,
      name: profile?.username || authUser?.username || "Me",
      avatar: profile?.avatarImageUrl || authUser?.avatarImageUrl || null,
    }
  }, [authUser, userProfile])

  // Handle click outside to close
  useClickOutside(
    widgetRef,
    () => {
      dispatch(closeWidget())
    },
    {
      enabled: isOpen,
      ignoreSelector:
        "[data-message-widget-portal], [data-popover-portal], [role='dialog']",
    },
  )

  // Fetch conversations from API
  const {
    data: conversations = [],
    isLoading,
    isError,
    isSuccess,
  } = useGetConversationsQuery(undefined, { skip: !isAuthenticated })

  // Exclude muted conversations from header red unread badge
  const totalUnreadCountServer = conversations.reduce(
    (sum, c) => sum + (c.isMuted ? 0 : c.unreadCount || 0),
    0,
  )
  // Always trust server total once loaded (avoid JS falsy `0 || staleRedux` bug)
  const totalUnreadCount = isSuccess
    ? totalUnreadCountServer
    : totalUnreadCountRedux

  // Find active conversation object
  const selected = conversations.find(
    (c) => c.conversationId === activeConversationId,
  )

  const activeConversation = useMemo(() => {
    if (!selected) return null
    return {
      id: selected.conversationId,
      type: selected.isGroup ? "group" : "direct",
      name: selected.isGroup
        ? selected.groupName
        : selected.friend?.fullName || selected.friend?.username || "Chat",
      participants: selected.participants || [],
      unreadCount: selected.unreadCount || 0,
      isMuted: Boolean(selected.isMuted),
      isBlockedByMe: Boolean(selected.isBlockedByMe),
      isBlockedByPeer: Boolean(selected.isBlockedByPeer),
      createdById: selected.createdById,
      friend: selected.friend,
      isGroup: selected.isGroup,
      groupName: selected.groupName,
      groupAvatar: selected.groupAvatar,
    }
  }, [selected])

  // Preserve last valid conversation object so exiting detail screen never loses its header/avatar
  const [cachedConversation, setCachedConversation] = useState(activeConversation)
  if (activeConversation && activeConversation !== cachedConversation) {
    setCachedConversation(activeConversation)
  }
  const displayedConversation = activeConversation || cachedConversation

  // Fetch messages for selected conversation while widget has activeConversationId
  const shouldFetchMessages = Boolean(isOpen && activeConversationId)
  const activeConvIdToFetch = shouldFetchMessages ? activeConversationId : null

  const {
    activeMessages,
    isLoadingMessages: messagesLoading,
    isFetchingOlder,
    hasMoreMessages,
    handleLoadMoreMessages,
    optimisticEditMessage,
    optimisticToggleReaction,
    addOptimisticMessage,
    resolveOptimisticMessage,
    failOptimisticMessage,
    retryOptimisticMessageMarkSending,
    removeOptimisticMessage,
    removeMessageLocal,
  } = useChatMessages(activeConvIdToFetch)

  const handleDeleteForMe = useCallback(
    async (message) => {
      const msgId = message?.id || message?.messageId
      await deleteForMeAction(message)
      if (msgId) removeMessageLocal(msgId)
    },
    [deleteForMeAction, removeMessageLocal],
  )

  // Preserve last non-empty messages so exiting detail screen never flashes empty state
  const [cachedMessages, setCachedMessages] = useState(activeMessages)
  if (
    activeMessages &&
    activeMessages.length > 0 &&
    activeMessages !== cachedMessages
  ) {
    setCachedMessages(activeMessages)
  }
  const displayedMessages =
    activeMessages && activeMessages.length > 0
      ? activeMessages
      : cachedMessages || []

  // -- SignalR Integration --
  const { startTyping, stopTyping, typingUsers } = useMessageSignalR({
    activeConversationId: shouldFetchMessages ? activeConversationId : null,
  })

  const [markConversationAsRead] = useMarkConversationAsReadMutation()

  // Clear unread logic
  const clearUnreadLogic = useCallback(
    (convId) => {
      dispatch(clearUnread(convId))
      dispatch(
        conversationsApi.util.updateQueryData(
          "getConversations",
          undefined,
          (draft) => {
            const cachedConv = draft.find((c) => c.conversationId === convId)
            if (cachedConv) {
              cachedConv.unreadCount = 0
            }
          },
        ),
      )

      // Notify server to mark as read
      markConversationAsRead(convId).catch((err) =>
        console.error("Failed to mark conversation as read:", err),
      )
    },
    [dispatch, markConversationAsRead],
  )

  // Handle conversation selection
  const handleSelectConversation = (conv) => {
    setSlideDirection(1)
    setWidgetUnreadAtOpen(conv.unreadCount > 0 ? conv.unreadCount : 0)
    dispatch(setActiveConversation(conv.conversationId))
    handleCancelReply()
    clearUnreadLogic(conv.conversationId)
  }

  const markedConvIdRef = useRef(null)

  // Handle programmatically opened conversations or updates to active conversation
  useEffect(() => {
    if (!isOpen || view !== "detail" || !activeConversationId) {
      markedConvIdRef.current = null
      return
    }

    const currentCached = conversations.find(
      (c) =>
        Number(c.conversationId ?? c.id) === Number(activeConversationId) ||
        String(c.conversationId ?? c.id) === String(activeConversationId),
    )

    if (
      currentCached &&
      currentCached.unreadCount > 0 &&
      markedConvIdRef.current !== activeConversationId
    ) {
      markedConvIdRef.current = activeConversationId
      clearUnreadLogic(activeConversationId)
    }
  }, [isOpen, view, activeConversationId, conversations, clearUnreadLogic])

  // Handle back to list
  const handleBackToList = () => {
    setSlideDirection(-1)
    dispatch(setView("list"))
    handleCancelReply()
  }

  const handleEditMessage = useCallback(
    async (message, newContent) => {
      const msgId = message?.id || message?.messageId
      if (msgId) optimisticEditMessage(msgId, newContent)
      if (editMessageAction) await editMessageAction(message, newContent)
    },
    [optimisticEditMessage, editMessageAction],
  )

  const handleToggleReaction = useCallback(
    async (message, emoji) => {
      const msgId = message?.id || message?.messageId
      if (msgId) optimisticToggleReaction(msgId, emoji)
      if (toggleReactionAction) await toggleReactionAction(message, emoji)
    },
    [optimisticToggleReaction, toggleReactionAction],
  )

  // Handle send message (Optimistic UI for text messages, batch support for files)
  const handleSendMessage = async (text, file, extraOptions = {}) => {
    if (stopTyping) stopTyping()
    setWidgetUnreadAtOpen(0)
    const hasFiles = Array.isArray(file) ? file.length > 0 : Boolean(file)
    if (hasFiles) {
      await sendAction(text, file, extraOptions)
      setInput("")
      clearConversationDraft(activeConversationId)
      return
    }

    const trimmed = (text || "").trim()
    if (!trimmed || !activeConversationId) return

    const clientMessageId =
      extraOptions.clientMessageId ||
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)

    const currentReply = replyingTo
    const parentMessageId =
      currentReply?.id || currentReply?.messageId || null

    setInput("")
    clearConversationDraft(activeConversationId)
    handleCancelReply()

    addOptimisticMessage({
      conversationId: activeConversationId,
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
  }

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

  // Handle Enter key press
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage(input)
    }
  }

  // Filter out empty 1:1 conversations (unless active), apply tabs & search, and sort by latest timestamp matching ChatSidebar
  const filteredConversations = useMemo(() => {
    const isGroupConv = (c) =>
      c?.isGroup === true ||
      c?.isGroup === "true" ||
      c?.conversationType === "Group" ||
      c?.type === "group"

    let result = conversations.map((c) =>
      isGroupConv(c) && c.isGroup !== true ? { ...c, isGroup: true } : c,
    )

    result = result.filter((c) => {
      if (c.conversationId === activeConversationId) return true
      if (isGroupConv(c)) return true
      return Boolean(c.lastMessage || c.lastMessageType || c.lastMessageTime)
    })

    if (widgetFilter === "unread") {
      result = result.filter((c) => (c.unreadCount || 0) > 0)
    }
    if (widgetFilter === "groups") {
      result = result.filter((c) => isGroupConv(c))
    }

    if (widgetSearch.trim()) {
      const q = widgetSearch.toLowerCase().trim()
      result = result.filter((c) => {
        if (isGroupConv(c)) {
          return (c.groupName || c.name || "").toLowerCase().includes(q)
        }
        const hay = `${c.friend?.fullName || ""} ${c.friend?.username || ""}`.trim()
        return (hay || "chat user").toLowerCase().includes(q)
      })
    }

    result.sort((a, b) => {
      const aTime = a.lastMessageTime || a.createDate || ""
      const bTime = b.lastMessageTime || b.createDate || ""
      return new Date(bTime) - new Date(aTime)
    })

    return result
  }, [conversations, activeConversationId, widgetFilter, widgetSearch])

  return (
    <div className="relative flex items-center" ref={widgetRef}>
      <MessageModal isOpen={isOpen}>
        <StackTransition
          activeKey={view}
          direction={slideDirection}
          className="relative flex-1 w-full h-full min-h-0 overflow-hidden bg-white dark:bg-[#1A1A1A]"
          screenClassName="absolute inset-0 flex flex-col w-full h-full bg-white dark:bg-[#1A1A1A] overflow-hidden"
          onExitComplete={() => {
            if (view === "list") {
              dispatch(setActiveConversation(null))
            }
          }}
        >
          {view === "list" ? (
            <div className="flex flex-col flex-1 h-full w-full overflow-hidden bg-white dark:bg-[#1A1A1A]">
              <ConversationListHeader
                onClose={() => dispatch(closeWidget())}
                isLoading={isLoading}
                searchQuery={widgetSearch}
                onSearchChange={setWidgetSearch}
                filter={widgetFilter}
                onFilterChange={setWidgetFilter}
              />
              <ConversationList
                conversations={filteredConversations}
                currentUser={currentUser}
                friendOnlineStatus={friendOnlineStatus}
                isLoading={isLoading}
                isError={isError}
                onSelectConversation={handleSelectConversation}
              />
              {/* Link to full chat page (Figma: clean centered "Xem tất cả") */}
              <Link
                to={
                  activeConversationId
                    ? `/chat/${activeConversationId}`
                    : "/chat"
                }
                onClick={() => dispatch(closeWidget())}
                className="h-11 flex items-center justify-center border-t border-border/70 dark:border-[#3F3F3F]/70 px-4 text-sm font-medium text-[#2563EB] dark:text-blue-400 hover:bg-[#F2F2F2] dark:hover:bg-[#272727] active:bg-[#E6E6E6] dark:active:bg-[#3D3D3D] transition-colors shrink-0"
              >
                {t?.chat?.seeAll || t?.common?.seeAll || "Xem tất cả"}
              </Link>
            </div>
          ) : (
            <div className="flex flex-col flex-1 h-full w-full overflow-hidden bg-white dark:bg-[#1A1A1A]">
              <ConversationDetailHeader
                conversation={displayedConversation}
                onBack={handleBackToList}
                onClose={() => dispatch(closeWidget())}
              />
              <ConversationDetail
                conversation={displayedConversation}
                messages={displayedMessages}
                currentUser={currentUser}
                isLoading={messagesLoading}
                hasMoreMessages={hasMoreMessages}
                isLoadingMore={isFetchingOlder}
                onLoadMoreMessages={handleLoadMoreMessages}
                input={input}
                onInputChange={(e) => {
                  const val =
                    typeof e === "string" ? e : (e?.target?.value ?? "")
                  setInput(val)
                  if (activeConversationId) {
                    setConversationDraft(activeConversationId, val)
                  }
                  if (val.trim().length > 0) {
                    if (startTyping) startTyping()
                  } else {
                    if (stopTyping) stopTyping()
                  }
                }}
                unreadCountAtOpen={widgetUnreadAtOpen}
                onSendMessage={handleSendMessage}
                onSendVoice={handleSendVoice}
                onKeyPress={handleKeyPress}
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
                pendingUpload={pendingUpload}
                onRetryUpload={handleRetryUpload}
                onCancelUpload={handleCancelUpload}
                onRetryFailedMessage={handleRetryFailedMessage}
                onDiscardFailedMessage={handleDiscardFailedMessage}
              />
            </div>
          )}
        </StackTransition>
      </MessageModal>

      <IconButton
        onClick={() => {
          if (!isAuthenticated) {
            openAuthModal("login")
            return
          }
          dispatch(toggleWidget())
        }}
        variant="ghost"
        aria-label={t?.messages?.title || "Messages"}
        badge={
          totalUnreadCount > 0 && (
            <span className="absolute top-0 right-0 z-10 flex h-4 min-w-[1rem] px-1 items-center justify-center rounded-full border-2 border-white dark:border-[#0F0F0F] bg-cath-red-700 text-[10px] font-bold leading-none text-white shadow-xs pointer-events-none">
              {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
            </span>
          )
        }
      >
        <MessageCircle size={20} strokeWidth={2} />
      </IconButton>

      {/* ── File Size Limit Modal ────────────────────── */}
      <FileSizeLimitModal
        open={isFileSizeModalOpen}
        onClose={closeFileSizeModal}
      />
    </div>
  )
}

export default MessageWidget

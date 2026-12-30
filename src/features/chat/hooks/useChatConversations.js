import { useMemo, useEffect, useRef, useState, useCallback } from "react"
import { useDispatch } from "react-redux"
import {
  conversationsApi,
  useGetConversationsQuery,
  useMarkConversationAsReadMutation,
} from "@/store/api/social/conversationsApi"
import { clearUnread } from "@/store/slices/notificationSlice"
import useConversationSignalR from "./useConversationSignalR"

/**
 * Custom hook for fetching conversation lists, formatting active conversation details,
 * and managing unread count sync and auto-mark-as-read side-effects.
 *
 * @param {string|number|null} selectedId - The currently selected conversation ID
 * @param {number} accumulatedMessagesCount - Total length of currently accumulated messages for active conversation
 */
export default function useChatConversations(selectedId) {
  const dispatch = useDispatch()
  const lastMarkedConvRef = useRef(null)
  const retriedConversationIdsRef = useRef(new Set())
  const [unreadDividerState, setUnreadDividerState] = useState({
    conversationId: null,
    count: 0,
    captured: false,
  })

  // Real-time group governance updates
  const signalRHandlers = useMemo(
    () => ({
      GroupUpdated: () => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations", "Messages"]))
      },
      MemberRoleChanged: () => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations", "Members"]))
      },
      OwnershipTransferred: () => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations", "Members"]))
      },
      MemberLeft: () => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations", "Members", "Messages"]))
      },
      ConversationUpdated: () => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations", "Members", "Messages"]))
      },
      MessagePinned: (payload) => {
        const cId =
          typeof payload === "object"
            ? payload?.conversationId ?? payload?.conversation_id
            : payload
        dispatch(
          conversationsApi.util.invalidateTags([
            ...(cId
              ? [
                  { type: "PinnedMessages", id: Number(cId) },
                  { type: "PinnedMessages", id: String(cId) },
                ]
              : ["PinnedMessages"]),
          ]),
        )
      },
      MessageUnpinned: (payload) => {
        const cId =
          typeof payload === "object"
            ? payload?.conversationId ?? payload?.conversation_id
            : payload
        dispatch(
          conversationsApi.util.invalidateTags([
            ...(cId
              ? [
                  { type: "PinnedMessages", id: Number(cId) },
                  { type: "PinnedMessages", id: String(cId) },
                ]
              : ["PinnedMessages"]),
          ]),
        )
      },
    }),
    [dispatch],
  )
  useConversationSignalR(signalRHandlers)

  const {
    data: conversationsResponse = [],
    isLoading: isLoadingConversations,
    isFetching: isFetchingConversations,
    isError: isConversationsError,
    error: conversationsError,
    refetch: refetchConversations,
  } = useGetConversationsQuery()

  const [markConversationAsRead] = useMarkConversationAsReadMutation()

  const rawConversationsList = useMemo(
    () =>
      Array.isArray(conversationsResponse)
        ? conversationsResponse
        : conversationsResponse?.data || [],
    [conversationsResponse],
  )

  const selectedKey = selectedId != null ? String(selectedId) : null
  if (selectedKey !== unreadDividerState.conversationId) {
    const matched = selectedKey
      ? rawConversationsList.find(
          (c) =>
            Number(c.conversationId ?? c.id) === Number(selectedKey) ||
            String(c.conversationId ?? c.id) === selectedKey,
        )
      : null
    setUnreadDividerState({
      conversationId: selectedKey,
      count: matched?.unreadCount > 0 ? matched.unreadCount : 0,
      captured: Boolean(matched) || !selectedKey,
    })
  } else if (
    selectedKey &&
    !unreadDividerState.captured &&
    rawConversationsList.length > 0
  ) {
    const matched = rawConversationsList.find(
      (c) =>
        Number(c.conversationId ?? c.id) === Number(selectedKey) ||
        String(c.conversationId ?? c.id) === selectedKey,
    )
    setUnreadDividerState({
      conversationId: selectedKey,
      count: matched?.unreadCount > 0 ? matched.unreadCount : 0,
      captured: true,
    })
  }

  const clearUnreadDivider = useCallback(() => {
    setUnreadDividerState((prev) =>
      prev.count > 0 ? { ...prev, count: 0, captured: true } : prev,
    )
  }, [])

  const conversations = useMemo(() => {
    if (!selectedId) return rawConversationsList

    return rawConversationsList.map((c) => {
      const cId = c.conversationId ?? c.id
      if (
        Number(cId) === Number(selectedId) ||
        String(cId) === String(selectedId)
      ) {
        return { ...c, unreadCount: 0 }
      }
      return c
    })
  }, [rawConversationsList, selectedId])

  // Automatically mark active conversation as read when selected or when new unread messages arrive for it
  useEffect(() => {
    if (!selectedId) {
      lastMarkedConvRef.current = null
      return
    }

    const currentCached = rawConversationsList.find(
      (c) =>
        Number(c.conversationId ?? c.id) === Number(selectedId) ||
        String(c.conversationId ?? c.id) === String(selectedId),
    )

    // Clear unread only if active conversation has unread items in RTK Query cache
    if (
      currentCached &&
      currentCached.unreadCount > 0 &&
      lastMarkedConvRef.current !== selectedId
    ) {
      lastMarkedConvRef.current = selectedId
      dispatch(clearUnread(selectedId))
      dispatch(
        conversationsApi.util.updateQueryData(
          "getConversations",
          undefined,
          (draft) => {
            const cachedConv = draft.find(
              (c) =>
                Number(c.conversationId ?? c.id) === Number(selectedId) ||
                String(c.conversationId ?? c.id) === String(selectedId),
            )
            if (cachedConv) {
              cachedConv.unreadCount = 0
            }
          },
        ),
      )
      markConversationAsRead(selectedId).catch(() => {})
    }
  }, [
    selectedId,
    rawConversationsList,
    markConversationAsRead,
    dispatch,
  ])

  const activeConversationRaw = useMemo(() => {
    if (!selectedId) return null
    return (
      conversations.find((c) => {
        const cId = c.conversationId ?? c.id
        return (
          Number(cId) === Number(selectedId) ||
          String(cId) === String(selectedId)
        )
      }) || null
    )
  }, [conversations, selectedId])

  // One-shot recovery: a conversation opened by URL (e.g. a freshly created
  // class group) may not be in the cached list yet. Refetch once per selected
  // id per mount instead of leaving the right pane blank.
  useEffect(() => {
    if (!selectedId) return
    if (isLoadingConversations || isFetchingConversations) return
    if (activeConversationRaw) return
    if (retriedConversationIdsRef.current.has(String(selectedId))) return

    retriedConversationIdsRef.current.add(String(selectedId))
    refetchConversations()
  }, [
    selectedId,
    isLoadingConversations,
    isFetchingConversations,
    activeConversationRaw,
    refetchConversations,
  ])

  const activeConversation = useMemo(() => {
    if (!activeConversationRaw) return null
    return {
      ...activeConversationRaw,
      id: activeConversationRaw.conversationId ?? activeConversationRaw.id,
      createdById: activeConversationRaw.createdById,
      type: activeConversationRaw.isGroup ? "group" : "direct",
      name: activeConversationRaw.isGroup
        ? activeConversationRaw.groupName
        : activeConversationRaw.friend?.fullName ||
          activeConversationRaw.friend?.username ||
          "Chat",
      participants: activeConversationRaw.participants || [],
      unreadCount: activeConversationRaw.unreadCount || 0,
      typing: [], // Typing indicators are currently not supported by backend spec
      friend: activeConversationRaw.friend,
      isGroup: activeConversationRaw.isGroup,
      groupName: activeConversationRaw.groupName,
      groupAvatar: activeConversationRaw.groupAvatar,
    }
  }, [activeConversationRaw])

  return {
    conversations,
    activeConversation,
    isLoadingConversations,
    isFetchingConversations,
    isConversationsError,
    conversationsError,
    refetchConversations,
    conversationsResponse,
    unreadCountAtOpen:
      unreadDividerState.conversationId === selectedKey
        ? unreadDividerState.count
        : 0,
    clearUnreadDivider,
  }
}

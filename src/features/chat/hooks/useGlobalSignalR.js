import React, { useMemo, useRef, useEffect, useCallback } from "react"
import { useDispatch, useSelector } from "react-redux"
import toast from "react-hot-toast"
import {
  conversationsApi,
  useGetConversationsQuery,
  useMarkConversationAsReadMutation,
} from "@/store/api/social/conversationsApi"
import {
  clearUnread,
  incrementUnread,
  setFriendOnlineStatus,
} from "@/store/slices/notificationSlice"
import {
  friendshipApi,
  useRespondFriendRequestMutation,
} from "@/store/api/social/friendshipApi"
import FriendRequestToast from "@/features/profile/components/FriendRequestToast"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useAuth } from "@/features/auth"
import { normalizeMessageType } from "../utils/messageMappingUtils"
import useConversationSignalR from "./useConversationSignalR"

/**
 * Global SignalR event handler — mounted once at the app level.
 * Handles toast notifications, unread badge tracking, and cache invalidation
 * for ALL hub events regardless of which page/widget the user is on.
 */
export const useGlobalSignalR = () => {
  const dispatch = useDispatch()
  const { t: tLanguage } = useLanguage()
  const { user } = useAuth()
  const currentUserId = user?.accountId
  const sourceAccountId = user?.sourceAccountId ?? null
  const [respondFriendRequest] = useRespondFriendRequestMutation()
  const activeConversationId = useSelector(
    (state) => state.messageWidget.activeConversationId,
  )
  const isWidgetOpen = useSelector((state) => state.messageWidget.isOpen)
  const [markConversationAsRead] = useMarkConversationAsReadMutation()

  // Fetch user conversations to auto-join SignalR groups on load
  const { data: conversationsResponse } = useGetConversationsQuery(undefined, {
    pollingInterval: 0,
  })

  const conversations = useMemo(() => {
    return Array.isArray(conversationsResponse)
      ? conversationsResponse
      : conversationsResponse?.data || []
  }, [conversationsResponse])

  // Ref to hold invoke so the NewConversation handler can call JoinConversation
  // without creating a circular dependency (invoke comes from useConversationSignalR
  // which needs handlers, but handlers need invoke).
  const invokeRef = useRef(null)
  const reconnectRef = useRef(null)
  const activeFriendToastIdsRef = useRef([])
  const conversationsRef = useRef(conversations)
  useEffect(() => {
    conversationsRef.current = conversations
  }, [conversations])

  // Single internal helper for presence updates
  const handleStatusUpdate = useCallback(
    (data, forcedStatus = null) => {
      const userId =
        typeof data === "object"
          ? (data?.userId ?? data?.accountId ?? data?.id)
          : data
      if (userId == null) return

      const isOnline =
        forcedStatus !== null
          ? forcedStatus
          : typeof data === "object"
          ? (typeof data?.isOnline === "boolean"
            ? data.isOnline
            : (data?.status === "online" || data?.status === 1))
          : true

      const lastSeen =
        (typeof data === "object" &&
          (data?.lastSeen || data?.lastOnline || data?.timestamp)) ||
        (!isOnline ? new Date().toISOString() : null)

      dispatch(setFriendOnlineStatus({ userId, isOnline, lastSeen }))

      dispatch(
        conversationsApi.util.updateQueryData(
          "getConversations",
          undefined,
          (draft) => {
            const list = Array.isArray(draft) ? draft : draft?.data || []
            list.forEach((conv) => {
              if (
                conv.friend &&
                Number(conv.friend.accountId || conv.friend.id) === Number(userId)
              ) {
                conv.friend.isOnline = isOnline
                if (lastSeen) {
                  conv.friend.lastSeen = lastSeen
                }
              }
              if (Array.isArray(conv.participants)) {
                conv.participants.forEach((p) => {
                  if (Number(p.accountId || p.id) === Number(userId)) {
                    p.isOnline = isOnline
                    if (lastSeen) {
                      p.lastSeen = lastSeen
                    }
                  }
                })
              }
            })
          },
        ),
      )
    },
    [dispatch],
  )

  // Single internal helper for read receipts
  const handleReadReceipt = useCallback(
    (...args) => {
      const convId =
        typeof args[0] === "object" ? args[0]?.conversationId : args[0]
      if (convId) {
        dispatch(
          conversationsApi.util.invalidateTags([
            { type: "Messages", id: Number(convId) },
            { type: "Messages", id: String(convId) },
          ]),
        )
      }
    },
    [dispatch],
  )

  // Helper for real-time friend request response (accept / decline)
  const handleFriendResponse = useCallback(
    (data) => {
      const userObj =
        data?.user ||
        data?.responder ||
        data?.addressee ||
        data?.friend ||
        data?.requester ||
        data?.sender ||
        (typeof data === "object" ? data : null)

      const targetId =
        userObj?.accountId ??
        userObj?.userId ??
        userObj?.id ??
        data?.targetAccountId ??
        data?.addresseeId ??
        data?.requesterId

      // Invalidate RTK Query cache tags so Profile button and Friends lists auto-update
      dispatch(
        friendshipApi.util.invalidateTags([
          ...(targetId
            ? [
                { type: "Friendship", id: targetId },
                { type: "Friend", id: `LIST-${targetId}` },
              ]
            : []),
          "Friendship",
          "Friend",
          "Follower",
          "Following",
          "FriendRequest",
          "Recommendation",
        ]),
      )
    },
    [dispatch],
  )

  // Define the helper here and assign it so we cover multiple possible event names
  // the backend developer might have used. Delay reconnects so the DB commits.
  const handleNewConversationEvent = useCallback(
    (conversation) => {
      setTimeout(() => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations"]))
      }, 500)

      const convId =
        typeof conversation === "object"
          ? (conversation?.conversationId ?? conversation?.ConversationId)
          : conversation

      if (convId && invokeRef.current) {
        invokeRef.current("JoinConversation", Number(convId)).catch((err) => {
          console.warn(
            "[GlobalSignalR] Failed to join conversation group, falling back to reconnect:",
            err,
          )
          if (reconnectRef.current) {
            setTimeout(() => reconnectRef.current(), 500)
          }
        })
      } else if (reconnectRef.current) {
        setTimeout(() => reconnectRef.current(), 500)
      }
    },
    [dispatch],
  )

  const handlers = useMemo(
    () => ({
      NewMessage: (...args) => {
        let conversationId, message
        if (args.length >= 2) {
          conversationId = args[0]
          message = args[1]
        } else {
          message = args[0]
          conversationId = message?.conversationId || message?.ConversationId
        }

        if (conversationId) {
          dispatch(
            conversationsApi.util.invalidateTags([
              { type: "Messages", id: conversationId },
            ]),
          )

          // Invalidate invite link and member cache when system messages arrive (e.g. invite link status changed/reset)
          const rawType = message?.messageType ?? message?.MessageType
          const msgType = normalizeMessageType(rawType)
          if (msgType === "System") {
            dispatch(
              conversationsApi.util.invalidateTags([
                { type: "GroupInviteLink", id: Number(conversationId) },
                { type: "GroupInviteLink", id: String(conversationId) },
                { type: "Members", id: Number(conversationId) },
                { type: "Members", id: String(conversationId) },
              ]),
            )
          }
        }

        const isChatPageOpen =
          window.location.pathname.startsWith("/chat") ||
          window.location.pathname.includes("/chat")
        const isViewingConversation =
          (isWidgetOpen || isChatPageOpen) &&
          activeConversationId &&
          Number(conversationId) === Number(activeConversationId)

        if (!isViewingConversation) {
          dispatch(conversationsApi.util.invalidateTags(["Conversations"]))
          if (conversationId) {
            const cachedConv = conversationsRef.current?.find(
              (c) =>
                Number(c.conversationId) === Number(conversationId) ||
                String(c.conversationId) === String(conversationId),
            )
            if (!cachedConv?.isMuted) {
              dispatch(incrementUnread(conversationId))
            }

            // Ensure the user is in the SignalR group for this conversation
            if (invokeRef.current) {
              invokeRef
                .current("JoinConversation", Number(conversationId))
                .catch(console.warn)
            }
          }
        } else {
          if (conversationId) {
            dispatch(clearUnread(conversationId))

            // Optimistically update conversation in cache: set unreadCount = 0 & update preview
            dispatch(
              conversationsApi.util.updateQueryData(
                "getConversations",
                undefined,
                (draft) => {
                  const cachedConv = draft.find(
                    (c) =>
                      Number(c.conversationId) === Number(conversationId) ||
                      String(c.conversationId) === String(conversationId),
                  )
                  if (cachedConv) {
                    cachedConv.unreadCount = 0
                    if (message) {
                      cachedConv.lastMessage =
                        message.messageContent ||
                        message.content ||
                        cachedConv.lastMessage
                      cachedConv.lastMessageTime =
                        message.createDate ||
                        message.timestamp ||
                        new Date().toISOString()
                      cachedConv.lastMessageSenderId =
                        message.senderId || message.sender?.accountId
                      cachedConv.lastMessageType =
                        message.messageType ||
                        message.type ||
                        message.lastMessageType ||
                        cachedConv.lastMessageType
                    }
                  }
                },
              ),
            )

            // Silently mark as read on backend without triggering server refetch
            markConversationAsRead(conversationId).catch(() => {})
          } else {
            dispatch(conversationsApi.util.invalidateTags(["Conversations"]))
          }
        }
      },

      ChatUpdated: () => {
        setTimeout(() => {
          dispatch(conversationsApi.util.invalidateTags(["Conversations"]))
        }, 500)
      },

      GroupUpdated: (data) => {
        const convId =
          typeof data === "object"
            ? (data?.conversationId ?? data?.ConversationId)
            : data
        if (convId) {
          dispatch(
            conversationsApi.util.invalidateTags([
              { type: "Conversations" },
              { type: "GroupInviteLink", id: Number(convId) },
              { type: "GroupInviteLink", id: String(convId) },
              { type: "Members", id: Number(convId) },
              { type: "Members", id: String(convId) },
            ]),
          )
        } else {
          dispatch(
            conversationsApi.util.invalidateTags([
              "Conversations",
              "GroupInviteLink",
              "Members",
            ]),
          )
        }
      },

      ConversationUpdated: (data) => {
        dispatch(conversationsApi.util.invalidateTags(["Conversations"]))
        const convId =
          typeof data === "object"
            ? (data?.conversationId ?? data?.ConversationId)
            : data
        if (convId) {
          dispatch(
            conversationsApi.util.invalidateTags([
              { type: "Messages", id: Number(convId) },
              { type: "Messages", id: String(convId) },
            ]),
          )
        }
      },

      ConversationRead: handleReadReceipt,
      MessageRead: handleReadReceipt,
      ReadReceipt: handleReadReceipt,

      FriendStatusChange: (data) => {
        if (!data || typeof data !== "object") {
          handleStatusUpdate(data)
          return
        }

        // Check if it's presence online/offline status
        if (
          data.isOnline !== undefined ||
          data.status === "online" ||
          data.status === "offline"
        ) {
          handleStatusUpdate(data)
          return
        }

        // Determine if it's an explicit accept or decline
        const actionStr = String(data.action || data.status || "").toLowerCase()
        const statusNum = Number(data.friendshipStatus)

        const isAccepted =
          data.isFriend === true ||
          actionStr === "accept" ||
          actionStr === "accepted" ||
          statusNum === 2 ||
          data.friendshipStatus === "Accepted"

        const isDeclined =
          actionStr === "decline" ||
          actionStr === "declined" ||
          actionStr === "reject" ||
          actionStr === "rejected" ||
          statusNum === 3 ||
          data.friendshipStatus === "Declined" ||
          data.friendshipStatus === "Rejected"

        if (isAccepted) {
          handleFriendResponse(data, true)
        } else if (isDeclined) {
          handleFriendResponse(data, false)
        } else {
          // If pending (status 1) or unspecified change, just refresh cache without showing decline toast
          handleFriendResponse(data, null)
        }
      },
      FriendRequestAccepted: (data) => handleFriendResponse(data, true),
      FriendRequestDeclined: (data) => handleFriendResponse(data, false),
      FriendRequestRejected: (data) => handleFriendResponse(data, false),
      FriendRequestResponded: (data) => {
        const actionStr = String(data?.action || data?.status || "").toLowerCase()
        const isAccepted =
          data?.isFriend === true ||
          data?.isAccepted === true ||
          actionStr === "accept" ||
          actionStr === "accepted"
        const isDeclined =
          actionStr === "decline" ||
          actionStr === "declined" ||
          actionStr === "reject" ||
          actionStr === "rejected"

        if (isAccepted) {
          handleFriendResponse(data, true)
        } else if (isDeclined) {
          handleFriendResponse(data, false)
        } else {
          handleFriendResponse(data, null)
        }
      },
      FriendshipUpdated: (data) => {
        const actionStr = String(data?.action || data?.status || "").toLowerCase()
        const statusNum = Number(data?.friendshipStatus)
        const isAccepted =
          data?.isFriend === true ||
          actionStr === "accept" ||
          actionStr === "accepted" ||
          statusNum === 2
        const isDeclined =
          actionStr === "decline" ||
          actionStr === "declined" ||
          actionStr === "reject" ||
          actionStr === "rejected" ||
          statusNum === 3

        if (isAccepted) {
          handleFriendResponse(data, true)
        } else if (isDeclined) {
          handleFriendResponse(data, false)
        } else {
          handleFriendResponse(data, null)
        }
      },
      FriendshipStatusChanged: (data) => {
        const actionStr = String(data?.action || data?.status || "").toLowerCase()
        const statusNum = Number(data?.friendshipStatus)
        const isAccepted =
          data?.isFriend === true ||
          actionStr === "accept" ||
          actionStr === "accepted" ||
          statusNum === 2
        const isDeclined =
          actionStr === "decline" ||
          actionStr === "declined" ||
          actionStr === "reject" ||
          actionStr === "rejected" ||
          statusNum === 3

        if (isAccepted) {
          handleFriendResponse(data, true)
        } else if (isDeclined) {
          handleFriendResponse(data, false)
        } else {
          handleFriendResponse(data, null)
        }
      },
      UserStatusChanged: (data) => handleStatusUpdate(data),
      UserOnline: (data) => handleStatusUpdate(data, true),
      UserOffline: (data) => handleStatusUpdate(data, false),

      NewFriendRequest: async (data) => {
        dispatch(friendshipApi.util.invalidateTags(["FriendRequest"]))

        let friendshipId = data?.friendshipId || data?.id
        let sender =
          data?.requester ||
          data?.sender ||
          data?.user ||
          (typeof data === "object" ? data : null)

        // If payload lacks details, fetch latest pending request from API
        if (!sender?.fullName && !sender?.username && !friendshipId) {
          try {
            const result = await dispatch(
              friendshipApi.endpoints.getPendingFriendRequests.initiate(
                undefined,
                { forceRefetch: true },
              ),
            ).unwrap()
            const list = Array.isArray(result) ? result : result?.data || []
            if (list.length > 0) {
              const latest = list[list.length - 1] || list[0]
              friendshipId = latest.friendshipId
              sender = latest.requester || latest.user || latest
            }
          } catch (err) {
            console.warn(
              "[GlobalSignalR] Could not fetch latest pending friend request:",
              err,
            )
          }
        }

        const toastId = `friend-request-${friendshipId || Date.now()}`

        // Track and limit active friend request toasts to maximum 3 (FIFO)
        activeFriendToastIdsRef.current = activeFriendToastIdsRef.current.filter(
          (id) => id !== toastId,
        )
        activeFriendToastIdsRef.current.push(toastId)

        // Dismiss oldest if more than 3
        while (activeFriendToastIdsRef.current.length > 3) {
          const oldestToastId = activeFriendToastIdsRef.current.shift()
          if (oldestToastId) {
            toast.dismiss(oldestToastId)
          }
        }

        const handleRemoveToast = (id) => {
          activeFriendToastIdsRef.current = activeFriendToastIdsRef.current.filter(
            (tId) => tId !== id,
          )
          toast.dismiss(id)
        }

        toast.custom(
          (t) =>
            React.createElement(FriendRequestToast, {
              toastInstance: t,
              friendshipId: friendshipId,
              sender: sender,
              onClose: () => handleRemoveToast(t.id),
              onRespond: async (action) => {
                handleRemoveToast(t.id)
                try {
                  await respondFriendRequest({ friendshipId, action }).unwrap()
                } catch (err) {
                  toast.error(
                    tLanguage.profile?.friends?.actions?.error ||
                      "Có lỗi xảy ra",
                  )
                  console.error(err)
                }
              },
            }),
          {
            id: toastId,
            duration: 10000,
            position: "top-right",
          },
        )
      },
      NewConversation: handleNewConversationEvent,
      ConversationCreated: handleNewConversationEvent,
      MemberRemoved: (payload) => {
        const cId = Number(payload?.conversationId)
        const removedAccountId = Number(
          payload?.removedAccountId ?? payload?.accountId ?? payload?.userId,
        )
        const myId = Number(currentUserId)
        const mySourceId = sourceAccountId ? Number(sourceAccountId) : null

        dispatch(
          conversationsApi.util.invalidateTags([
            "Conversations",
            { type: "Members", id: cId },
            { type: "Messages", id: cId },
          ]),
        )

        // If current user (or source teacher ID) is the removed member, close chat
        if (
          removedAccountId === myId ||
          (mySourceId && removedAccountId === mySourceId)
        ) {
          if (
            typeof window !== "undefined" &&
            window.location.pathname.includes(`/chat/${cId}`)
          ) {
            window.location.href = "/chat"
          }
          toast.error(
            payload?.actorName
              ? `Bạn đã bị ${payload.actorName} xóa khỏi nhóm.`
              : "Bạn đã bị xóa khỏi nhóm trò chuyện.",
            // RC-11: SignalR + conversation refresh can deliver MemberRemoved
            // twice; reuse one toast id so it updates instead of stacking.
            { id: `member-removed-${cId}` },
          )
        }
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
    [
      dispatch,
      activeConversationId,
      isWidgetOpen,
      respondFriendRequest,
      tLanguage,
      handleReadReceipt,
      handleStatusUpdate,
      handleFriendResponse,
      markConversationAsRead,
      handleNewConversationEvent,
      currentUserId,
      sourceAccountId,
    ],
  )

  const { isConnected, invoke, reconnect } = useConversationSignalR(handlers)

  // Keep invokeRef and reconnectRef in sync
  useEffect(() => {
    invokeRef.current = invoke
    reconnectRef.current = reconnect
  }, [invoke, reconnect])

  // Automatically join SignalR groups for ALL of the user's conversations as soon as SignalR connects
  useEffect(() => {
    if (isConnected && invoke) {
      if (conversations.length > 0) {
        conversations.forEach((c) => {
          const convId = c.conversationId || c.id
          if (convId) {
            invoke("JoinConversation", Number(convId)).catch((err) => {
              console.warn(
                `[GlobalSignalR] Auto-join failed for conversation ${convId}:`,
                err,
              )
            })
          }
        })
      }

      // Section 3.3: Automatically subscribe to user channels: user_{userId} and user_{primaryUserId}
      if (currentUserId) {
        const joinUserGroup = (uid) => {
          if (!uid) return
          invoke("JoinGroup", `user_${uid}`).catch(() => {})
          invoke("JoinUserChannel", Number(uid)).catch(() => {})
          invoke("JoinUser", Number(uid)).catch(() => {})
        }

        joinUserGroup(currentUserId)
        if (sourceAccountId && String(sourceAccountId) !== String(currentUserId)) {
          joinUserGroup(sourceAccountId)
        }
      }
    }
  }, [isConnected, invoke, conversations, currentUserId, sourceAccountId])
}

export default useGlobalSignalR

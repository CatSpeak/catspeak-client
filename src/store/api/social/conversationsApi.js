import { socialApi } from "./socialApi"
import { maskBody } from "@/shared/utils/moderation"

// Conversations API slice
export const conversationsApi = socialApi.injectEndpoints({
  endpoints: (builder) => ({
    // Get all conversations for current user
    getConversations: builder.query({
      query: () => "/chat/conversations",
      providesTags: ["Conversations"],
    }),

    // Create a private conversation
    createPrivateConversation: builder.mutation({
      query: (targetAccountId) => ({
        url: "/chat/conversations/private",
        method: "POST",
        params: { targetAccountId },
      }),
      invalidatesTags: ["Conversations"],
    }),

    // Create a group conversation
    createGroupConversation: builder.mutation({
      query: (groupData) => ({
        url: "/chat/conversations/group",
        method: "POST",
        body: groupData,
      }),
      invalidatesTags: ["Conversations"],
    }),

    // Get messages from a conversation (supports cursor beforeId, aroundId, afterId & limit, as well as legacy pagination)
    getConversationMessages: builder.query({
      query: (arg) => {
        const conversationId =
          typeof arg === "object" && arg !== null ? arg.conversationId : arg
        const beforeId =
          typeof arg === "object" && arg !== null ? arg.beforeId : undefined
        const aroundId =
          typeof arg === "object" && arg !== null ? arg.aroundId : undefined
        const afterId =
          typeof arg === "object" && arg !== null ? arg.afterId : undefined
        const limit =
          typeof arg === "object" && arg !== null ? arg.limit : undefined
        const page =
          typeof arg === "object" && arg !== null ? arg.page : undefined
        const pageSize =
          typeof arg === "object" && arg !== null ? arg.pageSize : undefined

        const params = {}
        if (beforeId !== undefined) params.beforeId = beforeId
        if (aroundId !== undefined) params.aroundId = aroundId
        if (afterId !== undefined) params.afterId = afterId
        if (limit !== undefined) params.limit = limit
        if (page !== undefined) params.page = page
        if (pageSize !== undefined) params.pageSize = pageSize

        return {
          url: `/chat/conversations/${conversationId}/messages`,
          params,
        }
      },
      transformResponse: (response, meta) => {
        const parseHeaderBool = (headerName) => {
          const val = meta?.response?.headers?.get?.(headerName)
          if (val === "true" || val === "True" || val === "1") return true
          if (val === "false" || val === "False" || val === "0") return false
          return undefined
        }

        const items = Array.isArray(response) ? response : []
        const hasMoreBefore = parseHeaderBool("X-Has-More-Before")
        const hasMoreAfter = parseHeaderBool("X-Has-More-After")
        const targetFound = parseHeaderBool("X-Target-Found")

        return {
          items,
          hasMoreBefore: hasMoreBefore !== undefined ? hasMoreBefore : items.length >= 30,
          hasMoreAfter: hasMoreAfter !== undefined ? hasMoreAfter : false,
          targetFound: targetFound !== undefined ? targetFound : true,
        }
      },
      providesTags: (result, error, arg) => {
        const conversationId =
          typeof arg === "object" && arg !== null ? arg.conversationId : arg
        return [
          { type: "Messages", id: Number(conversationId) },
          { type: "Messages", id: String(conversationId) },
        ]
      },
    }),

    // Send a message in a conversation
    sendMessage: builder.mutation({
      // [Moderation] Che ★ trước khi gửi. Social API là microservice riêng, không
      // có chỗ nào phía server để chen kiểm duyệt vào — xem shared/utils/moderation.js
      queryFn: async (
        { conversationId, messageData },
        api,
        extraOptions,
        baseQuery,
      ) =>
        baseQuery({
          url: `/chat/conversations/${conversationId}/messages`,
          method: "POST",
          body: await maskBody(api, messageData),
        }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
        "Conversations",
      ],
    }),

    // Send a media message in a conversation (multipart/form-data)
    sendMediaMessage: builder.mutation({
      // [Moderation] Chú thích kèm ảnh/tệp cũng là text người dùng gõ.
      queryFn: async (
        { conversationId, formData },
        api,
        extraOptions,
        baseQuery,
      ) =>
        baseQuery({
          url: `/chat/conversations/${conversationId}/messages/media`,
          method: "POST",
          body: await maskBody(api, formData),
        }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
        "Conversations",
      ],
    }),

    // Soft delete a message for current user only
    deleteMessageForMe: builder.mutation({
      query: ({ conversationId, messageId }) => ({
        url: `/chat/conversations/${conversationId}/messages/${messageId}/delete-for-me`,
        method: "PUT",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
        "Conversations",
      ],
    }),

    // Recall / hard delete message for everyone (Strictly restricted to message owner)
    recallMessage: builder.mutation({
      query: ({ conversationId, messageId }) => ({
        url: `/chat/conversations/${conversationId}/messages/${messageId}/recall`,
        method: "PUT",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
        "Conversations",
      ],
    }),

    // Mark a conversation as read
    markConversationAsRead: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/read`,
        method: "PUT",
      }),
      invalidatesTags: (result, error, conversationId) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
        "Conversations",
      ],
    }),

    // Add new participants to a group conversation
    addParticipants: builder.mutation({
      query: ({ conversationId, accountIds }) => ({
        url: `/chat/conversations/${conversationId}/participants`,
        method: "POST",
        body: accountIds,
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        "Conversations",
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
      ],
    }),

    // Remove a participant from a group conversation or leave the group
    removeParticipant: builder.mutation({
      query: ({ conversationId, accountId }) => ({
        url: `/chat/conversations/${conversationId}/participants/${accountId}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        "Conversations",
        { type: "Members", id: Number(conversationId) },
        { type: "Members", id: String(conversationId) },
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
      ],
    }),

    // Get list of available support staff members
    getSupportStaff: builder.query({
      query: () => "/chat/conversations/staff",
      providesTags: ["Conversations"],
    }),

    // Edit message content
    editMessage: builder.mutation({
      queryFn: async (
        { conversationId, messageId, messageContent },
        api,
        extraOptions,
        baseQuery,
      ) =>
        baseQuery({
          url: `/chat/conversations/${conversationId}/messages/${messageId}`,
          method: "PUT",
          body: await maskBody(api, { messageContent }),
        }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
      ],
    }),

    // Toggle reaction on a message
    toggleReaction: builder.mutation({
      query: ({ conversationId, messageId, emoji }) => ({
        url: `/chat/conversations/${conversationId}/messages/${messageId}/reactions`,
        method: "POST",
        body: { emoji },
      }),
    }),

    // Get reactions detail for a message
    getMessageReactions: builder.query({
      query: ({ conversationId, messageId }) =>
        `/chat/conversations/${conversationId}/messages/${messageId}/reactions`,
    }),

    // Get pinned messages of a conversation
    getPinnedMessages: builder.query({
      query: (conversationId) => `/chat/conversations/${conversationId}/pins`,
      providesTags: (result, error, conversationId) => [
        { type: "PinnedMessages", id: Number(conversationId) },
        { type: "PinnedMessages", id: String(conversationId) },
      ],
    }),

    // Pin a message
    pinMessage: builder.mutation({
      query: ({ conversationId, messageId }) => ({
        url: `/chat/conversations/${conversationId}/messages/${messageId}/pin`,
        method: "POST",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "PinnedMessages", id: Number(conversationId) },
        { type: "PinnedMessages", id: String(conversationId) },
      ],
    }),

    // Unpin a message
    unpinMessage: builder.mutation({
      query: ({ conversationId, messageId }) => ({
        url: `/chat/conversations/${conversationId}/messages/${messageId}/pin`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "PinnedMessages", id: Number(conversationId) },
        { type: "PinnedMessages", id: String(conversationId) },
      ],
    }),

    // Forward a message to multiple target conversations
    forwardMessages: builder.mutation({
      query: ({ sourceMessageId, targetConversationIds, comment }) => ({
        url: "/chat/conversations/messages/forward",
        method: "POST",
        body: {
          sourceMessageId,
          targetConversationIds,
          ...(comment ? { comment } : {}),
        },
      }),
      invalidatesTags: (result, error, { targetConversationIds = [] }) => [
        "Conversations",
        ...targetConversationIds.flatMap((id) => [
          { type: "Messages", id: Number(id) },
          { type: "Messages", id: String(id) },
        ]),
      ],
    }),

    // Route-specific forward for a message
    forwardMessageById: builder.mutation({
      query: ({ conversationId, messageId, targetConversationIds }) => ({
        url: `/chat/conversations/${conversationId}/messages/${messageId}/forward`,
        method: "POST",
        body: { targetConversationIds },
      }),
      invalidatesTags: (result, error, { targetConversationIds = [] }) => [
        "Conversations",
        ...targetConversationIds.flatMap((id) => [
          { type: "Messages", id: Number(id) },
          { type: "Messages", id: String(id) },
        ]),
      ],
    }),

    // Get shared media / files / links / audio gallery for a conversation
    getConversationMedia: builder.query({
      query: ({
        conversationId,
        type = "all",
        beforeId,
        limit = 30,
        senderId,
        fromDate,
        toDate,
      }) => {
        const params = { type, limit }
        if (beforeId !== undefined && beforeId !== null) params.beforeId = beforeId
        if (senderId !== undefined && senderId !== null && senderId !== "") {
          params.senderId = senderId
        }
        if (fromDate) params.fromDate = fromDate
        if (toDate) params.toDate = toDate
        return {
          url: `/chat/conversations/${conversationId}/media`,
          params,
        }
      },
      providesTags: (result, error, { conversationId }) => [
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
      ],
    }),

    // Search messages in a conversation
    searchConversationMessages: builder.query({
      query: ({ conversationId, query, beforeId, limit = 20 }) => {
        const params = { query, limit }
        if (beforeId !== undefined && beforeId !== null) params.beforeId = beforeId
        return {
          url: `/chat/conversations/${conversationId}/messages/search`,
          params,
        }
      },
    }),

    // ── Phase 3: @Mentions & Group Governance Endpoints ──

    // Get members of conversation (Single source of truth with roles: isOwner, isAdmin, isOnline)
    getConversationMembers: builder.query({
      query: (arg) => {
        const conversationId =
          typeof arg === "object" && arg !== null ? arg.conversationId : arg
        const query =
          typeof arg === "object" && arg !== null ? arg.query : undefined
        return {
          url: `/chat/conversations/${conversationId}/members`,
          params: query ? { query } : undefined,
        }
      },
      providesTags: (result, error, arg) => {
        const conversationId =
          typeof arg === "object" && arg !== null ? arg.conversationId : arg
        return [
          { type: "Members", id: Number(conversationId) },
          { type: "Members", id: String(conversationId) },
          "Members",
        ]
      },
    }),

    // Update group info (Name & Avatar, Owner/Admin)
    updateGroupInfo: builder.mutation({
      query: ({ conversationId, groupName, groupAvatar }) => ({
        url: `/chat/conversations/${conversationId}/group-info`,
        method: "PUT",
        body: { groupName, groupAvatar },
      }),
      invalidatesTags: ["Conversations"],
    }),

    // Promote participant to Admin (Owner only)
    promoteParticipant: builder.mutation({
      query: ({ conversationId, accountId }) => ({
        url: `/chat/conversations/${conversationId}/participants/${accountId}/promote`,
        method: "PUT",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        "Conversations",
        { type: "Members", id: Number(conversationId) },
        { type: "Members", id: String(conversationId) },
      ],
    }),

    // Demote Admin to Member (Owner only)
    demoteParticipant: builder.mutation({
      query: ({ conversationId, accountId }) => ({
        url: `/chat/conversations/${conversationId}/participants/${accountId}/demote`,
        method: "PUT",
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        "Conversations",
        { type: "Members", id: Number(conversationId) },
        { type: "Members", id: String(conversationId) },
      ],
    }),

    // Transfer group ownership to another member (Owner only)
    transferOwnership: builder.mutation({
      query: ({ conversationId, newOwnerAccountId }) => ({
        url: `/chat/conversations/${conversationId}/transfer-ownership`,
        method: "PUT",
        body: { newOwnerAccountId },
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        "Conversations",
        { type: "Members", id: Number(conversationId) },
        { type: "Members", id: String(conversationId) },
      ],
    }),

    // Leave group (Owner must transfer ownership first)
    leaveGroup: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/leave`,
        method: "POST",
      }),
      invalidatesTags: (result, error, conversationId) => [
        "Conversations",
        { type: "Members", id: Number(conversationId) },
        { type: "Members", id: String(conversationId) },
      ],
    }),

    // ── Phase 3: In-Chat LiveKit Calls ───────────────────

    // Initiate voice or video call
    initiateCall: builder.mutation({
      query: ({ conversationId, callType = "video" }) => ({
        url: `/chat/conversations/${conversationId}/calls/initiate`,
        method: "POST",
        body: { callType },
      }),
    }),

    // Join active call
    joinCall: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/calls/join`,
        method: "POST",
      }),
    }),

    // End or leave active call
    endCall: builder.mutation({
      query: ({ conversationId, forceEnd = false }) => ({
        url: `/chat/conversations/${conversationId}/calls/end`,
        method: "POST",
        params: { forceEnd },
      }),
    }),

    // Get active call status for conversation
    getActiveCall: builder.query({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/calls/active`,
      }),
    }),

    // ── Phase 4: Chat Enhancement ────────────────────────

    // GET /api/chat/conversations/calls/active-incoming — Recover incoming call state on reload/F5
    getActiveIncomingCall: builder.query({
      query: () => ({
        url: "/chat/conversations/calls/active-incoming",
      }),
    }),

    // POST /api/chat/conversations/{conversationId}/calls/reject — Reject incoming call
    rejectCall: builder.mutation({
      query: ({ conversationId, callId, reason = "rejected" }) => ({
        url: `/chat/conversations/${conversationId}/calls/reject`,
        method: "POST",
        body: { callId, reason },
      }),
    }),

    // GET /api/chat/conversations/{conversationId}/invite-link — Get or create group invite link
    getGroupInviteLink: builder.query({
      query: (conversationId) => `/chat/conversations/${conversationId}/invite-link`,
      providesTags: (result, error, conversationId) => [
        { type: "GroupInviteLink", id: Number(conversationId) },
        { type: "GroupInviteLink", id: String(conversationId) },
      ],
    }),

    // POST /api/chat/conversations/{conversationId}/invite-link/reset — Revoke old link & generate new one (Admin/Owner)
    resetGroupInviteLink: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/invite-link/reset`,
        method: "POST",
      }),
      invalidatesTags: (result, error, conversationId) => [
        { type: "GroupInviteLink", id: Number(conversationId) },
        { type: "GroupInviteLink", id: String(conversationId) },
      ],
    }),

    // PATCH /api/chat/conversations/{conversationId}/invite-link/status — Toggle link invite status (Admin/Owner)
    updateGroupInviteLinkStatus: builder.mutation({
      query: ({ conversationId, isEnabled }) => ({
        url: `/chat/conversations/${conversationId}/invite-link/status`,
        method: "PATCH",
        body: { isEnabled },
      }),
      invalidatesTags: (result, error, { conversationId }) => [
        { type: "GroupInviteLink", id: Number(conversationId) },
        { type: "GroupInviteLink", id: String(conversationId) },
      ],
    }),

    // GET /api/chat/conversations/invite/{code}/preview — Public preview of group chat before joining
    previewGroupInvite: builder.query({
      query: (code) => `/chat/conversations/invite/${code}/preview`,
      keepUnusedDataFor: 0,
    }),

    // POST /api/chat/conversations/invite/{code}/join — Join group via invite code
    joinGroupViaInvite: builder.mutation({
      query: (code) => ({
        url: `/chat/conversations/invite/${code}/join`,
        method: "POST",
      }),
      invalidatesTags: ["Conversations"],
    }),

    // PUT /api/chat/conversations/{conversationId}/mute — Mute (optionally timed) or unmute notifications
    setConversationMute: builder.mutation({
      query: ({ conversationId, isMuted, durationMinutes = null }) => ({
        url: `/chat/conversations/${conversationId}/mute`,
        method: "PUT",
        body: {
          isMuted,
          ...(isMuted && durationMinutes ? { durationMinutes } : {}),
        },
      }),
      async onQueryStarted(
        { conversationId, isMuted, durationMinutes = null },
        { dispatch, queryFulfilled },
      ) {
        const optimisticUntil =
          isMuted && durationMinutes
            ? new Date(Date.now() + durationMinutes * 60_000).toISOString()
            : null
        const patchResult = dispatch(
          conversationsApi.util.updateQueryData("getConversations", undefined, (draft) => {
            const list = Array.isArray(draft) ? draft : draft?.data || []
            const target = list.find(
              (c) => String(c.conversationId ?? c.id) === String(conversationId),
            )
            if (target) {
              target.isMuted = isMuted
              target.mutedUntilUtc = optimisticUntil
            }
          }),
        )
        try {
          const { data } = await queryFulfilled
          if (data && "mutedUntilUtc" in data) {
            dispatch(
              conversationsApi.util.updateQueryData("getConversations", undefined, (draft) => {
                const list = Array.isArray(draft) ? draft : draft?.data || []
                const target = list.find(
                  (c) => String(c.conversationId ?? c.id) === String(conversationId),
                )
                if (target) {
                  target.isMuted = Boolean(data.isMuted)
                  target.mutedUntilUtc = data.mutedUntilUtc || null
                }
              }),
            )
          }
        } catch {
          patchResult.undo()
        }
      },
      invalidatesTags: ["Conversations"],
    }),

    // PUT /api/chat/conversations/{conversationId}/clear — Clear / delete chat history for current user
    clearConversation: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/clear`,
        method: "PUT",
      }),
      invalidatesTags: (result, error, conversationId) => [
        "Conversations",
        { type: "Messages", id: Number(conversationId) },
        { type: "Messages", id: String(conversationId) },
      ],
    }),

    // POST /api/chat/conversations/{conversationId}/report — Report conversation
    reportConversation: builder.mutation({
      query: ({ conversationId, ...body }) => ({
        url: `/chat/conversations/${conversationId}/report`,
        method: "POST",
        body,
      }),
    }),

    // POST /api/chat/conversations/{conversationId}/block — Block 1-on-1 peer
    blockConversationPeer: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/block`,
        method: "POST",
      }),
      async onQueryStarted(conversationId, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          conversationsApi.util.updateQueryData(
            "getConversations",
            undefined,
            (draft) => {
              const target = draft.find(
                (c) =>
                  Number(c.conversationId ?? c.id) === Number(conversationId),
              )
              if (target) {
                target.isBlockedByMe = true
              }
            },
          ),
        )
        try {
          await queryFulfilled
        } catch {
          patchResult.undo()
        }
      },
      invalidatesTags: ["Conversations", "Friendship", "Friend"],
    }),

    // DELETE /api/chat/conversations/{conversationId}/block — Unblock 1-on-1 peer
    unblockConversationPeer: builder.mutation({
      query: (conversationId) => ({
        url: `/chat/conversations/${conversationId}/block`,
        method: "DELETE",
      }),
      async onQueryStarted(conversationId, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          conversationsApi.util.updateQueryData(
            "getConversations",
            undefined,
            (draft) => {
              const target = draft.find(
                (c) =>
                  Number(c.conversationId ?? c.id) === Number(conversationId),
              )
              if (target) {
                target.isBlockedByMe = false
              }
            },
          ),
        )
        try {
          await queryFulfilled
        } catch {
          patchResult.undo()
        }
      },
      invalidatesTags: ["Conversations", "Friendship", "Friend"],
    }),

    // Create a poll in a group conversation
    createPoll: builder.mutation({
      query: ({ conversationId, question, options, allowMultiple = false }) => ({
        url: `/chat/conversations/${conversationId}/polls`,
        method: "POST",
        body: { question, options, allowMultiple },
      }),
      invalidatesTags: ["Conversations"],
    }),

    // Edit a group poll
    updatePoll: builder.mutation({
      query: ({ conversationId, messageId, question, options, allowMultiple }) => ({
        url: `/chat/conversations/${conversationId}/polls/${messageId}`,
        method: "PUT",
        body: { question, options, allowMultiple },
      }),
      invalidatesTags: (result, error, { messageId }) => [
        { type: "PollVoters", id: Number(messageId) },
        { type: "PollVoters", id: String(messageId) },
      ],
    }),

    // Vote / toggle votes on a group poll
    votePoll: builder.mutation({
      query: ({ conversationId, messageId, optionIds }) => ({
        url: `/chat/conversations/${conversationId}/polls/${messageId}/vote`,
        method: "POST",
        body: { optionIds },
      }),
      invalidatesTags: (result, error, { messageId }) => [
        { type: "PollVoters", id: Number(messageId) },
        { type: "PollVoters", id: String(messageId) },
      ],
    }),

    // Get paginated voters for a group poll
    getPollVoters: builder.query({
      query: ({ conversationId, messageId, optionId, offset = 0, limit = 30 }) => ({
        url: `/chat/conversations/${conversationId}/polls/${messageId}/voters`,
        params: {
          ...(optionId && optionId !== "all" ? { optionId } : {}),
          offset,
          limit,
        },
      }),
      providesTags: (result, error, { messageId }) => [
        { type: "PollVoters", id: Number(messageId) },
        { type: "PollVoters", id: String(messageId) },
      ],
    }),

    // Close a group poll
    closePoll: builder.mutation({
      query: ({ conversationId, messageId }) => ({
        url: `/chat/conversations/${conversationId}/polls/${messageId}/close`,
        method: "POST",
      }),
    }),

    // Create a reminder in a 1-1 or group conversation
    createReminder: builder.mutation({
      query: ({ conversationId, title, note, remindAtUtc }) => ({
        url: `/chat/conversations/${conversationId}/reminders`,
        method: "POST",
        body: { title, note, remindAtUtc },
      }),
      invalidatesTags: ["Conversations"],
    }),

    // Edit a scheduled reminder
    updateReminder: builder.mutation({
      query: ({ conversationId, messageId, title, note, remindAtUtc }) => ({
        url: `/chat/conversations/${conversationId}/reminders/${messageId}`,
        method: "PUT",
        body: { title, note, remindAtUtc },
      }),
    }),

    // Cancel a reminder
    cancelReminder: builder.mutation({
      query: ({ conversationId, messageId }) => ({
        url: `/chat/conversations/${conversationId}/reminders/${messageId}`,
        method: "DELETE",
      }),
    }),
  }),
})

// Export hooks for usage in components
export const {
  useGetConversationsQuery,
  useCreatePrivateConversationMutation,
  useCreateGroupConversationMutation,
  useGetConversationMessagesQuery,
  useLazyGetConversationMessagesQuery,
  useSendMessageMutation,
  useSendMediaMessageMutation,
  useDeleteMessageForMeMutation,
  useRecallMessageMutation,
  useMarkConversationAsReadMutation,
  useAddParticipantsMutation,
  useRemoveParticipantMutation,
  useGetSupportStaffQuery,
  useEditMessageMutation,
  useToggleReactionMutation,
  useGetMessageReactionsQuery,
  useGetPinnedMessagesQuery,
  usePinMessageMutation,
  useUnpinMessageMutation,
  useForwardMessagesMutation,
  useForwardMessageByIdMutation,
  useGetConversationMediaQuery,
  useLazyGetConversationMediaQuery,
  useSearchConversationMessagesQuery,
  useLazySearchConversationMessagesQuery,
  useUpdateGroupInfoMutation,
  usePromoteParticipantMutation,
  useDemoteParticipantMutation,
  useTransferOwnershipMutation,
  useLeaveGroupMutation,
  useInitiateCallMutation,
  useJoinCallMutation,
  useEndCallMutation,
  useGetActiveCallQuery,
  useLazyGetActiveCallQuery,
  useGetConversationMembersQuery,
  useLazyGetConversationMembersQuery,
  useGetActiveIncomingCallQuery,
  useLazyGetActiveIncomingCallQuery,
  useRejectCallMutation,
  useGetGroupInviteLinkQuery,
  useLazyGetGroupInviteLinkQuery,
  useResetGroupInviteLinkMutation,
  useUpdateGroupInviteLinkStatusMutation,
  usePreviewGroupInviteQuery,
  useLazyPreviewGroupInviteQuery,
  useJoinGroupViaInviteMutation,
  useSetConversationMuteMutation,
  useClearConversationMutation,
  useReportConversationMutation,
  useBlockConversationPeerMutation,
  useUnblockConversationPeerMutation,
  useCreatePollMutation,
  useUpdatePollMutation,
  useVotePollMutation,
  useGetPollVotersQuery,
  useLazyGetPollVotersQuery,
  useClosePollMutation,
  useCreateReminderMutation,
  useUpdateReminderMutation,
  useCancelReminderMutation,
} = conversationsApi

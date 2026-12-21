import { baseApi } from "./baseApi"

// Backend contract: `RoomChatIn.conversations` accepts at most the last 20 turns.
export const MAX_ROOM_CHAT_CONVERSATIONS = 20

const cleanOptionalText = (value) => {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed : undefined
}

/**
 * Builds the room-chat request body shared by the public and private AI
 * endpoints. Room metadata fields are optional *fallbacks* only: the AI service
 * fetches the authoritative room context from the core API and never lets these
 * client values override server data.
 *
 * The conversation history is sanitized and clamped to the API maximum so a
 * long thread can never trip validation.
 */
export const buildRoomChatPayload = ({
  roomName,
  message,
  conversations = [],
  language,
  tier,
  roomTitle,
  topic,
  description,
  requiredLevel,
} = {}) => {
  const safeConversations = Array.isArray(conversations)
    ? conversations
        .filter(
          (turn) =>
            turn &&
            (turn.role === "user" || turn.role === "assistant") &&
            typeof turn.content === "string" &&
            turn.content.trim().length > 0,
        )
        .slice(-MAX_ROOM_CHAT_CONVERSATIONS)
    : []

  const payload = {
    roomName: cleanOptionalText(roomName) || "General",
    message: typeof message === "string" ? message : "",
    conversations: safeConversations,
    language: cleanOptionalText(language) || "en",
    tier: cleanOptionalText(tier) || "Free",
  }

  const safeTitle = cleanOptionalText(roomTitle)
  const safeTopic = cleanOptionalText(topic)
  const safeDescription = cleanOptionalText(description)
  const safeRequiredLevel = cleanOptionalText(requiredLevel)

  if (safeTitle) payload.roomTitle = safeTitle
  if (safeTopic) payload.topic = safeTopic
  if (safeDescription) payload.description = safeDescription
  if (safeRequiredLevel) payload.requiredLevel = safeRequiredLevel

  return payload
}

export const buildRoomSummaryPayload = ({
  roomName,
  mode = "catch_up",
  question,
  outputLanguage = "vi",
  roomLanguage,
  isPublic = false,
  roomTitle,
  topic,
  description,
  requiredLevel,
} = {}) => {
  const payload = {
    roomName: cleanOptionalText(roomName) || "General",
    mode: cleanOptionalText(mode) || "catch_up",
    outputLanguage: cleanOptionalText(outputLanguage) || "vi",
    isPublic: Boolean(isPublic),
  }

  const safeQuestion = cleanOptionalText(question)
  const safeRoomLang = cleanOptionalText(roomLanguage)
  const safeTitle = cleanOptionalText(roomTitle)
  const safeTopic = cleanOptionalText(topic)
  const safeDescription = cleanOptionalText(description)
  const safeRequiredLevel = cleanOptionalText(requiredLevel)

  if (safeQuestion) payload.question = safeQuestion
  if (safeRoomLang) payload.roomLanguage = safeRoomLang
  if (safeTitle) payload.roomTitle = safeTitle
  if (safeTopic) payload.topic = safeTopic
  if (safeDescription) payload.description = safeDescription
  if (safeRequiredLevel) payload.requiredLevel = safeRequiredLevel

  return payload
}

export const aiApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Send a message to public AI
    chatPublicAi: builder.mutation({
      query: (data) => ({
        url: "/room-chat/public",
        method: "POST",
        body: data,
      }),
    }),

    // Send a message to private AI
    chatPrivateAi: builder.mutation({
      query: (data) => ({
        url: "/room-chat/private",
        method: "POST",
        body: data,
      }),
    }),

    // Get room chat quota state
    getRoomChatQuota: builder.query({
      query: (tier) => ({
        url: `/room-chat/quota${tier ? `?tier=${encodeURIComponent(tier)}` : ""}`,
        method: "GET",
      }),
    }),

    // Generate on-demand in-meeting AI summary (Private by default)
    generateRoomSummary: builder.mutation({
      query: (data) => ({
        url: "/room-summary/generate",
        method: "POST",
        body: data,
      }),
    }),

    // Share an already-generated AI summary to the whole room (public-ai)
    shareRoomSummary: builder.mutation({
      query: (data) => ({
        url: "/room-summary/share",
        method: "POST",
        body: data,
      }),
    }),
  }),
})

export const {
  useChatPublicAiMutation,
  useChatPrivateAiMutation,
  useGetRoomChatQuotaQuery,
  useGenerateRoomSummaryMutation,
  useShareRoomSummaryMutation,
} = aiApi

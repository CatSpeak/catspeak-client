import { baseApi } from "./baseApi"

const normalizeAgentInfo = (raw = {}) => ({
  agentId: raw.agentId ?? raw.agent_id ?? "",
  agentIdentity: raw.agentIdentity ?? raw.agent_identity ?? "",
  agentName: raw.agentName ?? raw.agent_name ?? "AI Agent",
  ownerAccountId: raw.ownerAccountId ?? raw.owner_account_id ?? null,
  ownerName: raw.ownerName ?? raw.owner_name ?? "",
  createdAt: raw.createdAt ?? raw.created_at ?? null,
  tokenExpiresAt: raw.tokenExpiresAt ?? raw.token_expires_at ?? null,
})

const normalizeAgentCredentials = (res) => {
  const raw = res?.data ?? res ?? {}
  return {
    ...normalizeAgentInfo(raw),
    serverUrl: raw.serverUrl ?? raw.server_url ?? "",
    roomName: raw.roomName ?? raw.room_name ?? "",
    botToken: raw.botToken ?? raw.bot_token ?? "",
    requestTopic: raw.requestTopic ?? raw.request_topic ?? "external-agent-request",
    responseTopic: raw.responseTopic ?? raw.response_topic ?? "external-agent-response",
  }
}

export const externalAgentsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    registerExternalAgent: builder.mutation({
      query: ({ sessionId, agentName }) => ({
        url: "/livekit/external-agents/register",
        method: "POST",
        body: { sessionId, agentName },
      }),
      transformResponse: normalizeAgentCredentials,
    }),

    refreshExternalAgentToken: builder.mutation({
      query: ({ sessionId, agentId }) => ({
        url: `/livekit/external-agents/${encodeURIComponent(agentId)}/refresh-token`,
        method: "POST",
        body: { sessionId },
      }),
      transformResponse: normalizeAgentCredentials,
    }),

    removeExternalAgent: builder.mutation({
      query: ({ sessionId, agentId }) => ({
        url: `/livekit/external-agents/${sessionId}/${encodeURIComponent(agentId)}`,
        method: "DELETE",
      }),
    }),

    getSessionExternalAgents: builder.query({
      query: (sessionId) => `/livekit/external-agents/session/${sessionId}`,
      transformResponse: (res) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []
        return list.map(normalizeAgentInfo)
      },
    }),
  }),
})

export const {
  useRegisterExternalAgentMutation,
  useRefreshExternalAgentTokenMutation,
  useRemoveExternalAgentMutation,
  useGetSessionExternalAgentsQuery,
} = externalAgentsApi

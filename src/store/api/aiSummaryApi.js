import { baseApi } from "./baseApi"

const normalizeStatusResponse = (res) => {
  const payload = res?.data ?? res ?? {}
  return {
    enabled: Boolean(payload.enabled ?? payload.Enabled),
    startedAt: payload.startedAt ?? payload.started_at ?? null,
    startedBy: payload.startedBy ?? payload.started_by ?? null,
    language: payload.language ?? "multi",
    dispatchId: payload.dispatchId ?? payload.dispatch_id ?? null,
  }
}

export const aiSummaryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    startAiSummary: builder.mutation({
      query: ({ sessionId, language = "multi" }) => ({
        url: "/livekit/ai-summary/start",
        method: "POST",
        body: { sessionId, language },
      }),
      transformResponse: normalizeStatusResponse,
    }),

    stopAiSummary: builder.mutation({
      query: ({ sessionId, deleteAssets = false }) => ({
        url: "/livekit/ai-summary/stop",
        method: "POST",
        body: { sessionId, deleteAssets: Boolean(deleteAssets) },
      }),
      transformResponse: normalizeStatusResponse,
    }),

    getAiSummaryStatus: builder.query({
      query: (sessionId) => `/livekit/ai-summary/status/${sessionId}`,
      transformResponse: normalizeStatusResponse,
    }),
  }),
})

export const {
  useStartAiSummaryMutation,
  useStopAiSummaryMutation,
  useGetAiSummaryStatusQuery,
} = aiSummaryApi

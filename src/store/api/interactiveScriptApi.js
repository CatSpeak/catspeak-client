import { baseApi } from "./baseApi"

// Bản build production luôn trả kết quả thật, không dùng mock.
const MOCK_FALLBACK_ENABLED = import.meta.env.DEV

/** Gọi mock khi : 404 hoặc 5xx (lỗi server) hoặc dữ liệu trống. */
const isApiUnreachable = (error) =>
  error?.status === "FETCH_ERROR" ||
  error?.status === "TIMEOUT_ERROR" ||
  error?.status === 404 ||
  (typeof error?.status === "number" && error.status >= 500)

// DB chưa có data test
const listOf = (data) => data?.items || data?.data || (Array.isArray(data) ? data : [])
const EMPTY = {
  script: (data) => !data?.content,
  translation: (data) => !data?.translatedText,
  lookup: (data) => !data?.meaning,
  list: (data) => listOf(data).length === 0,
}

const withMockFallback = (buildRequest, mockName, isEmpty) => ({
  queryFn: async (arg, _api, _extraOptions, baseQuery) => {
    const result = await baseQuery(buildRequest(arg))
    if (!MOCK_FALLBACK_ENABLED) return result

    const reason = isApiUnreachable(result.error)
      ? `API lỗi (${result.error.status})`
      : !result.error && isEmpty?.(result.data)
        ? "API trả về dữ liệu trống"
        : null
    if (!reason) return result

    const mockApi = await import("@/features/interactive-script/mock/mockApi")
    console.warn(`[interactive-script] ${reason}, dùng mock: ${mockName}`)
    return { data: mockApi[mockName](arg) }
  },
})

export const interactiveScriptApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRandomScript: builder.query({
      ...withMockFallback(({ languageCommunity, currentScriptId }) => {
        const params = { languageCommunity }
        if (currentScriptId) params.currentScriptId = currentScriptId
        return {
          url: "/interactive-script/random",
          method: "GET",
          params,
        }
      }, "getRandomScript", EMPTY.script),
      // Keep script cached but allow refetch
      providesTags: ["InteractiveScript"],
    }),

    getScriptTranslation: builder.query({
      ...withMockFallback(
        ({ id, targetLanguage }) => ({
          url: `/interactive-script/${id}/translation`,
          method: "GET",
          params: { targetLanguage },
        }),
        "getScriptTranslation",
        EMPTY.translation,
      ),
    }),

    lookupWord: builder.query({
      ...withMockFallback(
        ({ word, sourceLanguage, targetLanguage, scriptId }) => ({
          url: "/interactive-dictionary/lookup",
          method: "GET",
          params: { word, sourceLanguage, targetLanguage, scriptId },
        }),
        "lookupWord",
        EMPTY.lookup,
      ),
    }),

    saveVocabulary: builder.mutation({
      ...withMockFallback(
        (body) => ({
          url: "/interactive-vocabulary",
          method: "POST",
          body,
        }),
        "saveVocabulary",
      ),
      invalidatesTags: ["Vocabulary"],
    }),

    getVocabularies: builder.query({
      ...withMockFallback(
        (params) => ({
          url: "/interactive-vocabulary",
          method: "GET",
          params,
        }),
        "getVocabularies",
        EMPTY.list,
      ),
      providesTags: ["Vocabulary"],
    }),

    deleteVocabulary: builder.mutation({
      ...withMockFallback(
        (id) => ({
          url: `/interactive-vocabulary/${id}`,
          method: "DELETE",
        }),
        "deleteVocabulary",
      ),
      invalidatesTags: ["Vocabulary"],
    }),

    contributeDefinition: builder.mutation({
      ...withMockFallback(
        (body) => ({
          url: "/interactive-dictionary/contribute",
          method: "POST",
          body,
        }),
        "acknowledge",
      ),
    }),

    reportTranslationError: builder.mutation({
      ...withMockFallback(
        ({ id, ...body }) => ({
          url: `/interactive-script/${id}/report`,
          method: "POST",
          body,
        }),
        "acknowledge",
      ),
    }),
  }),
})

export const {
  useGetRandomScriptQuery,
  useLazyGetRandomScriptQuery,
  useGetScriptTranslationQuery,
  useLazyGetScriptTranslationQuery,
  useLookupWordQuery,
  useLazyLookupWordQuery,
  useSaveVocabularyMutation,
  useGetVocabulariesQuery,
  useDeleteVocabularyMutation,
  useContributeDefinitionMutation,
  useReportTranslationErrorMutation,
} = interactiveScriptApi

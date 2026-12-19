import { baseApi } from "./baseApi"

// Sổ từ vựng: ở môi trường dev, khi API lỗi (mạng, 404, 5xx) hoặc sổ trả về rỗng
// thì dùng dữ liệu giả để vẫn xem và thử được giao diện. Bản build luôn dùng API thật.
const MOCK_FALLBACK_ENABLED = import.meta.env.DEV

const isApiUnreachable = (error) =>
  error?.status === "FETCH_ERROR" ||
  error?.status === "TIMEOUT_ERROR" ||
  error?.status === 404 ||
  (typeof error?.status === "number" && error.status >= 500)

const listOf = (data) =>
  data?.items || data?.data || (Array.isArray(data) ? data : [])

const isEmptyList = (data) => listOf(data).length === 0

// Server trả theo trang và giới hạn tối đa 100 từ/trang; lấy hết các trang để
// Sổ lọc theo cộng đồng, tìm kiếm và đếm trên toàn bộ từ của người dùng.
const NOTEBOOK_PAGE_SIZE = 100
const NOTEBOOK_MAX_PAGES = 50

export const fetchAllVocabularies = async (baseQuery) => {
  const items = []
  for (let page = 1; page <= NOTEBOOK_MAX_PAGES; page += 1) {
    const result = await baseQuery({
      url: "/interactive-vocabulary",
      method: "GET",
      params: { PageNumber: page, PageSize: NOTEBOOK_PAGE_SIZE },
    })
    if (result.error) return result

    const pageItems = listOf(result.data)
    items.push(...pageItems)
    const totalPages = result.data?.pagination?.totalPages ?? 1
    if (page >= totalPages || pageItems.length === 0) break
  }
  return { data: { items, totalCount: items.length } }
}

const withNotebookMockFallback = (runRequest, mockName, isEmpty) => ({
  queryFn: async (arg, _api, _extraOptions, baseQuery) => {
    const result = await runRequest(arg, baseQuery)
    if (!MOCK_FALLBACK_ENABLED) return result

    const reason = isApiUnreachable(result.error)
      ? `API lỗi (${result.error.status})`
      : !result.error && isEmpty?.(result.data)
        ? "API trả về dữ liệu trống"
        : null
    if (!reason) return result

    const mockApi = await import("@/features/interactive-script/mock/mockApi")
    console.warn(`[vocabulary-notebook] ${reason}, dùng mock: ${mockName}`)
    return { data: mockApi[mockName](arg) }
  },
})

export const interactiveScriptApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRandomScript: builder.query({
      query: ({ languageCommunity, currentScriptId }) => {
        const params = { languageCommunity };
        if (currentScriptId) params.currentScriptId = currentScriptId;
        return {
          url: "/interactive-script/random",
          method: "GET",
          params,
        };
      },
      // Keep script cached but allow refetch
      providesTags: ["InteractiveScript"],
    }),

    getScriptTranslation: builder.query({
      query: ({ id, targetLanguage }) => ({
        url: `/interactive-script/${id}/translation`,
        method: "GET",
        params: { targetLanguage },
      }),
    }),

    lookupWord: builder.query({
      query: ({ word, sourceLanguage, targetLanguage, scriptId }) => ({
        url: "/interactive-dictionary/lookup",
        method: "GET",
        params: { word, sourceLanguage, targetLanguage, scriptId },
      }),
    }),

    saveVocabulary: builder.mutation({
      ...withNotebookMockFallback(
        (body, baseQuery) =>
          baseQuery({ url: "/interactive-vocabulary", method: "POST", body }),
        "saveVocabulary",
      ),
      invalidatesTags: ["Vocabulary"],
    }),

    getVocabularies: builder.query({
      ...withNotebookMockFallback(
        (_arg, baseQuery) => fetchAllVocabularies(baseQuery),
        "getVocabularies",
        isEmptyList,
      ),
      providesTags: ["Vocabulary"],
    }),

    deleteVocabulary: builder.mutation({
      ...withNotebookMockFallback(
        (id, baseQuery) =>
          baseQuery({ url: `/interactive-vocabulary/${id}`, method: "DELETE" }),
        "deleteVocabulary",
      ),
      invalidatesTags: ["Vocabulary"],
    }),

    contributeDefinition: builder.mutation({
      query: (body) => ({
        url: "/interactive-dictionary/contribute",
        method: "POST",
        body,
      }),
    }),

    reportTranslationError: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/interactive-script/${encodeURIComponent(id)}/report`,
        method: "POST",
        body,
      }),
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

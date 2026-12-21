import { baseApi } from "@/store/api/baseApi"

/**
 * API dữ liệu Galaxy gọn (FE-07 <-> BE-05). Bật bằng VITE_FF_GALAXY_API=1.
 *
 *   GET /v1/flashcards/galaxy
 *   200 {
 *     clusters: [{ id, label, color? }],
 *     words:    [{ id, word, pinyin, meaning, cluster_id, galaxy_state }]  // 0..3, hoặc trường FSRS thô (fsrs_state, stability)
 *   }
 *
 * Không có definition/audio trong payload. Server trả ETag: fetch dùng HTTP cache mặc định nên
 * trình duyệt tự gửi If-None-Match và nhận 304 — FE không cần code thêm.
 */
const VOCAB_STATE_PAGE_SIZE = 500 // tối đa BE cho phép (MaxPageSize)
const VOCAB_STATE_MAX = 10000

export const galaxyApi = baseApi.enhanceEndpoints({ addTagTypes: ["Galaxy", "VocabularyState"] }).injectEndpoints({
  endpoints: (builder) => ({
    getGalaxy: builder.query({
      query: () => "/v1/flashcards/galaxy",
      providesTags: ["Galaxy"],
      keepUnusedDataFor: 300,
    }),

    /**
     * Kho từ Word Atlas của hệ thống. Bật bằng VITE_FF_GALAXY_SYSTEM_VOCAB=1.
     *
     *   GET /v1/system-vocabulary?lang=en&level=&topic=&search=&cursor=&limit=1..1000
     *   200 { 
     *      items: [{ id, word, reading, partOfSpeech, level, topic, meaningVi, exampleSentence, ... }],
     *      totalCount, 
     *      limit, 
     *      nextCursor, 
     *      hasMore 
     *   }
     *
     * Phân trang keyset: gửi lại nextCursor tới khi hasMore = false. meaningVi tạm rỗng (BE-M9),
     */
    getSystemVocabulary: builder.query({
      query: ({ lang = "en", level, topic, search, cursor, limit = 1000 } = {}) => ({
        url: "/v1/system-vocabulary",
        params: Object.fromEntries(
          Object.entries({ lang, level, topic, search, cursor, limit }).filter(
            ([, v]) => v !== undefined && v !== null && v !== "",
          ),
        ),
      }),
      keepUnusedDataFor: 3600,
    }),

    /**
     * Trạng thái học FSRS của user hiện tại (PostgreSQL), tách khỏi catalog Word Atlas để catalog
     * vẫn dùng cache chung/304. Ghép vào Galaxy theo item.id === state.sourceWordKey.
     *
     *   GET /vocabulary-state/all?source=system&take=1..500&skip=
     *   200 { items: [{ sourceWordKey, state 0..3, due, stability, reps, lapses, ... }], hasMore }
     *
     * Đọc hết các trang ở đây; learning path `complete` invalidate tag này để Galaxy cập nhật.
     */
    getVocabularyStates: builder.query({
      async queryFn({ source = "system" } = {}, _api, _extra, baseQuery) {
        const items = []
        for (let skip = 0; skip < VOCAB_STATE_MAX; skip += VOCAB_STATE_PAGE_SIZE) {
          const res = await baseQuery({
            url: "/vocabulary-state/all",
            params: { source, take: VOCAB_STATE_PAGE_SIZE, skip },
          })
          if (res.error) return { error: res.error }
          const page = res.data?.items ?? []
          items.push(...page)
          if (!res.data?.hasMore || page.length === 0) break
        }
        return { data: items }
      },
      providesTags: ["VocabularyState"],
    }),
  }),
  overrideExisting: false,
})

export const { useGetGalaxyQuery, useGetVocabularyStatesQuery } = galaxyApi

import { socialApi } from "./socialApi"

export const RECOMMENDATION_SIDEBAR_LIMIT = 3
export const RECOMMENDATION_IN_FEED_PAGE_SIZE = 8
export const RECOMMENDATION_PAGE_SIZE = 20

/**
 * BA-TASK-06: Recommendations endpoints.
 *
 * Sidebar: `GET /Recommendations/sidebar` -> { teachers, groups, users } (max 3 each).
 * Paged: `GET /Recommendations` -> { type, data, page, pageSize, totalCount, hasMore }.
 *
 * `languageCommunity`: 0 = All, 1 = English, 2 = Chinese, 3 = Japanese, 4 = Vietnamese.
 * Both endpoints keep their cache for 5 minutes (BR-DX-17).
 */
export const recommendationsApi = socialApi.injectEndpoints({
  endpoints: (builder) => ({
    getSidebarRecommendations: builder.query({
      query: (languageCommunity) => ({
        url: "/Recommendations/sidebar",
        params: { languageCommunity },
      }),
      providesTags: ["Recommendation"],
      keepUnusedDataFor: 300,
    }),

    getRecommendations: builder.query({
      query: ({ type, languageCommunity, page = 1, pageSize = RECOMMENDATION_IN_FEED_PAGE_SIZE }) => ({
        url: "/Recommendations",
        params: { type, languageCommunity, page, pageSize },
      }),
      providesTags: ["Recommendation"],
      keepUnusedDataFor: 300,
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetSidebarRecommendationsQuery,
  useGetRecommendationsQuery,
  useLazyGetRecommendationsQuery,
} = recommendationsApi

import { socialApi } from "./socialApi"

export const searchApi = socialApi.injectEndpoints({
  endpoints: (builder) => ({
    getTrendingTopics: builder.query({
      query: (languageCommunity) => ({
        url: "/Search/trending",
        params:
          languageCommunity !== undefined && languageCommunity !== null
            ? { languageCommunity }
            : {},
      }),
      providesTags: ["Trending"],
      // Trending topics refresh server-side roughly every 30m.
      keepUnusedDataFor: 300,
    }),

    getSearchSuggestions: builder.query({
      query: ({ prefix = "", languageCommunity } = {}) => ({
        url: "/Search/suggestions",
        params: {
          prefix,
          ...(languageCommunity !== undefined && languageCommunity !== null
            ? { languageCommunity }
            : {}),
        },
      }),
      keepUnusedDataFor: 60,
    }),

    getRecentSearches: builder.query({
      query: (arg) => {
        const limit = typeof arg === "number" ? arg : arg?.limit ?? 10
        return {
          url: "/Search/recent",
          params: { limit },
        }
      },
      providesTags: ["RecentSearch"],
    }),

    deleteRecentSearch: builder.mutation({
      query: (keyword) => ({
        url: "/Search/recent",
        method: "DELETE",
        params: keyword ? { keyword } : {},
      }),
      invalidatesTags: ["RecentSearch"],
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetTrendingTopicsQuery,
  useGetSearchSuggestionsQuery,
  useLazyGetSearchSuggestionsQuery,
  useGetRecentSearchesQuery,
  useDeleteRecentSearchMutation,
} = searchApi

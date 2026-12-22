import { socialApi } from "./socialApi"
import { maskBody } from "@/shared/utils/moderation"
import { updatePostInCaches } from "./utils/postsCacheUtils"

export const profilePostsApi = socialApi.injectEndpoints({
  endpoints: (builder) => ({
    getUserTimelinePosts: builder.query({
      query: ({ accountId, page = 1, pageSize = 10 }) => ({
        url: `/Post/user/${accountId}`,
        params: { page, pageSize },
      }),
      // The first fetch with an empty cache does not call merge(), so hasMore
      // must also be derived from the raw batch here.
      transformResponse: (response, _meta, arg) => ({
        ...response,
        hasMore: (response?.data?.length ?? 0) >= (arg?.pageSize ?? 10),
      }),
      providesTags: ["Post"],
      serializeQueryArgs: ({ queryArgs }) => {
        return `getUserTimelinePosts-${queryArgs.accountId}`
      },
      merge: (currentCache, newItems, { arg }) => {
        const page = arg?.page ?? 1
        const batch = newItems?.data || []
        currentCache.hasMore = batch.length >= (arg?.pageSize ?? 10)
        if (page === 1) {
          currentCache.data = batch
        } else {
          const newPosts = batch.filter(
            (newPost) =>
              !currentCache.data.some((p) => p.postId === newPost.postId),
          )
          currentCache.data.push(...newPosts)
        }
      },
      forceRefetch({ currentArg, previousArg }) {
        return (currentArg?.page ?? 1) !== (previousArg?.page ?? 1)
      },
    }),
    getUserWallMedia: builder.query({
      query: ({ accountId, page = 1, pageSize = 12 }) => ({
        url: `/Post/user/${accountId}/media`,
        params: { page, pageSize },
      }),
      providesTags: (result, error, { accountId }) => [
        { type: "PostMedia", id: `WALL-${accountId}` },
      ],
    }),
    getUserWallDocuments: builder.query({
      query: ({ accountId, page = 1, pageSize = 12 }) => ({
        url: `/Post/user/${accountId}/documents`,
        params: { page, pageSize },
      }),
      providesTags: (result, error, { accountId }) => [
        { type: "PostMedia", id: `DOCS-${accountId}` },
      ],
    }),
    createPost: builder.mutation({
      // [Moderation] Che ★ title/content trong FormData trước khi đăng.
      queryFn: async (formData, api, extraOptions, baseQuery) =>
        baseQuery({
          url: "/Post",
          method: "POST",
          body: await maskBody(api, formData),
        }),
      invalidatesTags: ["Post", "PostMedia"],
    }),
    sharePostToWall: builder.mutation({
      queryFn: async ({ postId, comment, privacy }, api, extraOptions, baseQuery) =>
        baseQuery({
          url: `/Post/${postId}/share-to-wall`,
          method: "POST",
          body: await maskBody(api, { comment, privacy }),
        }),
      invalidatesTags: ["Post", "PostMedia"],
    }),
    updatePost: builder.mutation({
      // [Moderation] Sửa bài cũng phải duyệt lại — nếu không thì đăng sạch rồi sửa
      // thành nội dung tục là đi vòng được qua lớp kiểm duyệt.
      queryFn: async ({ postId, formData }, api, extraOptions, baseQuery) =>
        baseQuery({
          url: `/Post/${postId}`,
          method: "PUT",
          body: await maskBody(api, formData),
        }),
      invalidatesTags: ["Post", "PostMedia"],
      async onQueryStarted(
        { postId },
        { dispatch, getState, queryFulfilled },
      ) {
        try {
          const { data: res } = await queryFulfilled
          const updatedPost = res?.data || res
          if (updatedPost && typeof updatedPost === "object") {
            updatePostInCaches(getState(), dispatch, postId, (post) => {
              Object.assign(post, updatedPost)
            })
          }
        } catch {
          // Tag invalidation handles errors / refetches
        }
      },
    }),
    deletePost: builder.mutation({
      query: (postId) => ({
        url: `/Post/${postId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Post", "PostMedia"],
      async onQueryStarted(postId, { dispatch, getState, queryFulfilled }) {
        try {
          await queryFulfilled
          const queries =
            getState().socialApi?.queries || getState().api?.queries || {}
          for (const [, query] of Object.entries(queries)) {
            if (query.status !== "fulfilled") continue
            const endpoint = query.endpointName
            if (
              endpoint === "getPosts" ||
              endpoint === "getUserTimelinePosts"
            ) {
              dispatch(
                socialApi.util.updateQueryData(
                  endpoint,
                  query.originalArgs,
                  (draft) => {
                    if (draft?.data && Array.isArray(draft.data)) {
                      draft.data = draft.data.filter(
                        (p) => String(p.postId ?? p.id) !== String(postId),
                      )
                    }
                  },
                ),
              )
            }
          }
        } catch {
          // Tag invalidation handles errors / refetches
        }
      },
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetUserTimelinePostsQuery,
  useGetUserWallMediaQuery,
  useGetUserWallDocumentsQuery,
  useCreatePostMutation,
  useSharePostToWallMutation,
  useUpdatePostMutation,
  useDeletePostMutation,
} = profilePostsApi

import { socialApi } from "./socialApi"
import { maskBody } from "@/shared/utils/moderation"
import {
  updatePostInCaches,
  updateCommentInCaches,
} from "./utils/postsCacheUtils"

/**
 * @typedef {Object} Topic
 * @property {number} topicId
 * @property {string} title
 * @property {string} slug
 * @property {0|1|2|3|4} languageCommunity - 0: All, 1: English, 2: Chinese, 3: Japanese, 4: Vietnamese
 */

export const postsApi = socialApi.injectEndpoints({
  endpoints: (builder) => ({
    getTopics: builder.query({
      query: ({ languageCommunity, keyword, page = 1, pageSize = 100 } = {}) => ({
        url: "/Topic",
        params: {
          languageCommunity,
          keyword,
          page,
          pageSize,
        },
      }),
      providesTags: ["Topic"],
    }),
    getPosts: builder.query({
      query: ({
        page = 1,
        pageSize = 10,
        postType,
        searchKeyword,
        sortBy,
        topicIds,
        languageCommunity,
        fromDate,
        toDate,
        hasComments,
        hasMedia,
        mediaTypes,
        pinPostId,
      } = {}) => ({
        url: "/Post",
        params: {
          page,
          pageSize,
          postType,
          searchKeyword,
          sortBy,
          sortDesc: true,
          topicIds:
            Array.isArray(topicIds) && topicIds.length > 0
              ? topicIds
              : topicIds !== undefined && topicIds !== null && topicIds !== ""
                ? [topicIds]
                : undefined,
          languageCommunity,
          fromDate,
          toDate,
          hasComments,
          hasMedia,
          mediaTypes,
          pinPostId,
        },
      }),
      providesTags: ["Post"],
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const topicKey = Array.isArray(queryArgs?.topicIds)
          ? queryArgs.topicIds.slice().sort().join(",")
          : queryArgs?.topicIds || ""
        const langKey =
          queryArgs?.languageCommunity !== undefined &&
          queryArgs?.languageCommunity !== null
            ? queryArgs.languageCommunity
            : "all"
        const mediaTypesKey = Array.isArray(queryArgs?.mediaTypes)
          ? queryArgs.mediaTypes.join(",")
          : queryArgs?.mediaTypes || ""
        const filterKey = `${queryArgs?.fromDate || ""}_${queryArgs?.toDate || ""}_${queryArgs?.hasComments ?? ""}_${queryArgs?.hasMedia ?? ""}_${mediaTypesKey}_${queryArgs?.pinPostId ?? ""}`
        return `${endpointName}_${langKey}_${queryArgs?.postType || "all"}_${queryArgs?.searchKeyword || ""}_${queryArgs?.sortBy || "createDate"}_${topicKey}_${filterKey}`
      },
      transformResponse: (response, meta, arg) => {
        const items = Array.isArray(response?.data)
          ? response.data
          : Array.isArray(response)
            ? response
            : []
        return {
          ...(typeof response === "object" && response !== null && !Array.isArray(response)
            ? response
            : {}),
          data: items,
          hasMore: items.length >= (arg?.pageSize || 10),
        }
      },
      merge: (currentCache, newItems, { arg }) => {
        const items = Array.isArray(newItems?.data)
          ? newItems.data
          : Array.isArray(newItems)
            ? newItems
            : []
        if (arg.page === 1) {
          currentCache.data = items
        } else {
          const existingData = Array.isArray(currentCache.data)
            ? currentCache.data
            : Array.isArray(currentCache)
              ? currentCache
              : []
          const newPosts = items.filter(
            (newPost) =>
              !existingData.some((p) => p.postId === newPost.postId),
          )
          if (Array.isArray(currentCache.data)) {
            currentCache.data.push(...newPosts)
          } else {
            currentCache.data = [...existingData, ...newPosts]
          }
        }
        currentCache.hasMore = items.length >= (arg?.pageSize || 10)
      },
      forceRefetch({ currentArg, previousArg }) {
        return (
          currentArg?.page !== previousArg?.page ||
          currentArg?.postType !== previousArg?.postType ||
          currentArg?.languageCommunity !== previousArg?.languageCommunity ||
          currentArg?.searchKeyword !== previousArg?.searchKeyword ||
          currentArg?.sortBy !== previousArg?.sortBy ||
          currentArg?.fromDate !== previousArg?.fromDate ||
          currentArg?.toDate !== previousArg?.toDate ||
          currentArg?.hasComments !== previousArg?.hasComments ||
          currentArg?.hasMedia !== previousArg?.hasMedia ||
          currentArg?.pinPostId !== previousArg?.pinPostId ||
          JSON.stringify(currentArg?.mediaTypes) !==
            JSON.stringify(previousArg?.mediaTypes) ||
          JSON.stringify(currentArg?.topicIds) !==
            JSON.stringify(previousArg?.topicIds)
        )
      },
    }),
    getSavedPosts: builder.query({
      query: ({ page = 1, pageSize = 10 } = {}) => ({
        url: "/Post/saved",
        params: { page, pageSize },
      }),
      transformResponse: (response, _meta, arg) => ({
        ...response,
        hasMore: (response?.data?.length ?? 0) >= (arg?.pageSize ?? 10),
      }),
      providesTags: ["Post"],
      serializeQueryArgs: ({ endpointName }) => endpointName,
      merge: (currentCache, newItems, { arg }) => {
        const page = arg?.page ?? 1
        const batch = newItems?.data ?? []
        currentCache.totalCount = newItems?.totalCount ?? currentCache.totalCount
        currentCache.hasMore = batch.length >= (arg?.pageSize ?? 10)

        if (page === 1) {
          currentCache.data = batch
          return
        }

        const existingPosts = currentCache.data ?? []
        const newPosts = batch.filter(
          (newPost) =>
            !existingPosts.some((post) => post.postId === newPost.postId),
        )
        currentCache.data = [...existingPosts, ...newPosts]
      },
      forceRefetch({ currentArg, previousArg }) {
        return (currentArg?.page ?? 1) !== (previousArg?.page ?? 1)
      },
    }),
    setPostSaved: builder.mutation({
      query: ({ postId, isSaved }) => ({
        url: `/Post/${postId}/saved`,
        method: isSaved ? "PUT" : "DELETE",
      }),
      invalidatesTags: ["Post"],
    }),
    getLandingPosts: builder.query({
      query: (limit = 12) => ({
        url: "/Post/landing",
        params: { limit },
      }),
      providesTags: ["Post"],
    }),
    getPostById: builder.query({
      query: (postId) => `/Post/${postId}`,
      providesTags: (result, error, id) => [
        { type: "Post", id: String(id) },
        "Post",
      ],
    }),
    getPostBySlug: builder.query({
      query: (slug) => `/Post/slug/${slug}`,
      providesTags: (result, error, slug) => {
        const pId = result?.data?.postId || result?.postId;
        return [
          { type: "Post", id: String(slug) },
          ...(pId ? [{ type: "Post", id: String(pId) }] : []),
          "Post",
        ];
      },
    }),
    getPublicPostBySlug: builder.query({
      query: (slug) => `/Post/slug/${slug}`,
      providesTags: (result, error, slug) => {
        const pId = result?.data?.postId || result?.postId;
        return [
          { type: "Post", id: `public-${String(slug)}` },
          ...(pId ? [{ type: "Post", id: String(pId) }] : []),
          "Post",
        ];
      },
    }),
    getSharedPost: builder.query({
      query: (shareToken) => `/Post/shared/${shareToken}`,
      providesTags: (result, error, id) => {
        const pId = result?.data?.postId || result?.postId;
        return [
          { type: "Post", id: `shared-${id}` },
          ...(pId ? [{ type: "Post", id: String(pId) }] : []),
          "Post",
        ];
      },
    }),
    getPostReactions: builder.query({
      query: (postId) => `/Post/${postId}/reactions`,
      providesTags: (result, error, postId) => [
        { type: "PostReactions", id: String(postId) },
      ],
    }),
    reactToPost: builder.mutation({
      query: ({ postId, type }) => ({
        url: `/Post/${postId}/react`,
        method: "POST",
        params: { type },
      }),
      invalidatesTags: (result, error, { postId }) => [
        { type: "Post", id: String(postId) },
        { type: "PostReactions", id: String(postId) },
      ],
      async onQueryStarted(
        { postId, type, skipOptimistic },
        { dispatch, getState, queryFulfilled },
      ) {
        // 1. Instant optimistic local update (skip if caller already managed it optimistically with debounce)
        const patches = !skipOptimistic
          ? updatePostInCaches(getState(), dispatch, postId, (post) => {
              if (post.currentUserReaction === type) {
                post.currentUserReaction = null
                post.totalReactions = Math.max(0, (post.totalReactions || 0) - 1)
              } else {
                if (!post.currentUserReaction) {
                  post.totalReactions = (post.totalReactions || 0) + 1
                }
                post.currentUserReaction = type
              }
            })
          : []

        try {
          // 2. Sync with authoritative server response when request completes
          const { data: res } = await queryFulfilled
          const serverData = res?.data || res
          if (serverData) {
            updatePostInCaches(getState(), dispatch, postId, (post) => {
              if (serverData.currentUserReaction !== undefined)
                post.currentUserReaction = serverData.currentUserReaction
              if (serverData.totalReactions !== undefined)
                post.totalReactions = serverData.totalReactions
            })
          }
        } catch {
          // 3. Rollback optimistic patches on error
          patches.forEach((patch) => patch.undo())
        }
      },
    }),
    sharePost: builder.mutation({
      query: (postId) => ({
        url: `/Post/${postId}/share`,
        method: "POST",
      }),
    }),
    getPostComments: builder.query({
      query: ({ postId, page = 1, pageSize = 10 }) => ({
        url: `/Post/${postId}/comments`,
        params: { page, pageSize },
      }),
      providesTags: (result, error, { postId }) => [
        { type: "PostComment", id: `LIST-${postId}` },
      ],
      serializeQueryArgs: ({ queryArgs }) => {
        return `getPostComments-${queryArgs.postId}`
      },
      merge: (currentCache, newItems, { arg }) => {
        if (arg.page === 1) {
          currentCache.data = newItems.data
        } else {
          const newComments = newItems.data.filter(
            (newComment) =>
              !currentCache.data.some(
                (c) => c.commentId === newComment.commentId,
              ),
          )
          currentCache.data.push(...newComments)
        }
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg?.page !== previousArg?.page
      },
    }),
    createPostComment: builder.mutation({
      // [Moderation] Che ★ nội dung bình luận trước khi gửi.
      queryFn: async (
        { postId, content, parentCommentId, replyToAccountId },
        api,
        extraOptions,
        baseQuery,
      ) =>
        baseQuery({
          url: `/Post/${postId}/comments`,
          method: "POST",
          body: await maskBody(api, {
            content,
            parentCommentId,
            replyToAccountId,
          }),
        }),
      invalidatesTags: (result, error, { postId }) => [
        { type: "PostComment", id: `LIST-${postId}` },
      ],
      async onQueryStarted(
        { postId, parentCommentId },
        { dispatch, getState, queryFulfilled },
      ) {
        try {
          const { data: created } = await queryFulfilled
          const queries =
            getState().socialApi?.queries || getState().api?.queries || {}

          for (const [, query] of Object.entries(queries)) {
            if (
              query.endpointName === "getPostComments" &&
              query.status === "fulfilled" &&
              String(query.originalArgs?.postId) === String(postId)
            ) {
              dispatch(
                socialApi.util.updateQueryData(
                  "getPostComments",
                  query.originalArgs,
                  (draft) => {
                    if (!draft?.data) return
                    const newComment = created?.data || created
                    if (!newComment) return

                    if (parentCommentId) {
                      const parent = draft.data.find(
                        (c) => String(c.commentId) === String(parentCommentId),
                      )
                      if (parent) {
                        if (!parent.replies) parent.replies = []
                        parent.replies.push(newComment)
                      }
                    } else {
                      draft.data.unshift(newComment)
                    }
                  },
                ),
              )
              return
            }
          }
        } catch {
          // Refetch will correct the cache on error
        }
      },
    }),
    deletePostComment: builder.mutation({
      query: ({ postId, commentId }) => ({
        url: `/Post/${postId}/comments/${commentId}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, { postId }) => [
        { type: "PostComment", id: `LIST-${postId}` },
      ],
    }),
    editPostComment: builder.mutation({
      // [Moderation] Sửa bình luận đi qua cùng một lớp như lúc tạo.
      queryFn: async (
        { postId, commentId, content },
        api,
        extraOptions,
        baseQuery,
      ) =>
        baseQuery({
          url: `/Post/${postId}/comments/${commentId}`,
          method: "PUT",
          body: await maskBody(api, { content }),
        }),
      invalidatesTags: (result, error, { postId }) => [
        { type: "PostComment", id: `LIST-${postId}` },
      ],
    }),
    reactToComment: builder.mutation({
      query: ({ postId, commentId, type }) => ({
        url: `/Post/${postId}/comments/${commentId}/react`,
        method: "POST",
        params: { type },
      }),
      async onQueryStarted(
        { postId, commentId, type },
        { dispatch, getState, queryFulfilled },
      ) {
        const patches = updateCommentInCaches(
          getState(),
          dispatch,
          postId,
          commentId,
          (comment) => {
            if (comment.currentUserReaction === type) {
              comment.currentUserReaction = null
              comment.totalReactions = Math.max(
                0,
                (comment.totalReactions || 0) - 1,
              )
            } else {
              if (!comment.currentUserReaction) {
                comment.totalReactions = (comment.totalReactions || 0) + 1
              }
              comment.currentUserReaction = type
            }
          },
        )

        try {
          await queryFulfilled
        } catch {
          patches.forEach((patch) => patch.undo())
        }
      },
    }),
    reportPost: builder.mutation({
      query: ({ postId, category, reasonKey, description }) => ({
        url: `/Post/${postId}/report`,
        method: "POST",
        body: { category, reasonKey, description },
      }),
      invalidatesTags: ["Post"],
    }),
    reportPostComment: builder.mutation({
      query: ({ postId, commentId, category, reasonKey, description }) => ({
        url: `/Post/${postId}/comments/${commentId}/report`,
        method: "POST",
        body: { category, reasonKey, description },
      }),
      invalidatesTags: (result, error, { postId }) => [
        { type: "PostComment", id: `LIST-${postId}` },
        "Post",
      ],
    }),
  }),
})

export const {
  useGetTopicsQuery,
  useGetPostsQuery,
  useGetSavedPostsQuery,
  useSetPostSavedMutation,
  useGetLandingPostsQuery,
  useGetPostByIdQuery,
  useGetPostBySlugQuery,
  useGetPublicPostBySlugQuery,
  useLazyGetPostByIdQuery,
  useLazyGetPostBySlugQuery,
  useGetSharedPostQuery,
  useGetPostReactionsQuery,
  useLazyGetPostReactionsQuery,
  useReactToPostMutation,
  useSharePostMutation,
  useGetPostCommentsQuery,
  useCreatePostCommentMutation,
  useDeletePostCommentMutation,
  useEditPostCommentMutation,
  useReactToCommentMutation,
  useReportPostMutation,
  useReportPostCommentMutation,
} = postsApi

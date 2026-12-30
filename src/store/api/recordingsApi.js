import { baseApi } from "./baseApi"

export const recordingsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ── Recording APIs ──────────────────────────────────────────────────
    startRecording: builder.mutation({
      query: ({ roomName, sessionId }) => ({
        url: "/livekit/start-recording",
        method: "POST",
        body: { roomName, sessionId },
      }),
      // Storage will change once recording completes (via webhook),
      // but we invalidate proactively so the UI can refetch if needed.
      invalidatesTags: ["Storage"],
    }),
    stopRecording: builder.mutation({
      query: (egressId) => ({
        url: "/livekit/stop-recording",
        method: "POST",
        body: { egressId },
      }),
      // A new recording entry will appear in the list once processing finishes.
      invalidatesTags: ["Recordings", "Storage"],
    }),

    // ── Recording Management APIs ───────────────────────────────────────
    getMyRecordings: builder.query({
      query: () => "/livekit/my-recordings",
      providesTags: (result) =>
        result
          ? [
              ...result.map((r) => ({ type: "Recordings", id: r.recordingId })),
              { type: "Recordings", id: "LIST" },
            ]
          : [{ type: "Recordings", id: "LIST" }],
    }),
    getMyRecordingById: builder.query({
      query: (recordingId) => `/livekit/my-recordings/${recordingId}`,
      providesTags: (result, error, recordingId) => [
        { type: "Recordings", id: recordingId },
      ],
    }),
    deleteRecording: builder.mutation({
      query: (recordingId) => ({
        url: `/livekit/my-recordings/${recordingId}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, recordingId) => [
        { type: "Recordings", id: recordingId },
        { type: "Recordings", id: "LIST" },
        "Storage",
      ],
    }),

    // ── Storage API ─────────────────────────────────────────────────────
    getStorage: builder.query({
      query: (sessionId) => {
        if (sessionId) return `/livekit/storage?sessionId=${sessionId}`
        return "/livekit/storage"
      },
      providesTags: ["Storage"],
    }),

    getRecordingsBySession: builder.query({
      query: (sessionId) => `/livekit/recordings/session/${sessionId}`,
      providesTags: ["Recordings"],
    }),
    getClassRoomRecordings: builder.query({
      query: (roomId) => `/livekit/rooms/${roomId}/class-recordings`,
      providesTags: (r, e, roomId) => [
        { type: "ClassRoomRecordings", id: roomId },
      ],
    }),
    deleteClassRoomRecording: builder.mutation({
      query: ({ roomId, recordingId }) => ({
        url: `/livekit/rooms/${roomId}/class-recordings/${recordingId}`,
        method: "DELETE",
      }),
      invalidatesTags: (r, e, { roomId }) => [
        { type: "ClassRoomRecordings", id: roomId },
        "ClassRecordings",
        "StudentClassRecordings",
      ],
    }),
    getRecordingStreamUrl: builder.query({
      query: (recordingId) => `/livekit/recordings/${recordingId}/stream-url`,
      keepUnusedDataFor: 60,
      transformResponse: (response) => response?.data ?? response,
    }),
    getRecordingDownloadUrl: builder.query({
      query: (recordingId) =>
        `/livekit/recordings/${recordingId}/download-url`,
      keepUnusedDataFor: 60,
      transformResponse: (response) => response?.data ?? response,
    }),
    updateRecordingTitle: builder.mutation({
      query: ({ recordingId, title }) => ({
        url: `/livekit/my-recordings/${recordingId}`,
        method: "PATCH",
        body: { title },
      }),
      invalidatesTags: ["Recordings"],
    }),

    // ── Recording Share APIs ───────────────────────────────────────────
    getRecordingShareSettings: builder.query({
      query: (recordingId) => `/livekit/my-recordings/${recordingId}/share`,
      providesTags: ["RecordingShare"],
    }),
    updateRecordingShareSettings: builder.mutation({
      query: ({ recordingId, isPublic, allowDownload, expiresAt }) => ({
        url: `/livekit/my-recordings/${recordingId}/share`,
        method: "PUT",
        body: { isPublic, allowDownload, expiresAt },
      }),
      invalidatesTags: ["Recordings", "RecordingShare"],
    }),
    regenerateRecordingShareToken: builder.mutation({
      query: (recordingId) => ({
        url: `/livekit/my-recordings/${recordingId}/share/regenerate`,
        method: "POST",
      }),
      invalidatesTags: ["Recordings", "RecordingShare"],
    }),

    // ── Anonymous Public Share APIs ────────────────────────────────────
    getSharedRecording: builder.query({
      query: (token) => ({
        url: `/livekit/shared-recordings/${encodeURIComponent(token)}`,
        method: "GET",
      }),
      extraOptions: { skipAuthHeader: true },
    }),
    getSharedRecordingStreamUrl: builder.query({
      query: (token) => ({
        url: `/livekit/shared-recordings/${encodeURIComponent(token)}/stream-url`,
        method: "GET",
      }),
      extraOptions: { skipAuthHeader: true },
      keepUnusedDataFor: 60,
      transformResponse: (response) => response?.data ?? response,
    }),
    getSharedRecordingDownloadUrl: builder.query({
      query: (token) => ({
        url: `/livekit/shared-recordings/${encodeURIComponent(token)}/download-url`,
        method: "GET",
      }),
      extraOptions: { skipAuthHeader: true },
      keepUnusedDataFor: 60,
      transformResponse: (response) => response?.data ?? response,
    }),
  }),
})

export const {
  useStartRecordingMutation,
  useStopRecordingMutation,
  useGetMyRecordingsQuery,
  useGetMyRecordingByIdQuery,
  useDeleteRecordingMutation,
  useGetStorageQuery,
  useGetRecordingsBySessionQuery,
  useGetClassRoomRecordingsQuery,
  useDeleteClassRoomRecordingMutation,
  useGetRecordingStreamUrlQuery,
  useLazyGetRecordingDownloadUrlQuery,
  useUpdateRecordingTitleMutation,
  useGetRecordingShareSettingsQuery,
  useUpdateRecordingShareSettingsMutation,
  useRegenerateRecordingShareTokenMutation,
  useGetSharedRecordingQuery,
  useGetSharedRecordingStreamUrlQuery,
  useLazyGetSharedRecordingDownloadUrlQuery,
} = recordingsApi

import { baseApi } from "../baseApi"

const encodePathSegment = (val) => encodeURIComponent(String(val ?? ""))

export const teacherRecordingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // 1. Lấy danh sách video đã đăng của lớp học
    // GET /api/teacher/classes/{classId}/recordings
    getClassRecordings: builder.query({
      query: (classId) => ({
        url: `/teacher/classes/${encodePathSegment(classId)}/recordings`,
        method: "GET",
      }),
      transformResponse: (response) => {
        const data = response?.data ?? response
        if (Array.isArray(data?.recordings)) {
          return data.recordings
        }
        if (Array.isArray(data)) {
          return data
        }
        return []
      },
      providesTags: (result, error, classId) => [
        { type: "ClassRecordings", id: String(classId) },
        { type: "ClassRecordings", id: "LIST" },
      ],
    }),

    // 2. Đăng video buổi học lên lớp (1 bước: server tự suy ra URL, duration, size)
    // POST /api/teacher/classes/{classId}/recordings
    saveClassRecording: builder.mutation({
      query: ({ classId, recordingId, title, classSessionId }) => {
        const parsedSessionId =
          classSessionId != null && classSessionId !== ""
            ? Number(classSessionId)
            : null
        return {
          url: `/teacher/classes/${encodePathSegment(classId)}/recordings`,
          method: "POST",
          body: {
            recordingId: recordingId != null ? Number(recordingId) : null,
            title: title ? String(title).trim() : null,
            classSessionId:
              parsedSessionId != null && Number.isFinite(parsedSessionId)
                ? parsedSessionId
                : null,
          },
        }
      },
      invalidatesTags: (result, error, { classId }) => [
        { type: "ClassRecordings", id: String(classId) },
        { type: "ClassRecordings", id: "LIST" },
        { type: "StudentClassRecordings", id: String(classId) },
        "ClassRecordings",
        "StudentClassRecordings",
        "ClassRoomRecordings",
      ],
    }),

    // 3. Xóa vĩnh viễn video đã đăng khỏi lớp học và storage
    // DELETE /api/teacher/classes/{classId}/recordings/{id}
    deleteClassRecording: builder.mutation({
      query: ({ classId, id }) => ({
        url: `/teacher/classes/${encodePathSegment(classId)}/recordings/${encodePathSegment(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, { classId, id }) => [
        { type: "ClassRecordings", id: String(classId) },
        { type: "ClassRecordings", id: String(id) },
        { type: "ClassRecordings", id: "LIST" },
        { type: "StudentClassRecordings", id: String(classId) },
        "ClassRecordings",
        "StudentClassRecordings",
        "ClassRoomRecordings",
      ],
    }),

    // 4. Lấy danh sách video đã đăng dành cho học viên (có phân trang)
    // GET /api/student/classes/{classId}/recordings?page=1&pageSize=10
    getStudentClassRecordings: builder.query({
      query: (arg) => {
        const classId = typeof arg === "object" ? arg.classId : arg
        const page = typeof arg === "object" ? arg?.page || 1 : 1
        const pageSize = typeof arg === "object" ? arg?.pageSize || 10 : 10
        return {
          url: `/student/classes/${encodePathSegment(classId)}/recordings`,
          method: "GET",
          params: {
            page: Number(page) || 1,
            pageSize: Number(pageSize) || 10,
          },
        }
      },
      transformResponse: (response) => {
        const data = response?.data ?? response
        return {
          recordings: Array.isArray(data?.recordings) ? data.recordings : [],
          pagination: data?.pagination || {
            page: 1,
            pageSize: 10,
            total: Array.isArray(data?.recordings) ? data.recordings.length : 0,
            totalPages: 1,
          },
        }
      },
      providesTags: (result, error, arg) => {
        const classId = typeof arg === "object" ? arg.classId : arg
        return [
          { type: "StudentClassRecordings", id: String(classId) },
          { type: "ClassRecordings", id: String(classId) },
        ]
      },
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetClassRecordingsQuery,
  useSaveClassRecordingMutation,
  useDeleteClassRecordingMutation,
  useGetStudentClassRecordingsQuery,
} = teacherRecordingApi

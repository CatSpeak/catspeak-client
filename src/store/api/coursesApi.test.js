// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest"
import { coursesApi, executeBlobDownloadQuery, fetchPaginatedInstructorCollection } from "./coursesApi"
import { conversationsApi } from "./social/conversationsApi"
import { store } from "@/store"
import { triggerFileDownloadFromResult } from "@/shared/utils/fileDownload"

describe("coursesApi instructor bounded pagination", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const stubCheckoutResponse = (body) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input) => {
        const url = typeof input === "string" ? input : input?.url || ""
        if (url.includes("/v1/Payments/checkout")) {
          return new Response(JSON.stringify(body), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        }
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      }),
    )
  }

  it("invalidates the Social Conversations tag after a successful createClass checkout without chatGroupId", async () => {
    stubCheckoutResponse({
      data: {
        paymentId: 77,
        checkoutUrl: "https://pay.example/checkout",
        orderCode: 123456,
        classId: 9,
        amount: 500000,
        status: "Pending",
      },
    })
    const invalidateSpy = vi.spyOn(conversationsApi.util, "invalidateTags")

    await store
      .dispatch(
        coursesApi.endpoints.createClass.initiate({
          title: "New class",
          courseId: 1,
          slots: 6,
          totalSessions: 1,
          schedule: [{ dayOfWeek: "MON", startTime: "10:00", endTime: "11:00" }],
        }),
      )
      .unwrap()

    expect(invalidateSpy).toHaveBeenCalledWith(["Conversations"])
  })

  it("invalidates the Social Conversations tag after a successful enrollInCourse checkout", async () => {
    stubCheckoutResponse({
      data: {
        paymentId: 88,
        checkoutUrl: "https://pay.example/checkout",
        orderCode: 654321,
        classId: 12,
        amount: 300000,
        status: "Pending",
      },
    })
    const invalidateSpy = vi.spyOn(conversationsApi.util, "invalidateTags")

    await store
      .dispatch(coursesApi.endpoints.enrollInCourse.initiate({ classId: 12 }))
      .unwrap()

    expect(invalidateSpy).toHaveBeenCalledWith(["Conversations"])
  })

  it("clamps pageSize to 100 and fetches all pages when fetchAll is true", async () => {
    const mkCourses = (start, count) =>
      Array.from({ length: count }, (_, idx) => ({
        id: start + idx,
        name: `Course ${start + idx}`,
      }))

    const baseQuery = vi.fn(async ({ params }) => {
      expect(params.pageSize).toBeLessThanOrEqual(100)
      if (params.page === 1) {
        return {
          data: {
            items: mkCourses(1, 100),
            total: 125,
            page: 1,
            pageSize: 100,
            totalPages: 2,
          },
        }
      }
      return {
        data: {
          items: mkCourses(101, 25),
          total: 125,
          page: 2,
          pageSize: 100,
          totalPages: 2,
        },
      }
    })

    const result = await fetchPaginatedInstructorCollection(
      {
        url: "/teacher/courses",
        params: { page: 1, pageSize: 500, fetchAll: true },
        transformer: (c) => c,
      },
      baseQuery,
    )

    expect(baseQuery).toHaveBeenCalledTimes(2)
    expect(result.data.data).toHaveLength(125)
    expect(result.data.data[0].id).toBe(1)
    expect(result.data.data[124].id).toBe(125)
  })

  it("clamps oversized single-page requests strictly to 100", async () => {
    const baseQuery = vi.fn(async ({ params }) => {
      expect(params.pageSize).toBe(100)
      return {
        data: {
          items: [{ id: 10 }],
          total: 101,
          page: 2,
          pageSize: 100,
          totalPages: 2,
        },
      }
    })

    const result = await fetchPaginatedInstructorCollection(
      {
        url: "/teacher/classes",
        params: { page: 2, pageSize: 500 },
        transformer: (c) => c,
      },
      baseQuery,
    )

    expect(baseQuery).toHaveBeenCalledTimes(1)
    expect(result.data.data).toHaveLength(1)
  })
})

describe("M3B: coursesApi blob download mutations & Redux serializability", () => {
  it("returns serializable { objectUrl, size, type } without storing Blob in Redux state across all export/template endpoints", async () => {
    const createObjectURL = vi.fn(() => "blob:http://localhost/test-file")
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", {
      ...window.URL,
      createObjectURL,
      revokeObjectURL,
    })

    const mockBlob = new Blob(["col1,col2\n1,2"], { type: "text/csv" })
    const fetchSpy = vi.fn(async () => new Response(mockBlob, { status: 200, headers: { "Content-Type": "text/csv" } }))
    vi.stubGlobal("fetch", fetchSpy)

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})

    try {
      const endpoints = [
        () => store.dispatch(coursesApi.endpoints.downloadQuizTemplate.initiate()).unwrap(),
        () => store.dispatch(coursesApi.endpoints.exportDashboard.initiate({ preset: "7d" })).unwrap(),
        () => store.dispatch(coursesApi.endpoints.exportAnalyticsStudents.initiate({ period: "7d" })).unwrap(),
        () => store.dispatch(coursesApi.endpoints.downloadAssignmentGradeSheet.initiate({ classId: 1, assignmentId: 2 })).unwrap(),
        () => store.dispatch(coursesApi.endpoints.exportTeacherQuizReport.initiate({ classId: 1, quizId: 3 })).unwrap(),
      ]

      for (const invoke of endpoints) {
        const result = await invoke()
        expect(result).toEqual({
          objectUrl: "blob:http://localhost/test-file",
          size: mockBlob.size,
          type: expect.any(String),
        })
        expect(result instanceof Blob).toBe(false)
      }

      const serializationErrors = [...errorSpy.mock.calls, ...warnSpy.mock.calls].filter(
        (call) => String(call[0] || "").toLowerCase().includes("non-serializable"),
      )
      expect(serializationErrors).toEqual([])

      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
      triggerFileDownloadFromResult(
        { objectUrl: "blob:http://localhost/test-file", size: 12, type: "text/csv" },
        "report.csv",
      )
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost/test-file")
      clickSpy.mockRestore()
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it("executeBlobDownloadQuery rejects non-Blob responses and triggerFileDownloadFromResult revokes invalid objectUrl", async () => {
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", { ...window.URL, revokeObjectURL })

    const invalidResult = await executeBlobDownloadQuery(
      { url: "/teacher/quizzes/template", method: "GET" },
      async () => ({ data: { notABlob: true } }),
    )
    expect(invalidResult.error).toBeTruthy()

    expect(() =>
      triggerFileDownloadFromResult(
        { objectUrl: "blob:http://localhost/bad-json", size: 10, type: "application/json" },
        "bad.xlsx",
        { rejectText: true, invalidResponseMessage: "Invalid response" },
      ),
    ).toThrow("Invalid response")
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost/bad-json")
    vi.unstubAllGlobals()
  })
})

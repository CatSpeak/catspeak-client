// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import CreateExamPage from "./CreateExamPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  createMutate: vi.fn(),
  importMutate: vi.fn(),
  datePickerErrors: [],
  nextDates: [],
}))

const previewDict = {
  bannerText: "Bạn đang xem trước bài kiểm tra",
  backToEdit: "Quay lại chỉnh sửa",
  confirmPublish: "Xác nhận đăng",
  progress: "Tiến độ",
  unnamedExam: "Bài kiểm tra chưa đặt tên",
  emptyQuestions: "Chưa có câu hỏi",
  points: "điểm",
  previewLabel: "Xem trước",
}

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ id: "26" }),
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/workspace/courses/class/26/create-exam" }),
  useSearchParams: () => [new URLSearchParams(""), vi.fn()],
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      courses: {
        createExam: {
          previewLabel: "Xem trước",
          preview: previewDict,
          openTimeLabel: "Thời gian mở",
          closeTimeLabel: "Thời gian đóng",
          postToFeed: "Đăng lên bảng tin",
          btnCreate: "Tạo bài kiểm tra",
          saveDraft: "Lưu nháp",
          btnSaveDraft: "Lưu nháp",
          validation: {
            QuizNameRequired: "Vui lòng nhập tên bài kiểm tra.",
            QuizOpenTimeRequired: "Vui lòng chọn thời gian mở trước khi đăng.",
            QuizCloseTimeRequired: "Vui lòng chọn thời gian đóng trước khi đăng.",
            QuizNoQuestions: "Vui lòng thêm ít nhất một câu hỏi trước khi đăng.",
            QuizQuestionContentRequired: "Vui lòng nhập nội dung câu hỏi {{questionNumber}}.",
            QuizInvalidTotalScore: "Tổng điểm ({{actual}}) phải bằng thang điểm ({{expected}}).",
          },
        },
      },
    },
  }),
}))

vi.mock("@/shared/context/SidebarContext", () => ({
  useSidebar: () => ({ isDesktopExpanded: true }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    userTimeZone: "Asia/Ho_Chi_Minh",
    formatDateTime: () => "01/01/2026",
    formatDate: () => "01/01/2026",
    formatTime: () => "10:00",
  }),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
    loading: vi.fn(),
  },
}))

vi.mock("@/store/api/coursesApi", () => ({
  useGetClassDetailQuery: () => ({
    currentData: { id: 26, name: "Lớp 26" },
    error: null,
    isError: false,
    isLoading: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useGetTeacherQuizDetailQuery: () => ({
    currentData: undefined,
    error: null,
    isError: false,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useCreateTeacherQuizMutation: () => [mocks.createMutate, { isLoading: false }],
  useUpdateTeacherQuizMutation: () => [vi.fn(), { isLoading: false }],
  usePublishTeacherQuizMutation: () => [vi.fn(), { isLoading: false }],
  useDownloadQuizTemplateMutation: () => [vi.fn(), { isLoading: false }],
  useImportTeacherQuestionsPreviewMutation: () => [
    mocks.importMutate,
    { isLoading: false },
  ],
}))

vi.mock("@/shared/components/ui/indicators", () => ({
  LoadingSpinner: () => null,
}))
vi.mock("@/shared/components/ui/navigation/Breadcrumb", () => ({
  default: () => null,
}))
vi.mock("@/shared/components/ui/inputs", () => ({
  DatePicker: ({ error, placeholder, onChange }) => {
    mocks.datePickerErrors.push(Boolean(error))
    return (
      <button
        type="button"
        data-testid="mock-datepicker"
        aria-invalid={error ? "true" : undefined}
        onClick={() => {
          const next = mocks.nextDates.shift()
          if (next) onChange?.(next)
        }}
      >
        {placeholder}
      </button>
    )
  },
  Switch: () => null,
}))
vi.mock("@/shared/components/ui/RenderHTML", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/buttons", () => ({
  IconButton: ({ children, ...props }) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}))
vi.mock("@tinymce/tinymce-react", () => ({ Editor: () => null }))
vi.mock("@/features/courses/components/grading/TeacherQuizDetailView", () => ({
  default: () => null,
}))
vi.mock(
  "@/features/courses/components/grading/ImportExcelInstructionModal",
  () => ({ default: () => null }),
)
vi.mock("@/features/courses/components/grading/QuestionCard", () => ({
  default: ({ index, handlers }) => (
    <div data-testid={`mock-question-${index}`}>
      <input type="file" className="hidden" data-testid={`hidden-file-${index}`} />
      <button type="button" disabled data-testid={`disabled-up-${index}`}>
        Up
      </button>
      <textarea data-testid={`visible-question-input-${index}`} aria-label={`Question ${index + 1}`} />
      <button
        type="button"
        data-testid={`fill-valid-question-${index}`}
        onClick={() => {
          handlers.handleQuestionContentChange(index, "Câu hỏi 1")
          handlers.handleOptionTextChange(index, 0, "Đáp án A")
          handlers.handleOptionTextChange(index, 1, "Đáp án B")
          handlers.handleSingleCorrectAnswer(index, 0)
        }}
      >
        fill-question
      </button>
      <button
        type="button"
        data-testid={`fill-multi-question-${index}`}
        onClick={() => {
          handlers.handleQuestionTypeChange(index, "MultipleChoiceMultiple")
          handlers.handleQuestionContentChange(index, "Multi Q")
          handlers.handleOptionTextChange(index, 0, "Opt 0")
          handlers.handleOptionTextChange(index, 1, "Opt 1")
        }}
      >
        fill-multi
      </button>
      <button
        type="button"
        data-testid={`upload-media-question-${index}`}
        onClick={() => {
          handlers.handleMediaUpload(
            index,
            new File(["img"], "q.png", { type: "image/png" }),
          )
        }}
      >
        upload-media
      </button>
      <button
        type="button"
        data-testid={`upload-audio-question-${index}`}
        onClick={() => {
          handlers.handleAudioUpload(
            index,
            new File(["aud"], "q.mp3", { type: "audio/mpeg" }),
          )
        }}
      >
        upload-audio
      </button>
    </div>
  ),
}))

const renderPage = () => renderToStaticMarkup(<CreateExamPage />)

let root = null

describe("ISS-67 / BUG-10 / BUG-14: CreateExamPage visuals, feed label, and field validation", () => {
  beforeEach(() => {
    mocks.toastError.mockClear()
    mocks.toastSuccess.mockClear()
    mocks.createMutate.mockReset()
    mocks.importMutate.mockReset()
    mocks.datePickerErrors = []
    mocks.nextDates = []
    document.body.innerHTML = ""
  })

  afterEach(() => {
    if (root) {
      act(() => root.unmount())
      root = null
    }
    document.body.innerHTML = ""
  })

  it("renders 'Đăng lên bảng tin' and required '*' markers on openTime/closeTime when publishStatus is now", () => {
    const html = renderPage()
    expect(html).not.toContain("bg-red-650")
    expect(html).not.toContain("text-gray-750")
    expect(html).not.toContain("text-gray-450")
    expect(html).toContain("Đăng lên bảng tin")
    expect(html).not.toContain("Đăng lên giảng đường")
    expect(html).toMatch(/Thời gian mở.*?\*/)
    expect(html).toMatch(/Thời gian đóng.*?\*/)
  })

  it("shows inline alert errors and marks openDate/closeDate DatePickers invalid on publish submit", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    act(() => {
      root.render(<CreateExamPage />)
    })

    const submitButton = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Tạo bài kiểm tra",
    )
    expect(submitButton).toBeTruthy()

    act(() => {
      submitButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const alerts = Array.from(container.querySelectorAll('[role="alert"]')).map(
      (el) => el.textContent,
    )
    expect(alerts).toContain("Vui lòng chọn thời gian mở trước khi đăng.")
    expect(alerts).toContain("Vui lòng chọn thời gian đóng trước khi đăng.")
    expect(mocks.toastError).toHaveBeenCalled()

    const datePickers = Array.from(
      container.querySelectorAll('[data-testid="mock-datepicker"]'),
    )
    expect(datePickers.every((dp) => dp.getAttribute("aria-invalid") === "true")).toBe(
      true,
    )
  })

  it("renders a visible #990011 dot and a 16px gap under the preview banner", async () => {
    const ReactDOM = await import("react-dom/client")
    const { act } = await import("react")
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = ReactDOM.createRoot(container)

    await act(async () => {
      root.render(<CreateExamPage />)
    })

    const previewButton = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.getAttribute("title") === "Xem trước",
    )
    expect(previewButton).toBeTruthy()

    await act(async () => {
      previewButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true }))
    })

    const html = container.innerHTML
    expect(html).toContain("bg-[#990011]")
    expect(html).not.toContain("bg-red-650")
    expect(html).toMatch(/mx-6 mt-4/)

    await act(async () => root.unmount())
    container.remove()
  })

  it("maps questions.* and totalScore validation errors to inline [role='alert'] in the questions section", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    const now = Date.now()
    mocks.nextDates = [
      new Date(now + 60 * 60 * 1000),
      new Date(now + 2 * 60 * 60 * 1000),
    ]

    act(() => {
      root.render(<CreateExamPage />)
    })

    const titleInput = container.querySelector('input[required]')
    expect(titleInput).toBeTruthy()
    const setNativeValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set
    act(() => {
      setNativeValue.call(titleInput, "Kiểm tra giữa kỳ")
      titleInput.dispatchEvent(new Event("input", { bubbles: true }))
    })

    const datePickers = Array.from(
      container.querySelectorAll('[data-testid="mock-datepicker"]'),
    )
    expect(datePickers.length).toBe(2)
    act(() => {
      datePickers[0].dispatchEvent(new MouseEvent("click", { bubbles: true }))
      datePickers[1].dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const addQuestionBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Thêm câu hỏi mới"),
    )
    expect(addQuestionBtn).toBeTruthy()
    act(() => {
      addQuestionBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const submitButton = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Tạo bài kiểm tra",
    )
    expect(submitButton).toBeTruthy()

    // Submit with valid title/openDate/closeDate and an empty question -> questions.0.content
    act(() => {
      submitButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const questionsSection = container.querySelector(
      '[data-testid="mock-question-0"]',
    )?.parentElement
    expect(questionsSection).toBeTruthy()
    expect(questionsSection.querySelector('[role="alert"]')?.textContent).toBe(
      "Vui lòng nhập nội dung câu hỏi 1.",
    )

    // Fill question content/options/correctAnswer while keeping score=5 on scale10 -> totalScore
    const fillQuestionBtn = container.querySelector(
      '[data-testid="fill-valid-question-0"]',
    )
    expect(fillQuestionBtn).toBeTruthy()
    act(() => {
      fillQuestionBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    act(() => {
      submitButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    expect(questionsSection.querySelector('[role="alert"]')?.textContent).toBe(
      "Tổng điểm (5) phải bằng thang điểm (10).",
    )
  })

  it("renders the sticky action bar at z-30 below the Help FAB so it does not cover HelpButton", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<CreateExamPage />)
    })

    const stickyBar = container.querySelector(".fixed.bottom-0")
    expect(stickyBar).toBeTruthy()
    expect(stickyBar.className).toContain("z-30")
    expect(stickyBar.className).not.toContain("z-40")
  })

  it("uses dark:bg-[#B20514] + bg-white on MultipleChoiceMultiple preview checkbox", () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    act(() => {
      root.render(<CreateExamPage />)
    })

    const addQuestionBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Thêm câu hỏi mới"),
    )
    act(() => {
      addQuestionBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const fillMultiBtn = container.querySelector('[data-testid="fill-multi-question-0"]')
    act(() => {
      fillMultiBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const previewBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.getAttribute("title") === "Xem trước",
    )
    act(() => {
      previewBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const optBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes("Opt 0"),
    )
    expect(optBtn).toBeTruthy()
    act(() => {
      optBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const outerBox = optBtn.querySelector('span[aria-hidden="true"]')
    expect(outerBox).toBeTruthy()
    expect(outerBox.className).toContain("dark:bg-[#B20514]")
    expect(outerBox.className).not.toContain("dark:bg-[#FF6B6B]")
    const innerDot = outerBox.querySelector("span")
    expect(innerDot?.className).toContain("bg-white")
    expect(innerDot?.className).not.toContain("dark:bg-[#1A1A1A]")
  })

  it("skips hidden file inputs and disabled buttons when focusFirstInvalidField focuses questionsSection", async () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    const now = Date.now()
    mocks.nextDates = [
      new Date(now + 60 * 60 * 1000),
      new Date(now + 2 * 60 * 60 * 1000),
    ]

    await act(async () => {
      root.render(<CreateExamPage />)
    })

    const titleInput = container.querySelector("input[required]")
    const setNativeValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set
    await act(async () => {
      setNativeValue.call(titleInput, "Kiểm tra focus")
      titleInput.dispatchEvent(new Event("input", { bubbles: true }))
    })

    const datePickers = Array.from(
      container.querySelectorAll('[data-testid="mock-datepicker"]'),
    )
    await act(async () => {
      datePickers[0].dispatchEvent(new MouseEvent("click", { bubbles: true }))
      datePickers[1].dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const addQuestionBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Thêm câu hỏi mới"),
    )
    await act(async () => {
      addQuestionBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const submitButton = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Tạo bài kiểm tra",
    )
    await act(async () => {
      submitButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 25))
    })

    const questionsSection = container.querySelector('[data-testid="mock-question-0"]')?.parentElement
    const hiddenInputs = Array.from(
      questionsSection?.querySelectorAll('input[type="file"].hidden') || [],
    )
    expect(hiddenInputs.length).toBeGreaterThan(0)
    expect(questionsSection?.contains(document.activeElement)).toBe(true)
    expect(hiddenInputs).not.toContain(document.activeElement)
    expect(document.activeElement?.className).not.toContain("hidden")
    expect(document.activeElement?.disabled).toBe(false)
  })

  it("renders same-origin blob: image/audio in preview mode and blocks unsafe blob:null / cross-origin blob: URLs", async () => {
    const origCreateObjectURL = URL.createObjectURL
    try {
      const sameOriginImg = `blob:${window.location.origin}/preview-img-1`
      const sameOriginAudio = `blob:${window.location.origin}/preview-audio-1`
      const queue = [
        sameOriginImg,
        sameOriginAudio,
        "blob:null/123",
        "blob:https://evil.example/123",
      ]
      URL.createObjectURL = vi.fn(() => queue.shift())

      const container = document.createElement("div")
      document.body.appendChild(container)
      root = createRoot(container)
      await act(async () => {
        root.render(<CreateExamPage />)
      })

      const addQuestionBtn = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.textContent.includes("Thêm câu hỏi mới"),
      )
      await act(async () => {
        addQuestionBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      // 1. Same-origin blob URLs are rendered in preview
      await act(async () => {
        container
          .querySelector('[data-testid="upload-media-question-0"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }))
        container
          .querySelector('[data-testid="upload-audio-question-0"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      const previewBtn = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.getAttribute("title") === "Xem trước",
      )
      await act(async () => {
        previewBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      const previewImg = container.querySelector("img")
      const previewAudio = container.querySelector("audio")
      expect(previewImg).toBeTruthy()
      expect(previewImg.getAttribute("src")).toBe(sameOriginImg)
      expect(previewAudio).toBeTruthy()
      expect(previewAudio.getAttribute("src")).toBe(sameOriginAudio)

      // 2. Exit preview and upload unsafe blob:null / cross-origin blob URLs -> blocked in preview
      const backToEditBtn = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.textContent.trim() === previewDict.backToEdit,
      )
      await act(async () => {
        backToEditBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      await act(async () => {
        container
          .querySelector('[data-testid="upload-media-question-0"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }))
        container
          .querySelector('[data-testid="upload-audio-question-0"]')
          .dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      const previewBtn2 = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.getAttribute("title") === "Xem trước",
      )
      await act(async () => {
        previewBtn2.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      expect(container.querySelector("img")).toBeNull()
      expect(container.querySelector("audio")).toBeNull()
    } finally {
      URL.createObjectURL = origCreateObjectURL
    }
  })

  it("auto-creates the draft with only non-empty questions during Excel import", async () => {
    mocks.createMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ id: 77 }),
    })
    mocks.importMutate.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({
        questions: [
          {
            type: "MultipleChoiceSingle",
            content: "Imported question",
            options: ["A", "B"],
            correctAnswers: ["A"],
            points: 5,
            isRequired: true,
          },
        ],
      }),
    })

    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(<CreateExamPage />)
    })

    const titleInput = container.querySelector("input[required]")
    const setNativeValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    ).set
    await act(async () => {
      setNativeValue.call(titleInput, "Kiểm tra import")
      titleInput.dispatchEvent(new Event("input", { bubbles: true }))
    })

    const addQuestionBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Thêm câu hỏi mới"),
    )
    await act(async () => {
      addQuestionBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const fileInput = container.querySelector('input[type="file"][accept=".xlsx"]')
    expect(fileInput).toBeTruthy()
    const file = new File(["excel"], "quiz.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    })
    Object.defineProperty(fileInput, "files", {
      value: [file],
      configurable: true,
    })

    await act(async () => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 25))
    })

    expect(mocks.createMutate).toHaveBeenCalledTimes(1)
    const createPayload = mocks.createMutate.mock.calls[0][0]
    expect(createPayload.name).toBe("Kiểm tra import")
    expect(createPayload.questions).toEqual([])
    expect(mocks.importMutate).toHaveBeenCalledTimes(1)
    expect(mocks.importMutate.mock.calls[0][0].quizId).toBe("77")
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it("shows exactly one 'Lưu nháp' button when publish status is draft", async () => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => {
      root.render(<CreateExamPage />)
    })

    const draftRadio = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.getAttribute("role") === "radio" && btn.textContent.includes("Lưu nháp"),
    )
    expect(draftRadio).toBeTruthy()
    await act(async () => {
      draftRadio.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })

    const draftButtons = Array.from(
      container.querySelectorAll(".fixed.bottom-0 button"),
    ).filter((btn) => btn.textContent.trim() === "Lưu nháp")
    expect(draftButtons).toHaveLength(1)
  })
})

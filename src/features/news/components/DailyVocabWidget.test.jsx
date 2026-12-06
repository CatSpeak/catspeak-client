// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import DailyVocabWidget from "./DailyVocabWidget"
import { renderHighlightedSentence } from "../utils/dailyVocabUtils"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const state = vi.hoisted(() => ({
  data: null,
  isLoading: false,
  isError: false,
  isAuthenticated: false,
  saveMutate: vi.fn(),
  knownMutate: vi.fn(),
  reviewMutate: vi.fn(),
  openAuthModal: vi.fn(),
  toastSuccess: vi.fn(() => "toast-1"),
  toastError: vi.fn(),
  toastDismiss: vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ t: { news: { retry: "Thử lại" } } }),
}))

vi.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: state.isAuthenticated }),
}))

vi.mock("@/shared/context/AuthModalContext", () => ({
  useAuthModal: () => ({ openAuthModal: state.openAuthModal }),
}))

vi.mock("@/shared/utils/imageUtils", () => ({
  getSafeMediaUrl: (url) => (url ? url : null),
}))

vi.mock("react-hot-toast", () => ({
  toast: {
    success: (...args) => state.toastSuccess(...args),
    error: (...args) => state.toastError(...args),
    dismiss: (...args) => state.toastDismiss(...args),
  },
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, onClose, title, children, footer }) =>
    open ? (
      <div role="dialog" aria-label={title}>
        {children}
        {footer}
        <button type="button" onClick={onClose}>
          close
        </button>
      </div>
    ) : null,
}))

vi.mock("@/store/api/dailyVocabApi", () => ({
  useGetTodayDailyVocabQuery: () => ({
    data: state.data,
    isLoading: state.isLoading,
    isError: state.isError,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useSaveDailyVocabMutation: () => [state.saveMutate, { isLoading: false }],
  useMarkKnownDailyVocabMutation: () => [state.knownMutate, { isLoading: false }],
  useReviewDailyVocabMutation: () => [state.reviewMutate, { isLoading: false }],
}))

const newWord = () => ({
  dailyVocabularyId: 12,
  word: "cat",
  reading: "/kæt/",
  partOfSpeech: "noun",
  level: "A1",
  meaningVi: "con mèo",
  exampleSentence: "The cat sat on the mat.",
  exampleMeaningVi: "Con mèo ngồi trên tấm thảm.",
  audioUrl: "",
  mode: "new",
  hasWord: true,
  isSaved: false,
  alreadyReviewedToday: false,
})

const reviewWord = () => ({
  ...newWord(),
  mode: "review",
  queueItemId: 77,
  alreadyReviewedToday: false,
})

describe("DailyVocabWidget", () => {
  let container
  let root

  beforeEach(() => {
    state.data = newWord()
    state.isLoading = false
    state.isError = false
    state.isAuthenticated = false
    state.saveMutate = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }))
    state.knownMutate = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }))
    state.reviewMutate = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }))
    state.openAuthModal = vi.fn()
    state.toastSuccess = vi.fn(() => "toast-1")
    state.toastError = vi.fn()
    sessionStorage.clear()
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    document.body.innerHTML = ""
    delete window.speechSynthesis
    delete window.SpeechSynthesisUtterance
  })

  const render = async () => {
    await act(async () => {
      root.render(<DailyVocabWidget language="en" />)
    })
  }

  const clickByText = async (text) => {
    const button = Array.from(container.querySelectorAll("button")).find(
      (node) => node.textContent.trim() === text,
    )
    expect(button).toBeTruthy()
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    return button
  }

  it("renders the new-word card with level, reading and meaning", async () => {
    await render()
    expect(container.textContent).toContain("TỪ VỰNG CỦA NGÀY")
    expect(container.textContent).toContain("cat")
    expect(container.textContent).toContain("/kæt/")
    expect(container.textContent).toContain("A1")
    expect(container.textContent).toContain("con mèo")
  })

  it("shows the localized empty state", async () => {
    state.data = { hasWord: false, mode: "new" }
    await render()
    expect(container.textContent).toContain("Hôm nay không có từ vựng nào!")
  })

  it("highlights the target word with a React span and never injects HTML", async () => {
    state.data = {
      ...newWord(),
      exampleSentence: 'Try <img src=x onerror=alert(1)> the cat today.',
    }
    await render()
    expect(container.querySelector("img")).toBeNull()
    const highlighted = Array.from(container.querySelectorAll("span")).find(
      (node) =>
        node.textContent === "cat" &&
        node.className.includes("text-cath-red-700"),
    )
    expect(highlighted).toBeTruthy()
    expect(container.textContent).toContain("<img src=x onerror=alert(1)>")
  })

  it("renderHighlightedSentence escapes regex characters without throwing", () => {
    const out = renderHighlightedSentence("a+b and a+b", "a+b")
    expect(Array.isArray(out)).toBe(true)
    const highlighted = out.filter(
      (node) => node && node.props && node.props.className?.includes("text-cath-red-700"),
    )
    expect(highlighted).toHaveLength(2)
  })

  it("falls back to speech synthesis when there is no audio URL", async () => {
    const speak = vi.fn()
    window.speechSynthesis = { speak, cancel: vi.fn() }
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text
      }
    }
    await render()
    const playButton = container.querySelector('[aria-label="Phát âm"]')
    expect(playButton).toBeTruthy()
    await act(async () => {
      playButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    expect(speak).toHaveBeenCalledTimes(1)
    expect(speak.mock.calls[0][0].text).toBe("cat")
    expect(speak.mock.calls[0][0].lang).toBe("en-US")
  })

  it("shows an error toast when audio playback fails", async () => {
    state.data = { ...newWord(), audioUrl: "https://cdn.example/cat.mp3" }
    window.Audio = class {
      play() {
        return Promise.reject(new Error("blocked"))
      }
      pause() {}
    }
    await render()
    const playButton = container.querySelector('[aria-label="Phát âm"]')
    await act(async () => {
      playButton.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    })
    await vi.waitFor(() =>
      expect(state.toastError).toHaveBeenCalledWith("Không thể phát âm"),
    )
  })

  it("saves a word for an authenticated user and locks the action", async () => {
    state.isAuthenticated = true
    await render()
    await clickByText("Lưu vào sổ tay Flashcard")
    expect(state.saveMutate).toHaveBeenCalledWith({ dailyVocabularyId: 12 })
    expect(state.toastSuccess).toHaveBeenCalled()
    expect(container.textContent).toContain("Đã lưu")
    expect(container.textContent).not.toContain("Đã biết")
  })

  it("queues a pending guest save before opening the login modal", async () => {
    await render()
    await clickByText("Lưu vào sổ tay Flashcard")
    expect(container.textContent).toContain("Đăng nhập")
    await clickByText("Đăng nhập")
    expect(state.openAuthModal).toHaveBeenCalledWith("login")
    expect(
      JSON.parse(
        sessionStorage.getItem("catspeak_pending_daily_vocab_save"),
      ),
    ).toEqual({ dailyVocabularyId: 12, language: "en" })
  })

  it("records a review and disables both buttons for the day", async () => {
    state.data = reviewWord()
    await render()
    expect(container.textContent).toContain("ÔN TẬP TỪ VỰNG")
    await clickByText("Đã thuộc")
    expect(state.reviewMutate).toHaveBeenCalledWith({
      queueItemId: 77,
      remembered: true,
    })
    const forgot = Array.from(container.querySelectorAll("button")).find(
      (node) => node.textContent.trim() === "Chưa thuộc",
    )
    expect(forgot.disabled).toBe(true)
  })

  it("keeps review buttons disabled when already reviewed today", async () => {
    state.data = { ...reviewWord(), alreadyReviewedToday: true }
    await render()
    for (const label of ["Chưa thuộc", "Đã thuộc"]) {
      const button = Array.from(container.querySelectorAll("button")).find(
        (node) => node.textContent.trim() === label,
      )
      expect(button.disabled).toBe(true)
    }
  })
})

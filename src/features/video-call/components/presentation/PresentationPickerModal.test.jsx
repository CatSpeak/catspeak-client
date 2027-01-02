// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  classQuery: { data: null, isLoading: false, isError: false, refetch: () => {} },
  personalQuery: { data: null, isLoading: false, isError: false, refetch: () => {} },
}))

vi.mock("@/store/api/presentationApi", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useGetPresentableClassMaterialsQuery: vi.fn(() => harness.classQuery),
    useGetPresentablePersonalMaterialsQuery: vi.fn(() => harness.personalQuery),
  }
})

import PresentationPickerModal from "./PresentationPickerModal"
import {
  PRESENTATION_MAX_FILE_BYTES,
  PRESENTATION_SOURCE_TYPE,
} from "@/store/api/presentationApi"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let mounted = []

const mountModal = async (props = {}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const baseProps = {
    isOpen: true,
    onClose: vi.fn(),
    onUploadFile: vi.fn(),
    onSelectMaterial: vi.fn(),
    t: {},
    ...props,
  }
  await act(async () => {
    root.render(React.createElement(PresentationPickerModal, baseProps))
  })
  const entry = { root, container, props: baseProps }
  mounted.push(entry)
  return entry
}

const tabLabels = (container) =>
  Array.from(container.querySelectorAll('[role="tab"]')).map(
    (tab) => tab.textContent,
  )

beforeEach(() => {
  harness.classQuery = {
    data: null,
    isLoading: false,
    isError: false,
    refetch: () => {},
  }
  harness.personalQuery = {
    data: null,
    isLoading: false,
    isError: false,
    refetch: () => {},
  }
})

afterEach(async () => {
  for (const entry of mounted) {
    await act(async () => {
      entry.root.unmount()
    })
    entry.container.remove()
  }
  mounted = []
})

describe("PresentationPickerModal", () => {
  it("shows class, personal and upload tabs for a teacher in a class room", async () => {
    const { container } = await mountModal({
      isTeacher: true,
      isClassRoom: true,
      classId: 5,
    })
    expect(tabLabels(container)).toEqual([
      "Class materials",
      "Personal materials",
      "Upload file",
    ])
  })

  it("shows personal and upload tabs for a teacher in a non-class room", async () => {
    const { container } = await mountModal({
      isTeacher: true,
      isClassRoom: false,
      classId: 5,
    })
    expect(tabLabels(container)).toEqual(["Personal materials", "Upload file"])
  })

  it("hides the tab bar and shows the upload dropzone directly for members", async () => {
    const { container } = await mountModal({
      isTeacher: false,
      isClassRoom: true,
      classId: 5,
    })
    expect(container.querySelector('[role="tablist"]')).toBeNull()
    expect(tabLabels(container)).toEqual([])
    expect(container.querySelector('input[type="file"]')).toBeTruthy()
  })

  it("rejects invalid extensions and files over 50 MB on the client", async () => {
    const { container, props } = await mountModal({ isTeacher: false })
    const dropzone = container.querySelector('input[type="file"]').parentElement
    const dropFile = async (file) => {
      const event = new Event("drop", { bubbles: true, cancelable: true })
      Object.defineProperty(event, "dataTransfer", { value: { files: [file] } })
      await act(async () => {
        dropzone.dispatchEvent(event)
      })
    }

    await dropFile({ name: "notes.docx", size: 1024 })
    expect(props.onUploadFile).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]').textContent).toContain(
      "Only PDF, PPTX, and PPT files are supported.",
    )

    await dropFile({
      name: "huge.pdf",
      size: PRESENTATION_MAX_FILE_BYTES + 1,
    })
    expect(props.onUploadFile).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]').textContent).toContain(
      "File exceeds 50 MB limit.",
    )

    await dropFile({ name: "slides.pdf", size: 1024 })
    expect(props.onUploadFile).toHaveBeenCalledTimes(1)
  })

  it("shows the preparing progress state while busy", async () => {
    const { container } = await mountModal({
      isTeacher: false,
      isPreparing: true,
    })
    expect(container.textContent).toContain("Preparing slides...")
  })

  it.each([
    [{ data: { errorCode: "FILE_TOO_LARGE" } }, "File exceeds 50 MB limit."],
    [
      { data: { code: "PASSWORD_PROTECTED" } },
      "Password-protected files are not supported.",
    ],
    [
      { errorCode: "PAGE_LIMIT_EXCEEDED" },
      "Presentation exceeds the 100-page limit.",
    ],
    [
      { error: { code: "CONVERSION_TIMEOUT" } },
      "Slide conversion timed out. Please try again.",
    ],
  ])("maps backend error %# to a friendly message", async (uploadError, message) => {
    const { container } = await mountModal({ isTeacher: false, uploadError })
    const alert = container.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain(message)
  })

  it("shows the cached Ready badge and presents a material on click", async () => {
    harness.personalQuery = {
      data: {
        items: [
          {
            materialId: 11,
            title: "Biology Slides",
            deckId: 7,
            deckStatus: "Ready",
            pageCount: 12,
            fileSizeBytes: 2 * 1024 * 1024,
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: () => {},
    }
    const { container, props } = await mountModal({
      isTeacher: true,
      isClassRoom: false,
    })

    expect(container.textContent).toContain("Ready")
    const presentButton = Array.from(
      container.querySelectorAll("button"),
    ).find((button) => button.textContent.trim() === "Present")
    expect(presentButton).toBeTruthy()

    await act(async () => {
      presentButton.click()
    })

    expect(props.onSelectMaterial).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceType: PRESENTATION_SOURCE_TYPE.PERSONAL_MATERIAL,
        materialId: 11,
        deckId: 7,
        title: "Biology Slides",
        pageCount: 12,
      }),
    )
  })

  it("treats numeric deckStatus=2 (Ready) as cached and deckStatus=1 (Processing) as not cached", async () => {
    harness.personalQuery = {
      data: {
        items: [
          {
            materialId: 21,
            title: "Ready Deck",
            deckId: 101,
            deckStatus: 2,
            pageCount: 5,
            fileSizeBytes: 1024 * 1024,
          },
          {
            materialId: 22,
            title: "Processing Deck",
            deckId: 102,
            deckStatus: 1,
            pageCount: 0,
            fileSizeBytes: 1024 * 1024,
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: () => {},
    }
    const { container, props } = await mountModal({
      isTeacher: true,
      isClassRoom: false,
    })

    const rows = Array.from(container.querySelectorAll("li"))
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toContain("Ready")
    expect(rows[1].textContent).not.toContain("Ready")

    await act(async () => {
      rows[0].querySelector("button").click()
    })
    expect(props.onSelectMaterial).toHaveBeenLastCalledWith(
      expect.objectContaining({
        materialId: 21,
        deckId: 101,
        deckReady: true,
        deckStatus: 2,
      }),
    )

    await act(async () => {
      rows[1].querySelector("button").click()
    })
    expect(props.onSelectMaterial).toHaveBeenLastCalledWith(
      expect.objectContaining({
        materialId: 22,
        deckId: null,
        deckReady: false,
        deckStatus: 1,
      }),
    )
  })
})

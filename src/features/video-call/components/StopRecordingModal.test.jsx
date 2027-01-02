// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      rooms: {
        videoCall: {
          recording: {
            stopTitle: "Dừng ghi hình",
            stopDescription:
              "Bản ghi sẽ được lưu tại <strong>Nhà của bạn (My Workspace)</strong>.",
            stopDescriptionClass:
              "Bản ghi sẽ được lưu tại mục <strong>Video bài giảng</strong> của lớp học.",
            continueBtn: "Tiếp tục ghi",
            confirmBtn: "Xác nhận",
          },
        },
      },
    },
  }),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, title, children, footer }) =>
    open ? (
      <div data-testid="modal">
        <h1>{title}</h1>
        <div data-testid="modal-body">{children}</div>
        <div>{footer}</div>
      </div>
    ) : null,
}))

import StopRecordingModal from "./StopRecordingModal"

describe("StopRecordingModal", () => {
  let container
  let root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it("shows My Workspace copy for personal rooms", () => {
    act(() => {
      root.render(
        <StopRecordingModal open={true} onClose={vi.fn()} onConfirm={vi.fn()} />,
      )
    })

    const body = container.querySelector('[data-testid="modal-body"]').textContent
    expect(body).toContain("My Workspace")
    expect(body).not.toContain("Video bài giảng")
  })

  it("shows class Lecture Videos copy for class rooms", () => {
    act(() => {
      root.render(
        <StopRecordingModal
          open={true}
          onClose={vi.fn()}
          onConfirm={vi.fn()}
          isClassRoom={true}
        />,
      )
    })

    const body = container.querySelector('[data-testid="modal-body"]').textContent
    expect(body).toContain("Video bài giảng")
    expect(body).not.toContain("My Workspace")
  })
})

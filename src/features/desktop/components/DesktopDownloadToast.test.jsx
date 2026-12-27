// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      desktop: {
        downloads: {
          title: "Downloads",
          downloading: "Downloading {{percent}}% ({{size}})",
          downloadingUnknown: "Downloading ({{size}})",
          completed: "Download complete",
          cancelled: "Download cancelled",
          failed: "Download failed",
          openFile: "Open file",
          showInFolder: "Show in folder",
          cancel: "Cancel",
          dismiss: "Dismiss",
        },
      },
    },
  }),
}))

import DesktopDownloadToast from "./DesktopDownloadToast"

let mounted = null

const renderToast = async () => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(<DesktopDownloadToast />)
  })
  await act(async () => {})
  return { container, root }
}

afterEach(async () => {
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
  delete window.catspeakDesktop
})

describe("DesktopDownloadToast", () => {
  it("renders null on Web", async () => {
    mounted = await renderToast()
    expect(mounted.container.innerHTML).toBe("")
  })

  it("hydrates from downloads.list(), reacts to onEvent(), passes opaque id only, and hides Open when canOpen is false", async () => {
    let listener = null
    const cancel = vi.fn().mockResolvedValue({ ok: true })
    const open = vi.fn().mockResolvedValue({ ok: true })
    const showInFolder = vi.fn().mockResolvedValue({ ok: true })
    const offEvent = vi.fn()

    window.catspeakDesktop = {
      isDesktop: true,
      downloads: {
        list: vi.fn().mockResolvedValue([
          {
            id: "dl-1",
            filename: "lecture.pdf",
            state: "progressing",
            receivedBytes: 2 * 1024 * 1024,
            totalBytes: 4 * 1024 * 1024,
            percent: 50,
            canOpen: true,
          },
        ]),
        onEvent: (cb) => {
          listener = cb
          return () => offEvent(cb)
        },
        offEvent,
        cancel,
        open,
        showInFolder,
      },
    }

    mounted = await renderToast()
    expect(mounted.container.textContent).toContain("lecture.pdf")
    expect(mounted.container.textContent).toContain("Downloading 50% (2.0 MB)")

    // Cancel active download with opaque id
    const cancelBtn = [...mounted.container.querySelectorAll("button")].find(
      (b) => b.textContent.includes("Cancel"),
    )
    await act(async () => cancelBtn.click())
    expect(cancel).toHaveBeenCalledWith("dl-1")

    // Complete safe PDF -> Open + Show in folder both visible
    await act(async () => {
      listener({
        id: "dl-1",
        filename: "lecture.pdf",
        state: "completed",
        receivedBytes: 4 * 1024 * 1024,
        totalBytes: 4 * 1024 * 1024,
        percent: 100,
        canOpen: true,
      })
    })
    const openBtn = [...mounted.container.querySelectorAll("button")].find(
      (b) => b.textContent.includes("Open file"),
    )
    expect(openBtn).toBeTruthy()
    await act(async () => openBtn.click())
    expect(open).toHaveBeenCalledWith("dl-1")

    // Dangerous executable (`canOpen: false`) -> reveal-only (NO Open button!)
    await act(async () => {
      listener({
        id: "dl-2",
        filename: "installer.exe",
        state: "completed",
        receivedBytes: 1024 * 1024,
        totalBytes: 1024 * 1024,
        percent: 100,
        canOpen: false,
      })
    })
    const cards = [...mounted.container.querySelectorAll("aside > div")]
    const exeCard = cards.find((c) => c.textContent.includes("installer.exe"))
    expect(exeCard).toBeTruthy()
    expect(exeCard.textContent).not.toContain("Open file")
    const revealBtn = [...exeCard.querySelectorAll("button")].find((b) =>
      b.textContent.includes("Show in folder"),
    )
    await act(async () => revealBtn.click())
    expect(showInFolder).toHaveBeenCalledWith("dl-2")
  })

  it("hydrates active downloads from Electron's { ok: true, downloads: [...] } envelope", async () => {
    window.catspeakDesktop = {
      isDesktop: true,
      downloads: {
        list: vi.fn().mockResolvedValue({
          ok: true,
          downloads: [
            {
              id: "dl-env-1",
              filename: "syllabus.pdf",
              state: "progressing",
              receivedBytes: 1024 * 1024,
              totalBytes: 2 * 1024 * 1024,
              percent: 50,
              canOpen: true,
            },
          ],
        }),
        onEvent: () => () => {},
        cancel: vi.fn(),
        open: vi.fn(),
        showInFolder: vi.fn(),
      },
    }

    mounted = await renderToast()
    expect(mounted.container.textContent).toContain("syllabus.pdf")
    expect(mounted.container.textContent).toContain("Downloading 50% (1.0 MB)")
  })
})

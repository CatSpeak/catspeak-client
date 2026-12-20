// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const DAY_MS = 24 * 60 * 60 * 1000

const mocks = vi.hoisted(() => ({
  language: "en",
  t: {
    recordings: {
      list: {
        untitledRecording: "Untitled recording {{date}}",
      },
      player: {
        browserNotSupported: "Your browser does not support the video tag.",
        title: "Recording",
        loadingVideo: "Loading video...",
        videoNotAvailable: "Video file is not available.",
        videoLoadError: "Unable to play this recording.",
        retry: "Retry",
      },
      actions: {
        download: "Download",
        downloadPreparing: "Preparing download…",
        downloadFailed: "Failed to download recording.",
      },
      deleteModal: { cancel: "Cancel" },
      shareModal: {
        title: "Share recording",
        expiryNever: "No expiry",
        expiry7Days: "7 days",
        expiry30Days: "30 days",
        expiryCustom: "Custom",
        recordingTitleLabel: "Recording title",
        recordingTitlePlaceholder: "Enter a title for this recording",
        saveTitle: "Save title",
        publicAccessLabel: "Public link access",
        publicAccessHint: "Anyone with the link can view this recording",
        allowDownloadLabel: "Allow viewers to download",
        allowDownloadHint: "Viewers can save a copy of this recording",
        expiryLabel: "Link expiry",
        customExpiryLabel: "Expiry date and time",
        expiryPastError: "Expiration must be in the future",
        shareLinkLabel: "Share link",
        copyLink: "Copy link",
        regenerateLink: "Regenerate link",
        regenerateHint:
          "Regenerating immediately invalidates the previous link.",
        saveSettings: "Save share settings",
        settingsSaved: "Share settings saved",
        settingsFailed: "Failed to save share settings",
        titleSaved: "Title saved",
        titleTooLong: "Title must be 150 characters or fewer",
        titleSaveFailed: "Failed to save title",
        linkCopied: "Link copied to clipboard",
        copyFailed: "Failed to copy link",
        regenerateSuccess: "New share link generated",
        loadFailed: "Failed to load share settings",
        expiredNotice:
          "This share link has expired. Update the expiry settings to reactivate it.",
      },
      sharedViewer: {
        brandTagline: "Recorded with CatSpeak",
        loading: "Loading recording...",
        unavailableTitle: "Recording unavailable",
        unavailableDescription:
          "This shared recording link is invalid, expired, or no longer available.",
        goHome: "Go to home page",
        durationLabel: "Duration",
        fileSizeLabel: "File size",
        recordedAtLabel: "Recorded at",
        downloadAllowedBadge: "Download allowed",
        viewOnlyBadge: "View only",
        downloadButton: "Download recording",
        downloading: "Preparing download…",
        downloadFailed: "Failed to download recording",
        videoLoadError: "Unable to play this recording.",
        retry: "Retry",
      },
    },
    toggle: { on: "On", off: "Off" },
  },
  routeParams: { token: "shared-token-123" },
  shareSettingsState: { data: null, isLoading: false, isError: false },
  updateTitle: vi.fn(),
  updateShareSettings: vi.fn(),
  regenerateToken: vi.fn(),
  refetchShareSettings: vi.fn(),
  metaState: { data: null, isLoading: false, isError: false },
  streamState: {
    data: null,
    isLoading: false,
    isFetching: false,
    error: null,
  },
  streamRefetch: vi.fn(),
  downloadTrigger: vi.fn(),
  anchorClicks: [],
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({ language: mocks.language, t: mocks.t }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({
    formatDateTime: (value) => (value ? "2026-01-02 10:00" : ""),
  }),
}))

vi.mock("react-hot-toast", () => ({
  default: { success: mocks.toastSuccess, error: mocks.toastError },
}))

vi.mock("framer-motion", () => ({
  motion: {
    span: ({ children }) => <span>{children}</span>,
  },
  AnimatePresence: ({ children }) => <>{children}</>,
}))

vi.mock("@/shared/components/ui/inputs/DateTimePicker", () => ({
  default: ({ id, value, onChange, error, disabled, "aria-label": ariaLabel }) => (
    <input
      id={id}
      data-testid="custom-expiry-picker"
      value={value || ""}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={error ? "true" : undefined}
      onChange={(e) => {
        const val = e.target.value
        if (!val || !val.includes("T")) {
          onChange?.("", "", null)
          return
        }
        const [datePart, timePart] = val.split("T")
        const [y, m, d] = datePart.split("-").map(Number)
        const [hh, min] = timePart.split(":").map(Number)
        onChange?.(datePart, timePart, new Date(y, m - 1, d, hh, min, 0, 0))
      }}
    />
  ),
}))

vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, children, footer }) =>
    open ? (
      <div role="dialog">
        {children}
        {footer}
      </div>
    ) : null,
}))

vi.mock("react-router-dom", () => ({
  useParams: () => mocks.routeParams,
  Link: ({ to, children, ...props }) => (
    <a href={typeof to === "string" ? to : undefined} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("@/store/api/recordingsApi", () => ({
  useGetRecordingShareSettingsQuery: () => ({
    data: mocks.shareSettingsState.data,
    isLoading: mocks.shareSettingsState.isLoading,
    isError: mocks.shareSettingsState.isError,
    refetch: mocks.refetchShareSettings,
  }),
  useUpdateRecordingTitleMutation: () => [
    mocks.updateTitle,
    { isLoading: false },
  ],
  useUpdateRecordingShareSettingsMutation: () => [
    mocks.updateShareSettings,
    { isLoading: false },
  ],
  useRegenerateRecordingShareTokenMutation: () => [
    mocks.regenerateToken,
    { isLoading: false },
  ],
  useGetSharedRecordingQuery: () => ({
    data: mocks.metaState.data,
    isLoading: mocks.metaState.isLoading,
    isError: mocks.metaState.isError,
  }),
  useGetSharedRecordingStreamUrlQuery: () => ({
    data: mocks.streamState.data,
    isLoading: mocks.streamState.isLoading,
    isFetching: mocks.streamState.isFetching,
    error: mocks.streamState.error,
    refetch: mocks.streamRefetch,
  }),
  useLazyGetSharedRecordingDownloadUrlQuery: () => [
    mocks.downloadTrigger,
    { isFetching: false },
  ],
}))

import ShareRecordingModal from "./components/ShareRecordingModal"
import SharedRecordingPage from "./pages/SharedRecordingPage"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(
  window.navigator,
  "clipboard",
)
const originalCreateObjectURLDescriptor = Object.getOwnPropertyDescriptor(
  URL,
  "createObjectURL",
)

let root = null
let container = null
let clipboardWriteText = null
let clickSpy = null
let fetchSpy = null
let createObjectURLSpy = null

const cleanup = () => {
  if (root) {
    act(() => root.unmount())
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
}

const mount = (element) => {
  cleanup()
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(element)
  })
  return container
}

const click = (element) => {
  act(() => {
    element.click()
  })
}

const clickAsync = async (element) => {
  await act(async () => {
    element.click()
    await Promise.resolve()
    await Promise.resolve()
  })
}

const setNativeValue = (element, value) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    "value",
  )
  descriptor.set.call(element, value)
  element.dispatchEvent(new Event("input", { bubbles: true }))
  element.dispatchEvent(new Event("change", { bubbles: true }))
}

const changeInput = (element, value) => {
  act(() => {
    setNativeValue(element, value)
  })
}

const findButton = (rootElement, text) =>
  Array.from(rootElement.querySelectorAll("button")).find(
    (btn) => btn.textContent.trim() === text,
  )

const pad2 = (value) => String(value).padStart(2, "0")

const toLocalInputValue = (date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`

const parseLocalInputValue = (value) => {
  const [datePart, timePart] = value.split("T")
  const [year, month, day] = datePart.split("-").map(Number)
  const [hours, minutes] = timePart.split(":").map(Number)
  return new Date(year, month - 1, day, hours, minutes, 0, 0)
}

const setShareSettings = (overrides = {}) => {
  mocks.shareSettingsState.data = {
    isPublic: false,
    allowDownload: true,
    shareExpiresAt: null,
    shareToken: null,
    ...overrides,
  }
}

const mountShareModal = (settingsOverrides = {}, recordingOverrides = {}) => {
  setShareSettings(settingsOverrides)
  return mount(
    <ShareRecordingModal
      open
      onClose={vi.fn()}
      recording={{
        recordingId: 11,
        title: "Original title",
        meetingId: "meet-11",
        ...recordingOverrides,
      }}
      t={mocks.t}
    />,
  )
}

const resolvedUpdate = (payload = {}) => ({
  unwrap: () => Promise.resolve({ data: payload }),
})

const validRecording = (overrides = {}) => ({
  recordingId: 21,
  title: "Shared Lecture",
  displayName: "",
  meetingId: "meet-21",
  durationSeconds: 125,
  fileSizeBytes: 2097152,
  createdAt: "2026-01-02T03:04:05.000Z",
  allowDownload: true,
  ...overrides,
})

const setSharedSuccess = (recordingOverrides = {}) => {
  mocks.metaState = {
    data: validRecording(recordingOverrides),
    isLoading: false,
    isError: false,
  }
  mocks.streamState = {
    data: { url: "https://stream.example.com/shared-video.mp4?sig=stream" },
    isLoading: false,
    isFetching: false,
    error: null,
  }
}

beforeEach(() => {
  mocks.language = "en"
  mocks.routeParams = { token: "shared-token-123" }
  mocks.shareSettingsState = { data: null, isLoading: false, isError: false }
  mocks.updateTitle.mockReset()
  mocks.updateShareSettings.mockReset()
  mocks.regenerateToken.mockReset()
  mocks.refetchShareSettings.mockReset()
  mocks.metaState = { data: null, isLoading: false, isError: false }
  mocks.streamState = {
    data: null,
    isLoading: false,
    isFetching: false,
    error: null,
  }
  mocks.streamRefetch.mockReset()
  mocks.downloadTrigger.mockReset()
  mocks.anchorClicks.length = 0
  mocks.toastSuccess.mockReset()
  mocks.toastError.mockReset()

  clipboardWriteText = vi.fn(() => Promise.resolve())
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText: clipboardWriteText },
  })

  clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(function captureAnchorClick() {
      mocks.anchorClicks.push({
        href: this.getAttribute("href"),
        download: this.getAttribute("download"),
        rel: this.getAttribute("rel"),
      })
    })
  fetchSpy = vi.fn(() =>
    Promise.reject(new Error("fetch must not be called for downloads")),
  )
  vi.stubGlobal("fetch", fetchSpy)
  createObjectURLSpy = vi.fn(() => {
    throw new Error("URL.createObjectURL must not be called for downloads")
  })
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: createObjectURLSpy,
  })
})

afterEach(() => {
  cleanup()
  clickSpy?.mockRestore()
  clickSpy = null
  vi.unstubAllGlobals()
  if (originalClipboardDescriptor) {
    Object.defineProperty(
      window.navigator,
      "clipboard",
      originalClipboardDescriptor,
    )
  } else {
    delete window.navigator.clipboard
  }
  if (originalCreateObjectURLDescriptor) {
    Object.defineProperty(
      URL,
      "createObjectURL",
      originalCreateObjectURLDescriptor,
    )
  } else {
    delete URL.createObjectURL
  }
  vi.useRealTimers()
  document.body.innerHTML = ""
})

describe("ShareRecordingModal", () => {
  it("hydrates current settings from the server (public, allowDownload, expiry preset, shareToken)", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const now = Date.now()
    const c = mountShareModal({
      isPublic: true,
      allowDownload: false,
      shareExpiresAt: new Date(now + 7 * DAY_MS).toISOString(),
      shareToken: "tok-server",
    })

    expect(c.querySelector("#share-recording-title").value).toBe(
      "Original title",
    )
    expect(c.querySelector("#share-recording-url").value).toBe(
      `${window.location.origin}/shared-recording/tok-server`,
    )

    const publicSwitch = c.querySelector(
      'input[aria-label="Public link access"]',
    )
    const allowDownloadSwitch = c.querySelector(
      'input[aria-label="Allow viewers to download"]',
    )
    expect(publicSwitch.checked).toBe(true)
    expect(allowDownloadSwitch.checked).toBe(false)

    expect(findButton(c, "7 days").getAttribute("aria-pressed")).toBe("true")
    expect(findButton(c, "No expiry").getAttribute("aria-pressed")).toBe(
      "false",
    )
    expect(findButton(c, "30 days").getAttribute("aria-pressed")).toBe("false")
    expect(findButton(c, "Custom").getAttribute("aria-pressed")).toBe("false")
    expect(c.querySelector("#share-recording-custom-expiry")).toBeNull()
    expect(c.querySelector('[role="status"]')).toBeNull()
  })

  it("hydrates a custom shareExpiresAt and shows the expired notice from server state", () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const now = Date.now()
    const customExpiry = new Date(now + 10 * DAY_MS)
    const c = mountShareModal({
      isPublic: true,
      allowDownload: true,
      shareExpiresAt: customExpiry.toISOString(),
      shareToken: "tok-custom",
      isExpired: true,
    })

    expect(findButton(c, "Custom").getAttribute("aria-pressed")).toBe("true")
    const customInput = c.querySelector("#share-recording-custom-expiry")
    expect(customInput).toBeTruthy()
    expect(customInput.value).toBe(toLocalInputValue(customExpiry))
    expect(c.querySelector('[role="status"]').textContent).toContain(
      "This share link has expired. Update the expiry settings to reactivate it.",
    )
  })

  it("toggles public access and allowDownload, then persists the selected expiry preset", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const now = Date.now()
    mocks.updateShareSettings.mockReturnValue(
      resolvedUpdate({ shareToken: "tok-generated" }),
    )
    const c = mountShareModal({
      isPublic: false,
      allowDownload: true,
      shareExpiresAt: null,
      shareToken: null,
    })

    const publicSwitch = c.querySelector(
      'input[aria-label="Public link access"]',
    )
    const allowDownloadSwitch = c.querySelector(
      'input[aria-label="Allow viewers to download"]',
    )
    expect(publicSwitch.checked).toBe(false)
    expect(allowDownloadSwitch.checked).toBe(true)

    click(findButton(c, "30 days"))
    expect(findButton(c, "30 days").getAttribute("aria-pressed")).toBe("true")
    click(allowDownloadSwitch)
    expect(allowDownloadSwitch.checked).toBe(false)

    await clickAsync(publicSwitch)

    expect(publicSwitch.checked).toBe(true)
    expect(mocks.updateShareSettings).toHaveBeenCalledTimes(1)
    expect(mocks.updateShareSettings).toHaveBeenCalledWith({
      recordingId: 11,
      isPublic: true,
      allowDownload: false,
      expiresAt: new Date(now + 30 * DAY_MS).toISOString(),
    })
    expect(c.querySelector("#share-recording-url").value).toBe(
      `${window.location.origin}/shared-recording/tok-generated`,
    )

    mocks.updateShareSettings.mockClear()
    await clickAsync(publicSwitch)
    expect(publicSwitch.checked).toBe(false)
    expect(mocks.updateShareSettings).not.toHaveBeenCalled()
  })

  it("selects never/7d/30d expiry presets and saves computed expiresAt values", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const now = Date.now()
    mocks.updateShareSettings.mockImplementation((args) =>
      resolvedUpdate({ shareToken: "tok-1", ...args }),
    )
    const c = mountShareModal({
      isPublic: true,
      allowDownload: true,
      shareExpiresAt: null,
      shareToken: "tok-1",
    })

    expect(findButton(c, "No expiry").getAttribute("aria-pressed")).toBe("true")

    click(findButton(c, "7 days"))
    expect(findButton(c, "7 days").getAttribute("aria-pressed")).toBe("true")
    await clickAsync(findButton(c, "Save share settings"))
    expect(mocks.updateShareSettings).toHaveBeenLastCalledWith({
      recordingId: 11,
      isPublic: true,
      allowDownload: true,
      expiresAt: new Date(now + 7 * DAY_MS).toISOString(),
    })

    click(findButton(c, "30 days"))
    expect(findButton(c, "30 days").getAttribute("aria-pressed")).toBe("true")
    await clickAsync(findButton(c, "Save share settings"))
    expect(mocks.updateShareSettings).toHaveBeenLastCalledWith({
      recordingId: 11,
      isPublic: true,
      allowDownload: true,
      expiresAt: new Date(now + 30 * DAY_MS).toISOString(),
    })

    click(findButton(c, "No expiry"))
    expect(findButton(c, "No expiry").getAttribute("aria-pressed")).toBe("true")
    await clickAsync(findButton(c, "Save share settings"))
    expect(mocks.updateShareSettings).toHaveBeenLastCalledWith({
      recordingId: 11,
      isPublic: true,
      allowDownload: true,
      expiresAt: null,
    })
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Share settings saved")
  })

  it("rejects a past custom expiry and saves a valid custom expiry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    const now = Date.now()
    mocks.updateShareSettings.mockImplementation((args) =>
      resolvedUpdate({ shareToken: "tok-1", ...args }),
    )
    const c = mountShareModal({
      isPublic: true,
      allowDownload: true,
      shareExpiresAt: null,
      shareToken: "tok-1",
    })

    click(findButton(c, "Custom"))
    expect(findButton(c, "Custom").getAttribute("aria-pressed")).toBe("true")
    const customInput = c.querySelector("#share-recording-custom-expiry")
    expect(customInput).toBeTruthy()

    const pastValue = toLocalInputValue(new Date(now - DAY_MS))
    changeInput(customInput, pastValue)
    await clickAsync(findButton(c, "Save share settings"))

    expect(mocks.updateShareSettings).not.toHaveBeenCalled()
    expect(customInput.getAttribute("aria-invalid")).toBe("true")
    const alert = c.querySelector('[role="alert"]')
    expect(alert).toBeTruthy()
    expect(alert.textContent).toContain("Expiration must be in the future")
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Expiration must be in the future",
    )

    const futureValue = toLocalInputValue(new Date(now + 10 * DAY_MS))
    changeInput(customInput, futureValue)
    await clickAsync(findButton(c, "Save share settings"))

    expect(mocks.updateShareSettings).toHaveBeenCalledTimes(1)
    expect(mocks.updateShareSettings).toHaveBeenCalledWith({
      recordingId: 11,
      isPublic: true,
      allowDownload: true,
      expiresAt: parseLocalInputValue(futureValue).toISOString(),
    })
    expect(c.querySelector('[role="alert"]')).toBeNull()
  })

  it("edits the title inline (<= 150 chars), copies the link, and regenerates the token", async () => {
    mocks.updateTitle.mockReturnValue(resolvedUpdate({}))
    mocks.regenerateToken.mockReturnValue(
      resolvedUpdate({ shareToken: "tok-regenerated" }),
    )
    const c = mountShareModal({
      isPublic: true,
      allowDownload: true,
      shareExpiresAt: null,
      shareToken: "tok-old",
    })

    const titleInput = c.querySelector("#share-recording-title")
    expect(titleInput.value).toBe("Original title")

    changeInput(titleInput, "  New Title  ")
    await clickAsync(findButton(c, "Save title"))
    expect(mocks.updateTitle).toHaveBeenCalledWith({
      recordingId: 11,
      title: "New Title",
    })
    expect(titleInput.value).toBe("New Title")
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Title saved")

    mocks.updateTitle.mockClear()
    changeInput(titleInput, "a".repeat(151))
    await clickAsync(findButton(c, "Save title"))
    expect(mocks.updateTitle).not.toHaveBeenCalled()
    expect(titleInput.getAttribute("aria-invalid")).toBe("true")
    expect(c.querySelector('[role="alert"]').textContent).toContain(
      "Title must be 150 characters or fewer",
    )
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Title must be 150 characters or fewer",
    )

    const maxTitle = "b".repeat(150)
    changeInput(titleInput, maxTitle)
    await clickAsync(findButton(c, "Save title"))
    expect(mocks.updateTitle).toHaveBeenCalledWith({
      recordingId: 11,
      title: maxTitle,
    })
    expect(c.querySelector('[role="alert"]')).toBeNull()

    await clickAsync(findButton(c, "Copy link"))
    expect(clipboardWriteText).toHaveBeenCalledWith(
      `${window.location.origin}/shared-recording/tok-old`,
    )
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Link copied to clipboard",
    )

    await clickAsync(findButton(c, "Regenerate link"))
    expect(mocks.regenerateToken).toHaveBeenCalledWith(11)
    expect(c.querySelector("#share-recording-url").value).toBe(
      `${window.location.origin}/shared-recording/tok-regenerated`,
    )
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "New share link generated",
    )
  })
})

describe("SharedRecordingPage", () => {
  it("renders a valid shared recording with allowDownload=true, Download button, and no nodownload restriction", async () => {
    setSharedSuccess({ allowDownload: true })
    mocks.downloadTrigger.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          data: {
            url: "https://cdn.example.com/shared/shared-21.mp4?X-Amz-Signature=dl",
            fileName: "shared-21.mp4",
          },
        }),
    })

    const c = mount(<SharedRecordingPage />)
    const video = c.querySelector("video")
    expect(video).toBeTruthy()
    expect(video.getAttribute("src")).toBe(
      "https://stream.example.com/shared-video.mp4?sig=stream",
    )
    expect(video.getAttribute("preload")).toBe("metadata")
    expect(video.hasAttribute("controlsList")).toBe(false)
    expect(video.getAttribute("controlsList")).toBeNull()
    expect(c.querySelector("h1")?.textContent).toBe("Shared Lecture")
    expect(c.textContent).toContain("Download allowed")
    expect(c.textContent).not.toContain("View only")

    const downloadBtn = Array.from(c.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Download recording",
    )
    expect(downloadBtn).toBeTruthy()

    await clickAsync(downloadBtn)

    expect(mocks.downloadTrigger).toHaveBeenCalledWith("shared-token-123")
    expect(mocks.anchorClicks).toEqual([
      {
        href: "https://cdn.example.com/shared/shared-21.mp4?X-Amz-Signature=dl",
        download: "shared-21.mp4",
        rel: "noopener noreferrer",
      },
    ])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(createObjectURLSpy).not.toHaveBeenCalled()
  })

  it("renders allowDownload=false without a Download button and sets controlsList=nodownload", () => {
    setSharedSuccess({ allowDownload: false })

    const c = mount(<SharedRecordingPage />)
    const video = c.querySelector("video")
    expect(video).toBeTruthy()
    expect(video.getAttribute("preload")).toBe("metadata")
    expect(video.getAttribute("controlsList")).toBe("nodownload")
    expect(c.textContent).toContain("View only")
    expect(c.textContent).not.toContain("Download allowed")
    expect(
      Array.from(c.querySelectorAll("button")).some((btn) =>
        btn.textContent.includes("Download recording"),
      ),
    ).toBe(false)
  })

  it("renders the uniform unavailable state on metadata error without leaking raw errors", () => {
    mocks.metaState = { data: undefined, isLoading: false, isError: true }

    const c = mount(<SharedRecordingPage />)

    expect(c.querySelector("video")).toBeNull()
    expect(c.textContent).toContain("Recording unavailable")
    expect(c.textContent).toContain(
      "This shared recording link is invalid, expired, or no longer available.",
    )
    expect(c.textContent).not.toMatch(/404|500|Internal Server Error/)
    expect(c.querySelector('a[href="/"]')).toBeTruthy()
  })

  it("renders the uniform unavailable state when the stream endpoint returns 404", () => {
    mocks.metaState = {
      data: validRecording({ allowDownload: true }),
      isLoading: false,
      isError: false,
    }
    mocks.streamState = {
      data: null,
      isLoading: false,
      isFetching: false,
      error: {
        status: 404,
        data: { message: "Share link revoked: secret-token" },
      },
    }

    const c = mount(<SharedRecordingPage />)

    expect(c.querySelector("video")).toBeNull()
    expect(c.textContent).toContain("Recording unavailable")
    expect(c.textContent).toContain(
      "This shared recording link is invalid, expired, or no longer available.",
    )
    expect(c.textContent).not.toContain("Share link revoked")
    expect(c.textContent).not.toContain("secret-token")
  })

  it("renders the uniform unavailable state when metadata or token is missing", () => {
    mocks.metaState = { data: null, isLoading: false, isError: false }
    let c = mount(<SharedRecordingPage />)
    expect(c.querySelector("video")).toBeNull()
    expect(c.textContent).toContain("Recording unavailable")
    expect(c.textContent).toContain(
      "This shared recording link is invalid, expired, or no longer available.",
    )

    mocks.routeParams = {}
    c = mount(<SharedRecordingPage />)
    expect(c.querySelector("video")).toBeNull()
    expect(c.textContent).toContain("Recording unavailable")
  })
})

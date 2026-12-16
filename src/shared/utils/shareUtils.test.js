// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { toast } from "react-hot-toast"

vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import { copyRoomLink, copyShareLink, resolveRoomShareUrl } from "./shareUtils"

it("shows copy feedback based on the clipboard result", async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Denied"))
  vi.stubGlobal("navigator", { clipboard: { writeText } })
  try {
    const url = "/explore-courses?type=courses"
    await expect(copyShareLink({ url })).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith(new URL(url, window.location.origin).href)
    expect(toast.success).toHaveBeenCalledWith("Link copied!")

    await expect(copyShareLink({ url })).resolves.toBe(false)
    expect(toast.error).toHaveBeenCalledWith("Failed to copy link")
  } finally {
    vi.unstubAllGlobals()
  }
})

const baseRoom = {
  id: 42,
  name: "Private room",
  privacy: "Private",
  hasPassword: true,
  password: "plaintext-secret",
  creatorId: 9,
}

const parseShareUrl = (value) => {
  const url = new URL(value)
  url.searchParams.delete("ver")
  return url
}

describe("RC-08: signed invite link sharing", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("puts the signed invite token on a private room link and never leaks the password", () => {
    const url = parseShareUrl(
      resolveRoomShareUrl({
        baseUrl: "https://app.catspeak.test/vi/meet/42?web=1",
        room: baseRoom,
        inviteToken: "signed token",
      }),
    )

    expect(url.pathname).toBe("/vi/meet/42")
    expect(url.searchParams.get("invite")).toBe("signed token")
    expect(url.searchParams.get("pwd")).toBeNull()
  })

  it("keeps a private room link clean when there is no invite token", () => {
    const url = parseShareUrl(
      resolveRoomShareUrl({
        baseUrl: "https://app.catspeak.test/vi/meet/42",
        room: baseRoom,
      }),
    )

    expect(url.searchParams.get("invite")).toBeNull()
    expect(url.searchParams.get("pwd")).toBeNull()
  })

  it("keeps the legacy pwd parameter for non-private password rooms", () => {
    const url = parseShareUrl(
      resolveRoomShareUrl({
        baseUrl: "https://app.catspeak.test/vi/meet/7",
        room: { ...baseRoom, privacy: "Public", id: 7 },
      }),
    )

    expect(url.searchParams.get("pwd")).toBe("plaintext-secret")
  })

  it("requests a signed token for the host and copies /meet/{id}?invite=", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    const requestInviteLink = vi.fn().mockResolvedValue({ inviteToken: "tok" })

    const copied = await copyRoomLink({
      baseUrl: "https://app.catspeak.test/vi/meet/42",
      room: baseRoom,
      isHost: true,
      requestInviteLink,
    })

    expect(copied).toBe(true)
    expect(requestInviteLink).toHaveBeenCalledWith(42)
    expect(writeText).toHaveBeenCalledTimes(1)
    const url = parseShareUrl(writeText.mock.calls[0][0])
    expect(url.pathname).toBe("/vi/meet/42")
    expect(url.searchParams.get("invite")).toBe("tok")
  })

  it("does not call the invite endpoint for a non-host and copies a clean link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { clipboard: { writeText } })
    const requestInviteLink = vi.fn()

    const copied = await copyRoomLink({
      baseUrl: "https://app.catspeak.test/vi/meet/42",
      room: baseRoom,
      isHost: false,
      requestInviteLink,
    })

    expect(copied).toBe(true)
    expect(requestInviteLink).not.toHaveBeenCalled()
    const url = parseShareUrl(writeText.mock.calls[0][0])
    expect(url.searchParams.get("invite")).toBeNull()
    expect(url.searchParams.get("pwd")).toBeNull()
  })
})

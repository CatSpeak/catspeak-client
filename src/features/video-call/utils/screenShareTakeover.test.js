import { describe, expect, it } from "vitest"
import viRooms from "@/shared/i18n/locales/vi/components/rooms"
import enRooms from "@/shared/i18n/locales/en/components/rooms"
import jaRooms from "@/shared/i18n/locales/ja/components/rooms"
import zhRooms from "@/shared/i18n/locales/zh/components/rooms"
import {
  formatScreenShareTakeoverMessage,
  resolvePresenterDisplayName,
} from "./screenShareTakeover"

describe("formatScreenShareTakeoverMessage", () => {
  it.each([
    ["vi", viRooms.videoCall.screenShare.takeoverMessage],
    ["en", enRooms.videoCall.screenShare.takeoverMessage],
    ["ja", jaRooms.videoCall.screenShare.takeoverMessage],
    ["zh", zhRooms.videoCall.screenShare.takeoverMessage],
  ])(
    "replaces every {{name}} placeholder in %s takeoverMessage without leaving raw tokens",
    (_locale, template) => {
      const name = "Nghiep Nguyen Thanh"
      const message = formatScreenShareTakeoverMessage(template, name)

      expect(message).not.toContain("{{name}}")
      expect(message.split(name).length - 1).toBe(2)
    },
  )

  it("matches the exact Vietnamese confirmation text with both presenter names filled", () => {
    const message = formatScreenShareTakeoverMessage(
      viRooms.videoCall.screenShare.takeoverMessage,
      "Nghiep Nguyen Thanh",
    )

    expect(message).toBe(
      "Nghiep Nguyen Thanh đang chia sẻ màn hình. Bắt đầu chia sẻ màn hình mới sẽ dừng phần trình bày của Nghiep Nguyen Thanh.",
    )
  })

  it("treats special $ replacement sequences in presenter names literally", () => {
    const name = "Minh $& $1 $$"
    const message = formatScreenShareTakeoverMessage(
      viRooms.videoCall.screenShare.takeoverMessage,
      name,
    )

    expect(message).toBe(
      "Minh $& $1 $$ đang chia sẻ màn hình. Bắt đầu chia sẻ màn hình mới sẽ dừng phần trình bày của Minh $& $1 $$.",
    )
  })

  it("falls back cleanly when template or presenterDisplayName is missing/blank", () => {
    expect(formatScreenShareTakeoverMessage(undefined, "Quang")).toBe(
      "Quang đang chia sẻ màn hình. Bắt đầu chia sẻ màn hình mới sẽ dừng phần trình bày của Quang.",
    )
    expect(
      formatScreenShareTakeoverMessage(
        viRooms.videoCall.screenShare.takeoverMessage,
        "   ",
      ),
    ).toBe(
      "Participant đang chia sẻ màn hình. Bắt đầu chia sẻ màn hình mới sẽ dừng phần trình bày của Participant.",
    )
  })
})

describe("resolvePresenterDisplayName", () => {
  it("prefers trimmed participant name, falls back to metadata fullName/name, identity, then Participant", () => {
    expect(
      resolvePresenterDisplayName({
        name: "  Nghiep Nguyen Thanh  ",
        identity: "42",
      }),
    ).toBe("Nghiep Nguyen Thanh")

    expect(
      resolvePresenterDisplayName({
        name: "   ",
        metadata: JSON.stringify({ fullName: "Nguyen Van A" }),
        identity: "42",
      }),
    ).toBe("Nguyen Van A")

    expect(resolvePresenterDisplayName({ name: "", identity: "user_42" })).toBe(
      "user_42",
    )

    expect(resolvePresenterDisplayName(null)).toBe("Participant")
  })
})

import { describe, expect, it } from "vitest"
import { getAvatarImageSources } from "./avatarImageSources"

describe("getAvatarImageSources", () => {
  it("provides responsive sizes for Google avatar thumbnails", () => {
    const sources = getAvatarImageSources(
      "https://lh3.googleusercontent.com/a/user-avatar=s96-c",
    )

    expect(sources.src).toBe(
      "https://lh3.googleusercontent.com/a/user-avatar=s512-c",
    )
    expect(sources.srcSet).toBe(
      "https://lh3.googleusercontent.com/a/user-avatar=s256-c 256w, " +
        "https://lh3.googleusercontent.com/a/user-avatar=s512-c 512w, " +
        "https://lh3.googleusercontent.com/a/user-avatar=s768-c 768w",
    )
  })

  it("leaves non-Google and non-sized avatar URLs unchanged", () => {
    const avatarUrl = "https://cdn.example.com/avatar.jpg"

    expect(getAvatarImageSources(avatarUrl)).toEqual({
      src: avatarUrl,
      srcSet: undefined,
    })
    expect(
      getAvatarImageSources("https://lh3.googleusercontent.com/a/avatar"),
    ).toEqual({
      src: "https://lh3.googleusercontent.com/a/avatar",
      srcSet: undefined,
    })
  })
})

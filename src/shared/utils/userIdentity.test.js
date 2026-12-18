import { describe, it, expect } from "vitest"
import {
  getUserDisplayName,
  getUserHandle,
  getUserAvatarUrl,
  getDtoAvatarUrl,
  getDtoDisplayName,
} from "./userIdentity"

describe("userIdentity", () => {
  it("resolves fullName before username and fallback", () => {
    expect(getUserDisplayName({ fullName: "Minh Anh", username: "minhanh" })).toBe("Minh Anh")
    expect(getUserDisplayName({ fullName: "  ", username: "minhanh" })).toBe("minhanh")
    expect(getUserDisplayName({ username: "minhanh" })).toBe("minhanh")
    expect(getUserDisplayName({}, "User")).toBe("User")
    expect(getUserDisplayName(null, "User")).toBe("User")
  })

  it("ignores nickname when resolving display name", () => {
    expect(getUserDisplayName({ nickname: "Meo", fullName: "Minh Anh", username: "minhanh" })).toBe("Minh Anh")
    expect(getUserDisplayName({ nickname: "Meo", username: "minhanh" })).toBe("minhanh")
  })

  it("resolves handle from username", () => {
    expect(getUserHandle({ username: "minhanh" })).toBe("minhanh")
    expect(getUserHandle({ fullName: "Minh Anh" })).toBe("")
  })

  it("resolves canonical avatarImageUrl only for user objects", () => {
    expect(getUserAvatarUrl({ avatarImageUrl: "avatars/a.jpg", avatarUrl: "avatars/b.jpg" })).toBe("avatars/a.jpg")
    expect(getUserAvatarUrl({ avatarUrl: "avatars/b.jpg" })).toBeNull()
    expect(getUserAvatarUrl(null)).toBeNull()
  })

  it("normalizes DTO avatar preferring avatarImageUrl then avatarUrl then avatar", () => {
    expect(getDtoAvatarUrl({ avatarImageUrl: "a.jpg", avatarUrl: "b.jpg", avatar: "c.jpg" })).toBe("a.jpg")
    expect(getDtoAvatarUrl({ avatarUrl: "b.jpg", avatar: "c.jpg" })).toBe("b.jpg")
    expect(getDtoAvatarUrl({ avatar: "c.jpg" })).toBe("c.jpg")
    expect(getDtoAvatarUrl({})).toBeNull()
  })

  it("normalizes DTO display name preferring fullName then name then username", () => {
    expect(getDtoDisplayName({ fullName: "A", name: "B", username: "C" })).toBe("A")
    expect(getDtoDisplayName({ name: "B", username: "C" })).toBe("B")
    expect(getDtoDisplayName({ username: "C" })).toBe("C")
    expect(getDtoDisplayName({}, "Guest")).toBe("Guest")
  })
})

import { describe, expect, it } from "vitest"
import { canViewSpeakingTimeBalance } from "./roomTypeHelpers"

describe("canViewSpeakingTimeBalance (F15)", () => {
  it("allows the host, teachers and admins", () => {
    expect(canViewSpeakingTimeBalance(null, true)).toBe(true)
    expect(canViewSpeakingTimeBalance({ isTeacher: true })).toBe(true)
    expect(canViewSpeakingTimeBalance({ accountType: "Teacher" })).toBe(true)
    expect(canViewSpeakingTimeBalance({ roleName: "Admin" })).toBe(true)
    expect(canViewSpeakingTimeBalance({ roleId: 1 })).toBe(true)
  })

  it("blocks students (UserProfileDto has no roleId)", () => {
    expect(canViewSpeakingTimeBalance({ isTeacher: false })).toBe(false)
    expect(canViewSpeakingTimeBalance({ accountType: "Student", role: "User" })).toBe(
      false,
    )
    expect(canViewSpeakingTimeBalance(null, false)).toBe(false)
  })
})

// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"
import SocialProfileHeader from "./SocialProfileHeader"

vi.mock("../../../store/api/social/friendshipApi", () => ({
  useGetConnectionStatusQuery: () => ({ data: { isFollowing: true } }),
  useFollowUserMutation: () => [vi.fn(), { isLoading: false }],
  useUnfollowUserMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("../hooks/useFriendActions", () => ({
  useFriendActions: () => ({ handleStartChat: vi.fn() }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: false }),
}))

vi.mock("@/shared/components/ui/buttons/RequestButton", () => ({
  default: () => <button type="button">Unfriend</button>,
}))

vi.mock("@/store/api/userApi", () => ({
  useUpdateAvatarMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateCoverMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => ({}),
}))

const enT = {
  profile: {
    social: {
      follow: "Follow",
      following: "Following",
      unfollow: "Unfollow",
      unfriend: "Unfriend",
      message: "Message",
    },
    instructor: {
      viewPublicPage: "View teacher page",
      addIntroPrompt: "Add an introduction to your teacher profile",
    },
    tabs: { friends: "friends" },
    friends: { subTabs: { followers: "followers" } },
    bio: { collapse: "Show less", expand: "Show more" },
  },
}

const renderHeader = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <SocialProfileHeader
        profile={{
          fullName: "Jane Student",
          username: "jane",
          isTeacher: false,
        }}
        t={enT}
        targetAccountId={2}
        isOwnProfile={false}
        {...props}
      />
    </MemoryRouter>,
  )

describe("SocialProfileHeader mobile actions and i18n", () => {
  it("renders English action labels", () => {
    const html = renderHeader()

    expect(html).toContain("Following")
    expect(html).toContain("Message")
    expect(html).not.toContain("Nhắn tin")
  })

  it("allows the action buttons to wrap on narrow screens", () => {
    const html = renderHeader()

    expect(html).toContain("flex flex-wrap items-center gap-2 w-full md:w-auto")
    expect(html).toContain("min-w-fit max-[425px]:flex-1")
    expect(html).toContain("flex items-center gap-2 w-full md:w-auto justify-start md:justify-end")
  })

  it("localizes the teacher intro prompt", () => {
    const html = renderHeader({
      isOwnProfile: true,
      profile: {
        fullName: "Jane Teacher",
        username: "jane-teacher",
        isTeacher: true,
        introduction: "",
      },
    })

    expect(html).toContain("Add an introduction to your teacher profile")
  })
})

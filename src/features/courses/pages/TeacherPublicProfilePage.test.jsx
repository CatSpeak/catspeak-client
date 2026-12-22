// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TeacherPublicProfilePage from "./TeacherPublicProfilePage"
import { resolveTeacherProfileTab } from "../components/teacher-profile/TeacherProfileView"

const mocks = vi.hoisted(() => ({
  teacher: null,
  competency: null,
  competencyQueryCalls: [],
  params: new URLSearchParams(),
  setSearchParams: vi.fn(),
  auth: { user: null, isAuthenticated: false },
  reviews: null,
  courses: null,
  friends: [],
}))

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useParams: () => ({ slugOrId: "cat-speak-474" }),
  useLocation: () => ({ pathname: "/explore/teachers/cat-speak-474" }),
  useSearchParams: () => [mocks.params, mocks.setSearchParams],
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
  useSelector: () => ({ accountId: 999 }),
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => mocks.auth,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "vi",
    t: {
      profile: {
        personalInfo: { cancel: "Hủy", save: "Lưu" },
        teacherProfile: {
          verifiedBadge: "Giảng viên được xác minh bởi Cat Speak",
          settingsButton: "Cài đặt hồ sơ GV",
          nationality: "Quốc tịch",
          studentsInRoom: "{{enrolled}}/{{capacity}} học viên",
          remainingSlots: "Còn {{remaining}}/{{capacity}} chỗ",
          roomSize: "Sĩ số phòng",
          level: "Trình độ",
          enrollmentDeadline: "Hạn tuyển sinh",
          format: "Hình thức",
          onlineFormat: "Trực tuyến trên CatSpeak",
          stats: {
            students: "Tổng số học viên",
            classes: "Tổng lớp học",
            experience: "Kinh nghiệm giảng dạy",
            rating: "Rating trung bình",
            enrolling: "Lớp đang tuyển sinh",
          },
          tabs: {
            overview: "Tổng quan",
            home: "Nhà",
            courses: "Khoá học",
            friends: "Bạn bè",
          },
          about: "Giới thiệu",
          readMore: "Xem thêm",
          collapse: "Thu gọn",
          viewCompetency: "Xem hồ sơ năng lực chi tiết",
          collapseCompetency: "Thu gọn hồ sơ năng lực",
          noCompetency: "Chưa cập nhật hồ sơ năng lực chi tiết.",
          editBio: "Chỉnh sửa giới thiệu",
          introVideo: "Video giới thiệu",
          noVideo: "Chưa có video giới thiệu",
          enrollingClasses: "Lớp học đang tuyển sinh",
          viewDetail: "Xem chi tiết",
          enrollNow: "Đăng kí ngay",
          reviewsTitle: "Đánh giá",
          allTags: "Tất cả",
          viewAllReviews: "Xem tất cả đánh giá",
          openCourses: "Khóa học đang mở",
          completedCourses: "Khóa học đã hoàn thành",
          searchFriends: "Tìm kiếm tên người dùng",
          mutualFriends: "{{count}} bạn chung",
          roles: { all: "Giảng viên và học viên", teacher: "Giảng viên", student: "Học viên" },
        },
        friends: {
          subTabs: { all: "Tất cả", following: "Đang theo dõi", followers: "Người theo dõi" },
        },
        trustScore: {
          title: "Trust Score",
          tiers: { excellent: "Xuất sắc", good: "Tốt", fair: "Khá", standard: "Tiêu chuẩn" },
          criteria: {
            identityVerification: "Xác minh danh tính",
            credentialsExpertise: "Bằng cấp & Chuyên môn",
            teachingExperience: "Kinh nghiệm giảng dạy",
            teachingEffectiveness: "Hiệu quả giảng dạy",
            conductReliability: "Tác phong & Độ tin cậy",
          },
        },
      },
      courses: {
        follow: "Theo dõi",
        following: "Đang theo dõi",
        teacherReviewTags: {},
      },
    },
  }),
}))

vi.mock("@/store/api/exploreTeachersApi", () => ({
  useGetExploreTeacherDetailQuery: () => ({
    data: mocks.teacher,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useGetExploreTeacherCompetencyQuery: (slugOrId, options) => {
    mocks.competencyQueryCalls.push({ slugOrId, options })
    return {
      data: options?.skip ? undefined : mocks.competency,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
  },
  useGetExploreTeacherReviewsQuery: () => ({
    data: mocks.reviews,
    isLoading: false,
  }),
  useGetExploreTeacherCoursesQuery: () => ({
    data: mocks.courses,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useToggleTeacherReviewLikeMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/social/friendshipApi", () => ({
  useGetConnectionStatusQuery: () => ({ data: null }),
  useFollowUserMutation: () => [vi.fn(), { isLoading: false }],
  useUnfollowUserMutation: () => [vi.fn(), { isLoading: false }],
  useGetFriendshipCountsQuery: () => ({
    data: { friends: 4, following: 2, followers: 1 },
  }),
  useGetFriendsQuery: () => ({ data: { data: mocks.friends, total: 1 }, isLoading: false, isFetching: false }),
  useGetFollowersQuery: () => ({ data: { data: [], total: 0 }, isLoading: false, isFetching: false }),
  useGetFollowingQuery: () => ({ data: { data: [], total: 0 }, isLoading: false, isFetching: false }),
  useGetPendingFriendRequestsQuery: () => ({ data: { data: [], total: 0 }, isLoading: false }),
  useSendFriendRequestMutation: () => [vi.fn(), { isLoading: false }],
  useRespondFriendRequestMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteFriendshipMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/social/conversationsApi", () => ({
  useCreatePrivateConversationMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/userApi", () => ({
  useUpdateAvatarMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateCoverMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateInstructorIntroductionMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/slices/messageWidgetSlice", async (importOriginal) => ({
  ...(await importOriginal()),
  openWidget: vi.fn(),
  closeWidget: vi.fn(),
}))

vi.mock("@/features/profile/components/ProfileHomeTab", () => ({
  default: () => <div data-testid="home-tab" />,
}))
vi.mock("@/features/profile/components/ProfileMaterialsTab", () => ({
  default: () => <div data-testid="materials-tab" />,
}))
vi.mock("@/features/profile/components/CompletedClass", () => ({
  default: () => <div data-testid="completed-classes" />,
}))
vi.mock("../components/TeacherClassesModal", () => ({ default: () => null }))
vi.mock("../components/TeacherReportModal", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/ConfirmationModal", () => ({ default: () => null }))
vi.mock("@/shared/components/ui/Modal", () => ({
  default: ({ open, isOpen, title, children }) =>
    (open ?? isOpen) ? (
      <div>
        {title}
        {children}
      </div>
    ) : null,
}))
vi.mock("@/shared/components/ui/Popover", () => ({
  default: ({ trigger, content }) => (
    <div>
      {trigger}
      <div>{typeof content === "function" ? content(() => {}) : content}</div>
    </div>
  ),
}))

const renderPage = () =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={["/explore/teachers/cat-speak-474"]}>
      <TeacherPublicProfilePage />
    </MemoryRouter>,
  )

describe("Teacher Profile 4-tab (User View & Owner View)", () => {
  beforeEach(() => {
    mocks.params = new URLSearchParams()
    mocks.setSearchParams.mockClear()
    mocks.competency = null
    mocks.competencyQueryCalls = []
    mocks.auth = { user: null, isAuthenticated: false }
    mocks.reviews = {
      data: [],
      tagCounts: { PATIENT: 2 },
      rating: 4.8,
      reviewCount: 6,
      starDistribution: { 5: 4, 4: 2, 3: 0, 2: 0, 1: 0 },
    }
    mocks.courses = { openCourses: [], completedCourses: [] }
    mocks.friends = []
    mocks.teacher = {
      accountId: 474,
      fullName: "Cat Speak 474",
      isVerified: false,
      rating: 0,
      reviewCount: 0,
      studentCount: 12,
      totalClassCount: 7,
      yearsOfExperience: 4,
      openEnrollmentClassCount: 2,
      trustScore: {
        status: "PUBLISHED",
        score: 92,
        tier: "EXCELLENT",
        criteriaCodes: [
          "QUALIFICATION_EXPERTISE",
          "TEACHING_PERFORMANCE",
          "RELIABILITY_PROFESSIONALISM",
        ],
      },
      languagesTeach: [{ language: "English", level: "B2" }],
      school: "ĐH Ngoại ngữ",
      country: "vietnam",
      introduction: "Xin chào, tôi là giảng viên.",
      activeClasses: [],
      featuredReviews: [],
      starDistribution: {},
      tagCounts: {},
    }
  })

  it("renders the 4 tabs and 5 read-only stats", () => {
    const html = renderPage()

    for (const label of ["Tổng quan", "Nhà", "Khoá học", "Bạn bè"]) {
      expect(html).toContain(label)
    }
    for (const label of [
      "Tổng số học viên",
      "Tổng lớp học",
      "Kinh nghiệm giảng dạy",
      "Rating trung bình",
      "Lớp đang tuyển sinh",
    ]) {
      expect(html).toContain(label)
    }
    expect(html).toContain("Việt Nam")
    expect(html).not.toContain("Từ Vietnam")
  })

  it("shows — instead of 0 for rating when there are no reviews", () => {
    const html = renderPage()
    expect(html).toContain(">—<")
    expect(html).not.toContain(">0.0<")
  })

  it("shows the verification pill only for verified teachers", () => {
    expect(renderPage()).not.toContain("Giảng viên được xác minh bởi Cat Speak")

    mocks.teacher = { ...mocks.teacher, isVerified: true }
    expect(renderPage()).toContain("Giảng viên được xác minh bởi Cat Speak")
  })

  it("exposes the Trust Score badge with score/tier popover data", () => {
    const html = renderPage()
    expect(html).toContain('aria-label="Trust Score: 92/100, tier: Xuất sắc"')
    expect(html).toContain("92/100")
    expect(html).toContain("92")
    expect(html).toContain("Xuất sắc")
  })

  it("renders the Courses tab with user CTA routing", () => {
    mocks.params = new URLSearchParams("tab=courses")
    mocks.courses = {
      openCourses: [
        {
          courseId: 11,
          name: "IELTS Foundation",
          language: "ENGLISH",
          hasEnrollableClass: true,
          enrollableClassCount: 1,
          firstEnrollableClassId: 501,
          totalUniqueStudents: 3,
          studentAvatars: [],
        },
        {
          courseId: 12,
          name: "IELTS Advanced",
          language: "ENGLISH",
          hasEnrollableClass: true,
          enrollableClassCount: 2,
          firstEnrollableClassId: 601,
          totalUniqueStudents: 0,
          studentAvatars: [],
        },
      ],
      completedCourses: [
        {
          courseId: 13,
          name: "Completed Course",
          language: "ENGLISH",
          isPubliclyViewable: false,
          totalUniqueStudents: 0,
          studentAvatars: [],
        },
      ],
    }

    const html = renderPage()

    expect(html).toContain("Khóa học đang mở")
    expect(html).toContain("Khóa học đã hoàn thành")
    expect(html).toContain('data-testid="completed-classes"')
    expect(html).toContain("/explore-courses/class/501/checkout")
    expect(html).toContain("/explore-courses/details/12")
    expect(html).toContain("disabled")
  })

  it("renders the Friends tab with mutual friends for signed-in viewers", () => {
    mocks.params = new URLSearchParams("tab=friends")
    mocks.auth = { user: { accountId: 999 }, isAuthenticated: true }
    mocks.friends = [
      {
        accountId: 700,
        fullName: "Nguyễn Minh Anh",
        username: "nma",
        isTeacher: false,
        mutualFriendsCount: 3,
        coverImageUrl: "https://cdn/cover.jpg",
      },
    ]

    const html = renderPage()
    expect(html).toContain("Nguyễn Minh Anh")
    expect(html).toContain("3 bạn chung")
    expect(html).toContain("Tìm kiếm tên người dùng")
  })

  it("shows Teacher Owner controls when the viewer owns the account", () => {
    mocks.auth = { user: { accountId: 474 }, isAuthenticated: true }

    const html = renderPage()
    expect(html).toContain("Cài đặt hồ sơ GV")
    expect(html).toContain("Chỉnh sửa giới thiệu")
  })

  it("treats dual-account Teacher owner as own profile via sourceAccountId", () => {
    mocks.auth = {
      user: { accountId: 900, sourceAccountId: 474, accountType: "Teacher" },
      isAuthenticated: true,
    }

    const html = renderPage()
    expect(html).toContain("Cài đặt hồ sơ GV")
    expect(html).toContain("Chỉnh sửa giới thiệu")
  })

  it("renders inline language chips, headline, nationality, and Figma enrolling class layout", () => {
    mocks.teacher = {
      ...mocks.teacher,
      headline: "Giảng viên Ngôn ngữ Anh",
      activeClasses: [
        {
          classId: 88,
          className: "Tiếng Anh sơ cấp",
          price: 900000,
          capacity: 20,
          enrolledCount: 6,
          remainingSlots: 14,
          startDate: "2026-11-29T00:00:00Z",
          enrollmentEnd: "2026-11-27T00:00:00Z",
          levels: ["A1", "A2"],
          schedule: [{ dayOfWeek: "Mon", startTime: "09:00" }],
          studentAvatars: [],
        },
      ],
    }

    const html = renderPage()
    expect(html).toContain("Giảng viên Ngôn ngữ Anh")
    expect(html).toContain("Quốc tịch")
    expect(html).toContain("Việt Nam")
    expect(html).toContain("English (B2)")
    expect(html).toContain("900.000")
    expect(html).toContain("Còn 14/20 chỗ")
    expect(html).toContain("Sĩ số phòng")
    expect(html).toContain("6/20 học viên")
    expect(html).toContain("Trình độ")
    expect(html).toContain("A1-A2")
    expect(html).toContain("Hạn tuyển sinh")
    expect(html).toContain("Hình thức")
    expect(html).toContain("Trực tuyến trên CatSpeak")
  })

  it("resolves legacy posts/activity aliases to the home tab", () => {
    expect(resolveTeacherProfileTab(new URLSearchParams("tab=posts"))).toBe("home")
    expect(resolveTeacherProfileTab(new URLSearchParams("tab=activity"))).toBe("home")
    expect(resolveTeacherProfileTab(new URLSearchParams("tab=unknown"))).toBe("overview")
  })

  it("renders Overview sections flat on a unified background with a floating Reviews bubble", () => {
    const html = renderPage()
    const flatMatches = html.match(/data-surface="flat"/g) || []
    expect(flatMatches.length).toBe(3)
    expect(html).toContain('data-surface="floating-reviews"')
    expect(html).toContain('role="tablist"')
  })

  it("keeps ProfileMaterialsTab mounted for sharedMaterialToken links", () => {
    mocks.params = new URLSearchParams("sharedMaterialToken=abc")
    const html = renderPage()
    expect(html).toContain('data-testid="materials-tab"')
  })

  it("strips unsafe javascript: image URLs in TeacherFriendCard cover and avatar", () => {
    mocks.params = new URLSearchParams("tab=friends")
    mocks.auth = { user: { accountId: 999 }, isAuthenticated: true }
    mocks.friends = [
      {
        accountId: 701,
        fullName: "Malicious User",
        username: "evil",
        isTeacher: false,
        mutualFriendsCount: 0,
        coverImageUrl: "javascript:alert(1)",
        avatarImageUrl: "javascript:alert(2)",
      },
    ]

    const html = renderPage()
    expect(html).toContain("Malicious User")
    expect(html).not.toContain("javascript:")
  })
})

describe("TeacherProfileHeader derived failed-URL error fallback & reset", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.params = new URLSearchParams()
    mocks.auth = { user: null, isAuthenticated: false }
    mocks.teacher = {
      accountId: 474,
      fullName: "Cat Speak 474",
      avatarUrl: "https://cdn.example.com/avatar1.png",
      coverImageUrl: "https://cdn.example.com/cover1.png",
      languagesTeach: [],
      activeClasses: [],
      featuredReviews: [],
      starDistribution: {},
      tagCounts: {},
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("hides broken avatar/cover images on error and resets when URLs change", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/explore/teachers/cat-speak-474"]}>
          <TeacherPublicProfilePage />
        </MemoryRouter>,
      )
    })

    const avatarImg1 = container.querySelector('img[alt="Cat Speak 474"]')
    const coverImg1 = container.querySelector('img[src="https://cdn.example.com/cover1.png"]')
    expect(avatarImg1).toBeTruthy()
    expect(coverImg1).toBeTruthy()

    act(() => {
      avatarImg1.dispatchEvent(new Event("error"))
      coverImg1.dispatchEvent(new Event("error"))
    })

    expect(container.querySelector('img[alt="Cat Speak 474"]')).toBeNull()
    expect(container.querySelector('img[src="https://cdn.example.com/cover1.png"]')).toBeNull()

    mocks.teacher = {
      ...mocks.teacher,
      avatarUrl: "https://cdn.example.com/avatar2.png",
      coverImageUrl: "https://cdn.example.com/cover2.png",
    }
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/explore/teachers/cat-speak-474"]}>
          <TeacherPublicProfilePage />
        </MemoryRouter>,
      )
    })

    expect(container.querySelector('img[alt="Cat Speak 474"]')?.getAttribute("src")).toBe(
      "https://cdn.example.com/avatar2.png",
    )
    expect(container.querySelector('img[src="https://cdn.example.com/cover2.png"]')).toBeTruthy()
  })
})

describe("TeacherOverviewTab inline competency collapse", () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.params = new URLSearchParams()
    mocks.auth = { user: null, isAuthenticated: false }
    mocks.competencyQueryCalls = []
    mocks.teacher = {
      accountId: 474,
      fullName: "Phương Anh",
      introduction: "Xin chào mình là Phương Anh.",
      languagesTeach: [],
      activeClasses: [],
      featuredReviews: [],
      starDistribution: {},
      tagCounts: {},
    }
    mocks.competency = {
      accountId: 474,
      teachingMotto: "Học ngôn ngữ là mở ra thế giới mới",
      certificates: [
        {
          name: "HSK 6",
          scoreDetails: "275/300",
          issuedBy: "Hanban",
          issuedYear: "2025",
        },
      ],
      education: [
        {
          school: "Đại học Hà Nam Trung Quốc",
          major: "Giáo dục Hán ngữ Quốc tế",
          period: "2024 - 2028",
          degreeGrade: "Giỏi",
        },
      ],
      experience: [
        {
          role: "Giảng viên tiếng Trung",
          organization: "CatSpeak",
          period: "2025 - Hiện tại",
          isCurrent: true,
          description: "Giảng dạy HSK1 và HSK2.",
        },
      ],
      teachingMethods: {
        tags: ["Giao tiếp phản xạ", "Văn hóa bản địa"],
        description: "Kết hợp ngôn ngữ và văn hóa thực tế.",
      },
      lastUpdatedAt: "2026-11-20T00:00:00Z",
    }
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.body.innerHTML = ""
  })

  it("expands and collapses competency details inline without navigating to a new page", () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/explore/teachers/cat-speak-474"]}>
          <TeacherPublicProfilePage />
        </MemoryRouter>,
      )
    })

    // Must not render a navigation link to /competency
    expect(
      container.querySelector('a[href*="/competency"]'),
    ).toBeNull()

    const toggleBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Xem hồ sơ năng lực chi tiết"),
    )
    expect(toggleBtn).toBeTruthy()
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("false")

    const collapseRegion = container.querySelector("#teacher-competency-collapse")
    expect(collapseRegion).toBeTruthy()
    expect(collapseRegion.getAttribute("aria-hidden")).toBe("true")
    expect(
      mocks.competencyQueryCalls.at(-1)?.options?.skip,
    ).toBe(true)

    // Click to expand inline
    act(() => {
      toggleBtn.click()
    })

    expect(toggleBtn.getAttribute("aria-expanded")).toBe("true")
    expect(toggleBtn.textContent).toContain("Thu gọn hồ sơ năng lực")
    expect(collapseRegion.getAttribute("aria-hidden")).toBe("false")
    expect(
      mocks.competencyQueryCalls.at(-1)?.options?.skip,
    ).toBe(false)

    // Verify detailed competency sections render inline
    expect(collapseRegion.textContent).toContain("Học ngôn ngữ là mở ra thế giới mới")
    expect(collapseRegion.textContent).toContain("HSK 6")
    expect(collapseRegion.textContent).toContain("Đại học Hà Nam Trung Quốc")
    expect(collapseRegion.textContent).toContain("Giảng viên tiếng Trung")
    expect(collapseRegion.textContent).toContain("Giao tiếp phản xạ")

    // Click to collapse
    act(() => {
      toggleBtn.click()
    })

    expect(toggleBtn.getAttribute("aria-expanded")).toBe("false")
    expect(toggleBtn.textContent).toContain("Xem hồ sơ năng lực chi tiết")
    expect(collapseRegion.getAttribute("aria-hidden")).toBe("true")
  })

  it("renders empty state when teacher has not added detailed competency info", () => {
    mocks.competency = {
      accountId: 474,
      teachingMotto: "",
      certificates: [],
      education: [],
      experience: [],
      teachingMethods: null,
    }

    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/explore/teachers/cat-speak-474"]}>
          <TeacherPublicProfilePage />
        </MemoryRouter>,
      )
    })

    const toggleBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Xem hồ sơ năng lực chi tiết"),
    )
    act(() => {
      toggleBtn.click()
    })

    expect(container.textContent).toContain("Chưa cập nhật hồ sơ năng lực chi tiết.")
  })
})

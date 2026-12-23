// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enProfile from "@/shared/i18n/locales/en/pages/profile"
import enBankAccounts from "@/features/bank-accounts/i18n/en"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mockState = vi.hoisted(() => ({
  profile: null,
  isTeacher: false,
  bankAccounts: [],
}))

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  loading: vi.fn(),
}))

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal()
  const MOTION_ONLY_PROPS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "variants",
    "whileHover",
    "whileTap",
    "whileInView",
    "whileFocus",
    "whileDrag",
    "layout",
    "layoutId",
    "layoutDependency",
    "custom",
    "drag",
    "dragConstraints",
    "onAnimationStart",
    "onAnimationComplete",
    "onUpdate",
  ])
  const StripMotion = React.forwardRef(({ children, ...props }, ref) => {
    const domProps = {}
    for (const [key, value] of Object.entries(props)) {
      if (!MOTION_ONLY_PROPS.has(key)) domProps[key] = value
    }
    return React.createElement("div", { ref, ...domProps }, children)
  })
  StripMotion.displayName = "StripMotion"
  return {
    ...actual,
    motion: new Proxy({}, { get: () => StripMotion }),
    AnimatePresence: ({ children }) =>
      React.createElement(React.Fragment, null, children),
    useReducedMotion: () => true,
  }
})

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => ({
    data: { data: mockState.profile },
    isLoading: false,
  }),
  useUpdateUserProfileMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
  useRequestUserProfileOtpMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
  useUpdateAvatarMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateSecurityProfileMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
  useChangePasswordMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
}))

vi.mock("@/features/bank-accounts/api/instructorBankAccountsApi", () => ({
  useGetInstructorBankAccountsQuery: () => ({
    data: mockState.bankAccounts,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useGetBanksQuery: () => ({
    data: [
      { bin: "970436", shortName: "Vietcombank", code: "VCB", name: "Vietcombank" },
    ],
    isLoading: false,
  }),
  useVerifyBankAccountMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
  useRequestBankAccountOtpMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
  useConfirmBankAccountChangeMutation: () => [
    vi.fn(() => ({ unwrap: () => Promise.resolve({}) })),
    { isLoading: false },
  ],
  useSetDefaultInstructorBankAccountMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteInstructorBankAccountMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/auth", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: {
      fullName: mockState.profile?.fullName || "Learner",
      username: mockState.profile?.username || "learner",
      email: mockState.profile?.email || "learner@example.com",
    },
  }),
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    language: "en",
    t: {
      nav: { accountInfo: "Account Info", instructor: "Instructor" },
      auth: { dateOfBirthLabel: "Date of Birth" },
      profile: enProfile,
      ...enBankAccounts,
    },
  }),
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => ({ isTeacher: mockState.isTeacher }),
}))

vi.mock("react-redux", () => ({
  useDispatch: () => vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  default: toastMock,
  toast: toastMock,
}))

vi.mock("@/shared/utils/toastBridge", () => ({
  toast: toastMock,
}))

vi.mock("@/features/video-call/context/GlobalVideoCallProvider", () => ({
  useGlobalVideoCall: () => null,
}))

import AccountInfoPage from "../pages/AccountInfoPage"

const defaultProfile = {
  fullName: "Nguyen Van A",
  username: "learner01",
  email: "learner@example.com",
  isEmailVerified: true,
  phoneNumber: "",
  country: "VN",
  timeZone: "Asia/Ho_Chi_Minh",
  dateOfBirth: "2000-01-15T00:00:00Z",
  address: "123 Le Loi",
  bio: "Hello CatSpeak",
  lastUsernameUpdate: null,
}

let container
let root

const mountPage = async (initialEntry = "/setting/account") => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <AccountInfoPage />
      </MemoryRouter>,
    )
  })
  return container
}

const findSectionByHeading = (rootEl, titleText) =>
  Array.from(rootEl.querySelectorAll("section")).find((section) => {
    const h2 = section.querySelector("h2")
    return h2 && h2.textContent.trim() === titleText
  })

const setNativeInputValue = (el, value) => {
  const proto =
    el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, "value").set
  setter.call(el, value)
  el.dispatchEvent(new Event("input", { bubbles: true }))
}

beforeEach(() => {
  mockState.profile = { ...defaultProfile }
  mockState.isTeacher = false
  mockState.bankAccounts = []
  toastMock.success.mockClear()
  toastMock.error.mockClear()
  toastMock.loading.mockClear()
  Element.prototype.scrollIntoView = vi.fn()
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

afterEach(async () => {
  await act(async () => {
    root?.unmount()
  })
  container?.remove()
  document.body.innerHTML = ""
  root = null
  container = null
})

describe("AccountInfoPage integration", () => {
  it("renders single-column max-w-4xl layout and all member read sections with key-value rows", async () => {
    const mounted = await mountPage()

    const pageRoot = mounted.firstElementChild
    expect(pageRoot.className).toContain("max-w-4xl")

    const headings = Array.from(mounted.querySelectorAll("h2")).map((h) =>
      h.textContent.trim(),
    )
    expect(headings).toEqual([
      "Profile Picture",
      "Personal Information",
      "Username",
      "Contact & Verification",
      "Password",
      "Bank Accounts",
    ])

    const personalSection = findSectionByHeading(mounted, "Personal Information")
    expect(personalSection.textContent).toContain("Nguyen Van A")
    expect(personalSection.textContent).toContain("123 Le Loi")
    expect(personalSection.textContent).toContain("Hello CatSpeak")

    const usernameSection = findSectionByHeading(mounted, "Username")
    expect(usernameSection.textContent).toContain("@learner01")

    const bankSection = findSectionByHeading(mounted, "Bank Accounts")
    const addButton = Array.from(bankSection.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Add account"),
    )
    expect(addButton).toBeTruthy()
  })

  it("renders honest verification and phone status badges", async () => {
    mockState.profile = {
      ...defaultProfile,
      isEmailVerified: true,
      phoneNumber: "",
    }
    const verifiedMounted = await mountPage()
    const verifiedContact = findSectionByHeading(
      verifiedMounted,
      "Contact & Verification",
    )
    expect(verifiedContact.textContent).toContain("Verified")
    expect(verifiedContact.textContent).toContain("Not added")

    await act(async () => {
      root.unmount()
    })
    container.remove()

    mockState.profile = {
      ...defaultProfile,
      isEmailVerified: false,
      phoneNumber: "+84912345678",
    }
    const unverifiedMounted = await mountPage()
    const unverifiedContact = findSectionByHeading(
      unverifiedMounted,
      "Contact & Verification",
    )
    expect(unverifiedContact.textContent).toContain("Unverified")
    expect(unverifiedContact.textContent).toContain("Linked")
  })

  it("opens Personal Info edit mode with htmlFor/id bindings and enables Save only when dirty", async () => {
    const mounted = await mountPage()
    const personalSection = findSectionByHeading(mounted, "Personal Information")
    const editBtn = Array.from(personalSection.querySelectorAll("button")).find(
      (btn) => btn.textContent.trim() === "Edit",
    )

    await act(async () => {
      editBtn.click()
    })

    const fullNameLabel = personalSection.querySelector('label[for="profile-fullName"]')
    const fullNameInput = personalSection.querySelector("input#profile-fullName")
    const bioLabel = personalSection.querySelector('label[for="profile-bio"]')
    const bioTextarea = personalSection.querySelector("textarea#profile-bio")

    expect(fullNameLabel).toBeTruthy()
    expect(fullNameInput).toBeTruthy()
    expect(bioLabel).toBeTruthy()
    expect(bioTextarea).toBeTruthy()

    const getSaveBtn = () =>
      Array.from(personalSection.querySelectorAll("button")).find(
        (btn) => btn.textContent.trim() === "Save",
      )

    expect(getSaveBtn().disabled).toBe(true)

    await act(async () => {
      setNativeInputValue(fullNameInput, "Nguyen Van B")
    })
    expect(getSaveBtn().disabled).toBe(false)

    await act(async () => {
      setNativeInputValue(fullNameInput, "Nguyen Van A")
    })
    expect(getSaveBtn().disabled).toBe(true)

    await act(async () => {
      setNativeInputValue(bioTextarea, "Updated bio")
    })
    expect(getSaveBtn().disabled).toBe(false)
  })

  it("opens Personal Info edit mode and focuses textarea[name='bio'] for #bio hash", async () => {
    const mounted = await mountPage("/setting/account#bio")

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 90))
    })

    const bioTextarea = mounted.querySelector('textarea[name="bio"]')
    expect(bioTextarea).toBeTruthy()
    expect(bioTextarea.disabled).toBe(false)
    expect(document.activeElement).toBe(bioTextarea)
  })

  it("opens BankAccountDrawer with 3-step stepper when Add account is clicked", async () => {
    const mounted = await mountPage()
    const bankSection = findSectionByHeading(mounted, "Bank Accounts")
    const addButton = Array.from(bankSection.querySelectorAll("button")).find(
      (btn) => btn.textContent.includes("Add account"),
    )

    await act(async () => {
      addButton.click()
      await new Promise((resolve) => setTimeout(resolve, 20))
    })

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog).toBeTruthy()

    const stepper = dialog.querySelector(
      'ol[aria-label="Bank account setup progress"]',
    )
    expect(stepper).toBeTruthy()
    const steps = Array.from(stepper.querySelectorAll("li"))
    expect(steps.length).toBe(3)
    expect(steps[0].textContent).toContain("1")
    expect(steps[1].textContent).toContain("2")
    expect(steps[2].textContent).toContain("3")
  })

  it("shows teacher-managed notice with 5 categories and /setting/instructor link while hiding member-only cards", async () => {
    mockState.isTeacher = true
    const mounted = await mountPage()

    const headings = Array.from(mounted.querySelectorAll("h2")).map((h) =>
      h.textContent.trim(),
    )
    expect(headings).toEqual([
      "Profile Picture",
      "Personal Information",
      "Username",
      "Password",
    ])
    expect(headings).not.toContain("Contact & Verification")
    expect(headings).not.toContain("Bank Accounts")

    const bannerLink = mounted.querySelector('a[href="/setting/instructor"]')
    expect(bannerLink).toBeTruthy()
    expect(bannerLink.textContent).toContain("Open Teacher Profile")

    const noticeText = bannerLink.closest(".rounded-xl").textContent
    expect(noticeText).toContain("Personal Info")
    expect(noticeText).toContain("Email")
    expect(noticeText).toContain("Phone Number")
    expect(noticeText).toContain("Bank Account")
    expect(noticeText).toContain("ID Card")
  })
})

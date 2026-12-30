// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enProfile from "@/shared/i18n/locales/en/pages/profile"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const {
  mockState,
  openAuthenticatedMediaInNewTabSpy,
  mockDispatch,
  mockUseLanguage,
} = vi.hoisted(() => ({
  mockState: {
    instructorProfileQuery: {
      data: null,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    },
    userProfileQuery: {
      data: null,
      isLoading: false,
      isError: false,
    },
    languageRequests: [],
    competencyData: null,
    availableLanguages: [],
    requestDetail: null,
    bankAccounts: [],
  },
  openAuthenticatedMediaInNewTabSpy: vi.fn(),
  mockDispatch: vi.fn(),
  mockUseLanguage: vi.fn(),
}))

vi.mock("framer-motion", () => {
  const MOTION_PROPS = new Set([
    "initial",
    "animate",
    "exit",
    "transition",
    "variants",
    "whileHover",
    "whileTap",
    "whileFocus",
    "whileInView",
    "whileDrag",
    "layout",
    "layoutId",
    "viewport",
    "drag",
    "dragConstraints",
    "onAnimationComplete",
  ])

  const stripMotionProps = (props) => {
    const clean = {}
    for (const [key, value] of Object.entries(props)) {
      if (!MOTION_PROPS.has(key)) {
        clean[key] = value
      }
    }
    return clean
  }

  const cache = new Map()
  const motion = new Proxy(
    {},
    {
      get(_target, tag) {
        if (!cache.has(tag)) {
          const Component = React.forwardRef(({ children, ...props }, ref) =>
            React.createElement(
              tag,
              { ...stripMotionProps(props), ref },
              children,
            ),
          )
          Component.displayName = `motion.${String(tag)}`
          cache.set(tag, Component)
        }
        return cache.get(tag)
      },
    },
  )

  return {
    motion,
    AnimatePresence: ({ children }) => children,
    useReducedMotion: () => true,
  }
})

vi.mock("react-redux", () => ({
  useDispatch: () => mockDispatch,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => mockUseLanguage(),
}))

vi.mock("@/shared/utils/toastBridge", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
  customToast: vi.fn(),
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  useAuthenticatedMediaUrl: (url) => ({ url }),
  openAuthenticatedMediaInNewTab: openAuthenticatedMediaInNewTabSpy,
}))

vi.mock("@/store/api/instructorApi", () => ({
  useGetInstructorProfileQuery: () => mockState.instructorProfileQuery,
  useGetLanguageRequestsQuery: () => ({
    data: mockState.languageRequests,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useReplaceInstructorIntroVideoMutation: () => [vi.fn(), { isLoading: false }],
  useRemoveInstructorIntroVideoMutation: () => [vi.fn(), { isLoading: false }],
  useGetInstructorCompetencyQuery: () => ({
    data: mockState.competencyData,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useUpdateInstructorCompetencyMutation: () => [vi.fn(), { isLoading: false }],
  useGetInstructorLanguagesQuery: () => ({
    data: mockState.availableLanguages,
    isLoading: false,
    isFetching: false,
  }),
  useGetInstructorLanguageLevelsQuery: () => ({
    data: [],
    isLoading: false,
  }),
  useSubmitLanguageRequestMutation: () => [vi.fn(), { isLoading: false }],
  useGetLanguageRequestDetailQuery: () => ({
    data: mockState.requestDetail,
    isLoading: false,
  }),
  useDeleteLanguageRequestMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateInstructorIdCardMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateInstructorBasicInfoMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => mockState.userProfileQuery,
  useRequestPhoneChangeOtpMutation: () => [vi.fn(), { isLoading: false }],
  useConfirmPhoneChangeMutation: () => [vi.fn(), { isLoading: false }],
  useRequestEmailChangeOtpMutation: () => [vi.fn(), { isLoading: false }],
  useConfirmEmailChangeMutation: () => [vi.fn(), { isLoading: false }],
}))

vi.mock("@/features/bank-accounts/api/instructorBankAccountsApi", () => ({
  useGetInstructorBankAccountsQuery: () => ({
    data: mockState.bankAccounts,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useGetBanksQuery: () => ({ data: [], isLoading: false }),
  useVerifyBankAccountMutation: () => [vi.fn(), { isLoading: false }],
  useRequestBankAccountOtpMutation: () => [vi.fn(), { isLoading: false }],
  useConfirmBankAccountChangeMutation: () => [vi.fn(), { isLoading: false }],
}))

import ApprovedProfilePage from "./ApprovedProfilePage"
import VerificationCard from "@/features/user/components/instructor/approved/VerificationCard"
import ChangePhoneDrawer from "@/features/user/components/instructor/approved/contact/ChangePhoneDrawer"
import CompetencyDrawer from "@/features/user/components/instructor/approved/CompetencyDrawer"
import AddLanguageDrawer from "@/features/user/components/instructor/approved/AddLanguageDrawer"
import UpdateLanguageDrawer from "@/features/user/components/instructor/approved/UpdateLanguageDrawer"
import RequestDetailDrawer from "@/features/user/components/instructor/approved/RequestDetailDrawer"
import VideoCard from "@/features/user/components/instructor/approved/VideoCard"

const t = {
  profile: enProfile,
  nav: { instructor: "Teacher Profile" },
  common: { close: "Close" },
}

const buildBaseProfile = (overrides = {}) => ({
  accountId: 101,
  slug: "alice-teacher",
  fullName: "Alice Teacher",
  email: "alice@example.com",
  phoneNumber: "+84901234567",
  nationality: "VN",
  nativeLanguage: "English",
  address: "123 Le Loi, District 1, Ho Chi Minh City",
  dateOfBirth: "1992-05-10T00:00:00Z",
  introduction: "Experienced communication and IELTS teacher.",
  languagesTeach: [{ language: "English", level: "VNS 5" }],
  credentialUrls: ["https://cdn.example.com/certs/ielts.pdf"],
  idCardFrontUrl: "https://cdn.example.com/id/front.jpg",
  idCardBackUrl: "https://cdn.example.com/id/back.jpg",
  isIdCardVerified: true,
  introVideoUrl: "https://cdn.example.com/videos/intro.mp4",
  isEmailVerified: true,
  ...overrides,
})

const setInputValue = async (input, value) => {
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, "value").set
  await act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

describe("ApprovedProfilePage integration", () => {
  let container
  let root

  const renderElement = async (element) => {
    await act(async () => {
      root.render(element)
    })
  }

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }

    mockUseLanguage.mockReturnValue({ language: "en", t })
    openAuthenticatedMediaInNewTabSpy.mockReset()
    mockDispatch.mockReset()

    mockState.instructorProfileQuery = {
      data: { data: buildBaseProfile() },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
    mockState.userProfileQuery = {
      data: { data: { isEmailVerified: true } },
      isLoading: false,
      isError: false,
    }
    mockState.languageRequests = []
    mockState.competencyData = {
      slug: "alice-teacher",
      headline: "IELTS & Communication Coach",
      education: [],
      experience: [],
      certificates: [],
    }
    mockState.availableLanguages = []
    mockState.requestDetail = null
    mockState.bankAccounts = [
      {
        bankShortName: "VCB",
        accountNumber: "1234567890",
        isVerified: true,
        isDefault: true,
      },
    ]

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders max-w-5xl page shell and View Public Profile link beside h1", async () => {
    await renderElement(
      <MemoryRouter>
        <ApprovedProfilePage />
      </MemoryRouter>,
    )

    const shell = container.querySelector(".max-w-5xl")
    expect(shell).not.toBeNull()

    const h1 = container.querySelector("h1")
    expect(h1).not.toBeNull()

    const headerRow = h1.parentElement
    const publicLink = headerRow.querySelector("a")
    expect(publicLink).not.toBeNull()
    expect(publicLink.getAttribute("href")).toBe("/explore/teachers/alice-teacher")
    expect(publicLink.textContent).toContain(enProfile.instructor.viewPublicProfile)
  })

  it("shows 60% ProfileCompletionBar when introVideoUrl and bankAccounts are missing and opens BankAccountDrawer on click", async () => {
    mockState.instructorProfileQuery.data = {
      data: buildBaseProfile({ introVideoUrl: null }),
    }
    mockState.bankAccounts = []

    await renderElement(
      <MemoryRouter>
        <ApprovedProfilePage />
      </MemoryRouter>,
    )

    const progressBar = container.querySelector('[role="progressbar"]')
    expect(progressBar).not.toBeNull()
    expect(progressBar.getAttribute("aria-valuenow")).toBe("60")

    const bankBtn = Array.from(container.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes(enProfile.instructor.completionBankAccount),
    )
    expect(bankBtn).toBeTruthy()

    await act(async () => {
      bankBtn.click()
    })

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.textContent).toContain(enProfile.instructor.bankAddTitle)
  })

  it("auto-hides ProfileCompletionBar when all 5 items are completed (100%)", async () => {
    await renderElement(
      <MemoryRouter>
        <ApprovedProfilePage />
      </MemoryRouter>,
    )

    expect(container.querySelector('[role="progressbar"]')).toBeNull()
  })

  it("renders VerificationCard badges, upload CTAs for empty ID frames, and zoom preview for uploaded ID frames", async () => {
    const onUpdateIdCard = vi.fn()
    const onPreviewImage = vi.fn()

    await renderElement(
      <VerificationCard
        profile={buildBaseProfile({
          idCardFrontUrl: null,
          idCardBackUrl: null,
          isIdCardVerified: false,
        })}
        bankAccount={{
          bankShortName: "VCB",
          accountNumber: "12345678",
          isVerified: false,
        }}
        t={t}
        isEmailVerified={true}
        onChangeEmail={vi.fn()}
        onChangePhone={vi.fn()}
        onChangeBank={vi.fn()}
        onUpdateIdCard={onUpdateIdCard}
        onPreviewImage={onPreviewImage}
      />,
    )

    const text = container.textContent
    expect(text).toContain(enProfile.personalInfo.emailVerified)
    expect(text).toContain(enProfile.personalInfo.phoneLinked)
    expect(text).toContain(enProfile.personalInfo.bankPending)
    expect(container.querySelector("svg.lucide-image-off")).toBeNull()

    const uploadButtons = Array.from(container.querySelectorAll("button")).filter(
      (btn) => btn.textContent?.includes(enProfile.instructor.idCardUploadCta),
    )
    expect(uploadButtons).toHaveLength(2)

    await act(async () => {
      uploadButtons[0].click()
    })
    expect(onUpdateIdCard).toHaveBeenCalledTimes(1)

    await renderElement(
      <VerificationCard
        profile={buildBaseProfile({
          idCardFrontUrl: "https://cdn.example.com/id/front.jpg",
          idCardBackUrl: "https://cdn.example.com/id/back.jpg",
          isIdCardVerified: false,
        })}
        bankAccount={{
          bankShortName: "VCB",
          accountNumber: "12345678",
          isVerified: false,
        }}
        t={t}
        isEmailVerified={true}
        onChangeEmail={vi.fn()}
        onChangePhone={vi.fn()}
        onChangeBank={vi.fn()}
        onUpdateIdCard={onUpdateIdCard}
        onPreviewImage={onPreviewImage}
      />,
    )

    expect(container.textContent).toContain(enProfile.instructor.idCardPending)
    const zoomButtons = Array.from(
      container.querySelectorAll("button[aria-label]"),
    ).filter((btn) => /Zoom .* photo/i.test(btn.getAttribute("aria-label") || ""))
    expect(zoomButtons).toHaveLength(2)

    await act(async () => {
      zoomButtons[0].click()
    })
    expect(onPreviewImage).toHaveBeenCalledWith({
      mediaUrl: "https://cdn.example.com/id/front.jpg",
      mediaType: "Image",
      fileName: enProfile.instructor.idFront,
    })
  })

  it("renders ChangePhoneDrawer calling-code width, Email OTP hint, and layers Escape between Dropdown and ProfileDrawer", async () => {
    const onClose = vi.fn()

    await renderElement(
      <ChangePhoneDrawer
        open={true}
        onClose={onClose}
        currentPhone="+84901234567"
        t={t}
      />,
    )

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.textContent).toContain(enProfile.instructor.changePhoneEmailOtpHint)

    const codeTrigger = Array.from(dialog.querySelectorAll("button")).find(
      (btn) => btn.className.includes("min-w-[104px]"),
    )
    expect(codeTrigger).toBeTruthy()
    const codeSpan = Array.from(codeTrigger.querySelectorAll("span")).find(
      (span) => span.textContent?.trim() === "+84",
    )
    expect(codeSpan).toBeTruthy()
    expect(codeSpan.className).toContain("whitespace-nowrap")
    expect(codeSpan.className).toContain("shrink-0")

    await act(async () => {
      codeTrigger.click()
    })

    const searchInput = document.body.querySelector(
      `input[placeholder="${enProfile.personalInfo.searchPhoneCode}"]`,
    )
    expect(searchInput).not.toBeNull()

    await act(async () => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      )
    })

    expect(
      document.body.querySelector(
        `input[placeholder="${enProfile.personalInfo.searchPhoneCode}"]`,
      ),
    ).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull()

    await act(async () => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          cancelable: true,
        }),
      )
    })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it("renders CompetencyDrawer with wide panel, English placeholders, dark:text-neutral-300 empty states, and stable repeater keys", async () => {
    await renderElement(
      <CompetencyDrawer
        open={true}
        onClose={vi.fn()}
        competencyData={{}}
        t={t}
      />,
    )

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.className).toContain("sm:w-[min(672px,100vw)]")

    const emptyTexts = [
      enProfile.instructor.competencyCertsEmpty,
      enProfile.instructor.competencyEducationEmpty,
      enProfile.instructor.competencyExperienceEmpty,
    ]
    for (const emptyText of emptyTexts) {
      const el = Array.from(dialog.querySelectorAll("div")).find(
        (node) => node.textContent === emptyText,
      )
      expect(el).toBeTruthy()
      expect(el.className).toContain("dark:text-neutral-300")
    }

    const vietnameseDiacritics =
      /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i
    const placeholders = Array.from(
      dialog.querySelectorAll("input[placeholder], textarea[placeholder]"),
    ).map((el) => el.getAttribute("placeholder") || "")
    expect(placeholders.length).toBeGreaterThan(0)
    for (const ph of placeholders) {
      expect(ph).not.toMatch(vietnameseDiacritics)
    }

    const addCertBtn = Array.from(dialog.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes(enProfile.instructor.addCertificate),
    )
    expect(addCertBtn).toBeTruthy()
    await act(async () => {
      addCertBtn.click()
    })
    await act(async () => {
      addCertBtn.click()
    })

    const certInputsBefore = Array.from(dialog.querySelectorAll("input")).filter(
      (el) => el.placeholder === enProfile.instructor.competencyCertNamePlaceholder,
    )
    expect(certInputsBefore).toHaveLength(2)
    await setInputValue(certInputsBefore[0], "IELTS 8.5")
    await setInputValue(certInputsBefore[1], "TESOL Master")

    const certGroup = dialog.querySelector(
      '[aria-labelledby="competency-certificates-heading"]',
    )
    const certDeleteBtns = certGroup.querySelectorAll(
      `button[aria-label="${enProfile.instructor.deleteItem}"]`,
    )
    await act(async () => {
      certDeleteBtns[0].click()
    })

    const certInputsAfter = Array.from(dialog.querySelectorAll("input")).filter(
      (el) => el.placeholder === enProfile.instructor.competencyCertNamePlaceholder,
    )
    expect(certInputsAfter).toHaveLength(1)
    expect(certInputsAfter[0].value).toBe("TESOL Master")

    const addEduBtn = Array.from(dialog.querySelectorAll("button")).find((btn) =>
      btn.textContent?.includes(enProfile.instructor.addEducation),
    )
    expect(addEduBtn).toBeTruthy()
    await act(async () => {
      addEduBtn.click()
    })
    await act(async () => {
      addEduBtn.click()
    })

    const eduInputsBefore = Array.from(dialog.querySelectorAll("input")).filter(
      (el) => el.placeholder === enProfile.instructor.competencySchoolPlaceholder,
    )
    expect(eduInputsBefore).toHaveLength(2)
    await setInputValue(eduInputsBefore[0], "First University")
    await setInputValue(eduInputsBefore[1], "Second University")

    const eduGroup = dialog.querySelector(
      '[aria-labelledby="competency-education-heading"]',
    )
    const eduDeleteBtns = eduGroup.querySelectorAll(
      `button[aria-label="${enProfile.instructor.deleteItem}"]`,
    )
    await act(async () => {
      eduDeleteBtns[0].click()
    })

    const eduInputsAfter = Array.from(dialog.querySelectorAll("input")).filter(
      (el) => el.placeholder === enProfile.instructor.competencySchoolPlaceholder,
    )
    expect(eduInputsAfter).toHaveLength(1)
    expect(eduInputsAfter[0].value).toBe("Second University")
  })

  it("handles AddLanguageDrawer empty state, UpdateLanguageDrawer credential preview, RequestDetailDrawer delete style, and VideoCard states", async () => {
    mockState.availableLanguages = [{ id: 1, name: "English" }]
    await renderElement(
      <AddLanguageDrawer
        open={true}
        onClose={vi.fn()}
        excludedLanguages={["English"]}
        t={t}
      />,
    )

    const statusBanner = document.body.querySelector('[role="status"]')
    expect(statusBanner).not.toBeNull()
    expect(statusBanner.textContent).toContain(
      enProfile.instructor.addLanguageAllAdded,
    )
    const submitBtn = Array.from(
      document.body.querySelectorAll('[role="dialog"] button'),
    ).find((btn) =>
      btn.textContent?.includes(enProfile.instructor.languageRequestSubmit),
    )
    expect(submitBtn).toBeTruthy()
    expect(submitBtn.disabled).toBe(true)

    await renderElement(
      <UpdateLanguageDrawer
        open={true}
        onClose={vi.fn()}
        language="English"
        currentLevel="VNS 4"
        currentCredentialUrl="https://cdn.example.com/certs/ielts-cert.pdf"
        t={t}
      />,
    )

    const previewBtn = document.body.querySelector(
      'button[aria-label="Preview certificate ielts-cert.pdf"]',
    )
    expect(previewBtn).not.toBeNull()
    await act(async () => {
      previewBtn.click()
    })
    expect(openAuthenticatedMediaInNewTabSpy).toHaveBeenCalledWith(
      "https://cdn.example.com/certs/ielts-cert.pdf",
    )

    await renderElement(
      <RequestDetailDrawer
        open={true}
        onClose={vi.fn()}
        requestId={42}
        request={{
          requestId: 42,
          language: "English",
          status: "Pending",
          previousLevel: "VNS 4",
          level: "VNS 5",
          createdAt: "2026-01-15T10:00:00Z",
        }}
        onDeleted={vi.fn()}
        t={t}
      />,
    )

    const deleteReqBtn = Array.from(
      document.body.querySelectorAll('[role="dialog"] button'),
    ).find((btn) =>
      btn.textContent?.includes(enProfile.instructor.approvedRequestDelete),
    )
    expect(deleteReqBtn).toBeTruthy()
    expect(deleteReqBtn.className).toContain("border-red-300")
    expect(deleteReqBtn.className).toContain("bg-red-50")
    expect(deleteReqBtn.className).toContain("text-red-700")

    await renderElement(
      <VideoCard
        profile={{ introVideoUrl: null }}
        t={t}
        videoMeta={null}
        onPlay={vi.fn()}
        onReplace={vi.fn()}
        onRemove={vi.fn()}
      />,
    )

    expect(container.textContent).toContain(enProfile.instructor.uploadVideo)
    expect(container.textContent).toContain(
      enProfile.instructor.videoDropzoneGuidance,
    )

    await renderElement(
      <VideoCard
        profile={{ introVideoUrl: "https://cdn.example.com/videos/intro.mp4" }}
        t={t}
        videoMeta={null}
        onPlay={vi.fn()}
        onReplace={vi.fn()}
        onRemove={vi.fn()}
      />,
    )

    expect(container.textContent).toContain(
      enProfile.instructor.videoUploadedTitle,
    )
  })
})

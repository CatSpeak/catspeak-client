// @vitest-environment happy-dom
import React, { act, useState } from "react"
import { createRoot } from "react-dom/client"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import enProfile from "@/shared/i18n/locales/en/pages/profile"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const {
  mockState,
  mockDispatch,
  mockUseLanguage,
  mockStartTask,
  mockNavigate,
  mockToast,
} = vi.hoisted(() => ({
  mockState: {
    role: null,
    userProfile: null,
    instructorResult: null,
    availableLanguages: [],
    languageLevels: [],
  },
  mockDispatch: vi.fn(),
  mockUseLanguage: vi.fn(),
  mockStartTask: vi.fn(),
  mockNavigate: vi.fn(),
  mockToast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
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

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mockNavigate,
}))

vi.mock("react-hot-toast", () => ({
  toast: mockToast,
  default: mockToast,
}))

vi.mock("@/shared/utils/toastBridge", () => ({
  toast: mockToast,
  customToast: vi.fn(),
  default: mockToast,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => mockUseLanguage(),
}))

vi.mock("@/shared/hooks/useGlobalTask.jsx", () => ({
  useGlobalTask: () => ({ startTask: mockStartTask }),
}))

vi.mock("@/shared/hooks/useTimezone", () => ({
  useTimezone: () => ({ formatDate: (v) => String(v || "") }),
}))

vi.mock("@/store", () => ({
  store: { dispatch: mockDispatch },
}))

vi.mock("@/features/courses/components/RoleSwitcher", () => ({
  useRoleOverride: () => mockState.role,
}))

vi.mock("@/store/api/userApi", () => ({
  useGetUserProfileQuery: () => mockState.userProfile,
}))

vi.mock("@/store/api/instructorApi", () => ({
  instructorApi: { util: { invalidateTags: vi.fn() } },
  buildInstructorFormData: vi.fn((payload) => payload),
  useGetInstructorProfileQuery: () => mockState.instructorResult,
  useApplyInstructorMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateInstructorProfileMutation: () => [vi.fn(), { isLoading: false }],
  useGetInstructorLanguagesQuery: () => ({
    data: mockState.availableLanguages,
    isLoading: false,
    isFetching: false,
  }),
  useGetInstructorLanguageLevelsQuery: () => ({
    data: mockState.languageLevels,
    isLoading: false,
  }),
}))

vi.mock("@/shared/utils/authenticatedMedia", () => ({
  useAuthenticatedMediaUrl: (url) => ({ url }),
  openAuthenticatedMediaInNewTab: vi.fn(),
  downloadAuthenticatedFile: vi.fn(),
}))

vi.mock("@/features/user/pages/instructor/ApprovedProfilePage", () => ({
  default: () => <div data-testid="approved-profile-page" />,
}))

import InstructorPage from "./InstructorPage"
import InstructorIdentity from "@/features/user/components/instructor/InstructorIdentity"
import InstructorLanguages from "@/features/user/components/instructor/InstructorLanguages"
import InstructorCredentials from "@/features/user/components/instructor/InstructorCredentials"
import InstructorMedia from "@/features/user/components/instructor/InstructorMedia"
import InstructorSubmitSection from "@/features/user/components/instructor/InstructorSubmitSection"
import InstructorStatusBanner from "@/features/user/components/instructor/InstructorStatusBanner"
import InstructorEmptyState from "@/features/user/components/instructor/InstructorEmptyState"

const enT = {
  profile: enProfile,
  nav: { instructor: "Instructor" },
  common: { close: "Close" },
  courses: {
    student: {
      languages: {
        English: "English",
        Japanese: "Japanese",
        Chinese: "Chinese",
        Vietnamese: "Vietnamese",
      },
    },
  },
}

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

describe("Instructor application integration", () => {
  let container
  let root

  const renderElement = async (element) => {
    await act(async () => {
      root.render(<MemoryRouter>{element}</MemoryRouter>)
    })
  }

  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }

    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)

    mockUseLanguage.mockReturnValue({ language: "en", t: enT })
    mockState.role = {
      isTeacher: false,
      isRoleResolved: true,
      error: null,
      retry: vi.fn(),
      switchRole: vi.fn(),
      isSwitching: false,
      hasTeacherAccount: false,
    }
    mockState.userProfile = {
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }
    mockState.instructorResult = {
      data: undefined,
      isLoading: false,
      error: { status: 404 },
      refetch: vi.fn(),
    }
    mockState.availableLanguages = [
      { id: 1, name: "English" },
      { id: 2, name: "Japanese" },
      { id: 3, name: "Chinese" },
    ]
    mockState.languageLevels = [
      { id: 1, name: "B2" },
      { id: 2, name: "C1" },
    ]
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  describe("InstructorPage profile pre-fill", () => {
    const openApplicationForm = async () => {
      await renderElement(<InstructorPage />)
      const applyBtn = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.textContent.includes(enProfile.instructor.applyNow),
      )
      expect(applyBtn).toBeTruthy()
      await act(async () => {
        applyBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })
      await act(async () => {
        await Promise.resolve()
      })
    }

    it("pre-fills fullName (never username), email, phone, and address from nested { data } profile", async () => {
      mockState.userProfile = {
        data: {
          data: {
            fullName: "Nguyễn An",
            username: "an_user",
            email: "an@example.com",
            phoneNumber: "0912345678",
            address: "123 Lê Lợi",
          },
        },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      }

      await openApplicationForm()

      expect(container.querySelector("#instructor-full-name")?.value).toBe(
        "Nguyễn An",
      )
      expect(container.querySelector("#instructor-full-name")?.value).not.toBe(
        "an_user",
      )
      expect(container.querySelector("#instructor-email")?.value).toBe(
        "an@example.com",
      )
      expect(container.querySelector("#instructor-phone")?.value).toBe(
        "0912345678",
      )
      expect(container.querySelector("#instructor-address")?.value).toBe(
        "123 Lê Lợi",
      )
    })

    it("pre-fills fullName (never username) from flat unwrapped profile object", async () => {
      mockState.userProfile = {
        data: {
          fullName: "Trần Bình",
          username: "binh_user",
          email: "binh@example.com",
          phoneNumber: "0987654321",
          address: "45 Nguyễn Huệ",
        },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      }

      await openApplicationForm()

      expect(container.querySelector("#instructor-full-name")?.value).toBe(
        "Trần Bình",
      )
      expect(container.querySelector("#instructor-full-name")?.value).not.toBe(
        "binh_user",
      )
      expect(container.querySelector("#instructor-email")?.value).toBe(
        "binh@example.com",
      )
      expect(container.querySelector("#instructor-phone")?.value).toBe(
        "0987654321",
      )
      expect(container.querySelector("#instructor-address")?.value).toBe(
        "45 Nguyễn Huệ",
      )
    })

    it("does NOT fall back to username when fullName is empty", async () => {
      mockState.userProfile = {
        data: {
          data: {
            fullName: "",
            username: "only_username",
            email: "user@example.com",
          },
        },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      }

      await openApplicationForm()

      expect(container.querySelector("#instructor-full-name")?.value).toBe("")
      expect(container.querySelector("#instructor-email")?.value).toBe(
        "user@example.com",
      )
    })

    it("does NOT overwrite a field the user already typed before profile data arrives", async () => {
      mockState.userProfile = {
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      }

      await openApplicationForm()

      const nameInput = container.querySelector("#instructor-full-name")
      const emailInput = container.querySelector("#instructor-email")
      await setInputValue(nameInput, "Typed By User")
      await setInputValue(emailInput, "typed@example.com")

      mockState.userProfile = {
        data: {
          data: {
            fullName: "Profile Full Name",
            username: "profile_user",
            email: "profile@example.com",
            phoneNumber: "0912345678",
            address: "88 Hai Bà Trưng",
          },
        },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      }

      await renderElement(<InstructorPage />)
      await act(async () => {
        await Promise.resolve()
      })

      expect(container.querySelector("#instructor-full-name")?.value).toBe(
        "Typed By User",
      )
      expect(container.querySelector("#instructor-email")?.value).toBe(
        "typed@example.com",
      )
      expect(container.querySelector("#instructor-address")?.value).toBe(
        "88 Hai Bà Trưng",
      )
    })
  })

  describe("InstructorIdentity ObjectURL lifecycle", () => {
    it("creates an ObjectURL for a Blob/File, revokes it on file replacement, and revokes on unmount", async () => {
      let counter = 0
      const createSpy = vi
        .spyOn(URL, "createObjectURL")
        .mockImplementation(() => `blob:mock-${++counter}`)
      const revokeSpy = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => {})

      const file1 = new File(["front-1"], "front1.png", { type: "image/png" })
      const file2 = new File(["front-2"], "front2.png", { type: "image/png" })

      await renderElement(
        <InstructorIdentity
          formData={{ idFrontFile: file1, idBackFile: null }}
          onEdit={vi.fn()}
          t={enT}
        />,
      )

      expect(createSpy).toHaveBeenCalledTimes(1)
      expect(createSpy).toHaveBeenCalledWith(file1)
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "blob:mock-1",
      )

      await renderElement(
        <InstructorIdentity
          formData={{ idFrontFile: file2, idBackFile: null }}
          onEdit={vi.fn()}
          t={enT}
        />,
      )

      expect(revokeSpy).toHaveBeenCalledWith("blob:mock-1")
      expect(createSpy).toHaveBeenCalledTimes(2)
      expect(createSpy).toHaveBeenCalledWith(file2)
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "blob:mock-2",
      )

      await act(async () => {
        root.unmount()
      })

      expect(revokeSpy).toHaveBeenCalledWith("blob:mock-2")
    })
  })

  describe("LanguageMultiSelect keyboard & ARIA inside InstructorLanguages", () => {
    const LanguagesHarness = ({ initialLanguages = [] }) => {
      const [formData, setFormData] = useState({
        languagesTeach: initialLanguages,
        nativeLanguage: "English",
      })
      return (
        <InstructorLanguages
          formData={formData}
          onChange={(e) =>
            setFormData((prev) => ({
              ...prev,
              [e.target.name]: e.target.value,
            }))
          }
          onLanguagesChange={(langs) =>
            setFormData((prev) => ({ ...prev, languagesTeach: langs }))
          }
          t={enT}
        />
      )
    }

    it("supports combobox ARIA attributes, Enter/Space opening, ArrowDown activedescendant, selection, chip removal outside combobox, Escape focus restore, and Tab close without preventDefault", async () => {
      await renderElement(<LanguagesHarness />)

      const trigger = container.querySelector("#instructor-teaching-languages")
      expect(trigger).toBeTruthy()
      expect(trigger.getAttribute("role")).toBe("combobox")
      expect(trigger.getAttribute("aria-expanded")).toBe("false")
      expect(trigger.getAttribute("aria-haspopup")).toBe("listbox")

      await act(async () => {
        trigger.focus()
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        )
      })

      expect(trigger.getAttribute("aria-expanded")).toBe("true")
      const listbox = container.querySelector(
        'ul[role="listbox"][aria-multiselectable="true"]',
      )
      expect(listbox).toBeTruthy()

      await act(async () => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        )
      })

      const activeDescendant = trigger.getAttribute("aria-activedescendant")
      expect(activeDescendant).toBeTruthy()
      const activeOption = container.querySelector(`#${activeDescendant}`)
      expect(activeOption).toBeTruthy()
      expect(activeOption.getAttribute("role")).toBe("option")

      await act(async () => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        )
      })

      const selectedOption = container.querySelector(
        'li[role="option"][aria-selected="true"]',
      )
      expect(selectedOption).toBeTruthy()

      const expectedRemoveAria = enProfile.instructor.removeLanguageAria.replace(
        "{lang}",
        "Japanese",
      )
      const removeChipBtn = container.querySelector(
        `button[aria-label="${expectedRemoveAria}"]`,
      )
      expect(removeChipBtn).toBeTruthy()
      expect(removeChipBtn.closest('[role="combobox"]')).toBeNull()

      await act(async () => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        )
      })

      expect(trigger.getAttribute("aria-expanded")).toBe("false")
      expect(container.querySelector('ul[role="listbox"]')).toBeNull()
      expect(document.activeElement).toBe(trigger)

      await act(async () => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: " ", bubbles: true }),
        )
      })
      expect(trigger.getAttribute("aria-expanded")).toBe("true")
      expect(container.querySelector('ul[role="listbox"]')).toBeTruthy()

      let tabEvent
      await act(async () => {
        tabEvent = new KeyboardEvent("keydown", {
          key: "Tab",
          bubbles: true,
          cancelable: true,
        })
        trigger.dispatchEvent(tabEvent)
      })

      expect(tabEvent.defaultPrevented).toBe(false)
      expect(trigger.getAttribute("aria-expanded")).toBe("false")
      expect(container.querySelector('ul[role="listbox"]')).toBeNull()
    })
  })

  describe("Credentials, Media, Submit, StatusBanner, EmptyState & Label Bindings", () => {
    it("InstructorCredentials delete button has no [role='button'] ancestor", async () => {
      await renderElement(
        <InstructorCredentials
          formData={{
            credentials: ["https://cdn.example.com/certs/guid_ielts.pdf"],
          }}
          onAddCredential={vi.fn()}
          onRemoveCredential={vi.fn()}
          t={enT}
        />,
      )

      const expectedRemoveAria =
        enProfile.instructor.removeCredentialAria.replace("{name}", "ielts.pdf")
      const deleteBtn = container.querySelector(
        `button[aria-label="${expectedRemoveAria}"]`,
      )
      expect(deleteBtn).toBeTruthy()
      expect(deleteBtn.closest('[role="button"]')).toBeNull()
    })

    it("InstructorMedia does not duplicate intro placeholder text in a sibling <p> of #instructor-intro", async () => {
      await renderElement(
        <InstructorMedia
          formData={{ introduction: "", videoFile: null }}
          onChange={vi.fn()}
          onSelectVideo={vi.fn()}
          t={enT}
        />,
      )

      const introField = container.querySelector("#instructor-intro")
      expect(introField).toBeTruthy()
      const placeholder = introField.getAttribute("placeholder")
      expect(placeholder).toBeTruthy()

      const siblingParagraphs = Array.from(
        introField.parentElement.querySelectorAll("p"),
      )
      const duplicate = siblingParagraphs.find((p) =>
        p.textContent.includes(placeholder),
      )
      expect(duplicate).toBeUndefined()
    })

    it("InstructorSubmitSection uses localized en policy label, keeps policy button outside label/span[onClick], and uses mb-4 on root card", async () => {
      await renderElement(
        <InstructorSubmitSection
          agreed={false}
          onAgreeChange={vi.fn()}
          onSubmit={vi.fn()}
          t={enT}
        />,
      )

      const policyBtn = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.textContent.trim() === enProfile.instructor.platformPolicy,
      )
      expect(policyBtn).toBeTruthy()
      expect(policyBtn.textContent).not.toContain("Quy định nền tảng")
      expect(policyBtn.closest("label")).toBeNull()

      let ancestor = policyBtn.parentElement
      while (ancestor && ancestor !== container) {
        if (ancestor.tagName === "SPAN") {
          expect(ancestor.onclick).toBeNull()
        }
        ancestor = ancestor.parentElement
      }

      const rootCard = container.firstElementChild
      expect(rootCard.className).toContain("mb-4")
      expect(rootCard.className).not.toContain("mb-32")
    })

    it("InstructorStatusBanner dismiss button has aria-label and <svg> icon with no literal '✕'", async () => {
      const onDismiss = vi.fn()
      await renderElement(
        <InstructorStatusBanner
          status="Approved"
          onDismiss={onDismiss}
          t={enT}
        />,
      )

      const dismissBtn = container.querySelector("button[aria-label]")
      expect(dismissBtn).toBeTruthy()
      expect(dismissBtn.getAttribute("aria-label")?.trim().length).toBeGreaterThan(0)
      expect(dismissBtn.querySelector("svg")).toBeTruthy()
      expect(dismissBtn.textContent).not.toContain("✕")
    })

    it("InstructorEmptyState renders an <svg> inside a rounded-xl card", async () => {
      await renderElement(<InstructorEmptyState onApply={vi.fn()} t={enT} />)

      const card = container.querySelector(".rounded-xl")
      expect(card).toBeTruthy()
      expect(card.querySelector("svg")).toBeTruthy()
    })

    it("binds matching <label htmlFor='...'> elements to all core instructor form controls", async () => {
      mockState.userProfile = {
        data: { data: { fullName: "Test User" } },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      }

      await renderElement(<InstructorPage />)
      const applyBtn = Array.from(container.querySelectorAll("button")).find(
        (btn) => btn.textContent.includes(enProfile.instructor.applyNow),
      )
      await act(async () => {
        applyBtn.dispatchEvent(new MouseEvent("click", { bubbles: true }))
      })

      const expectedIds = [
        "instructor-full-name",
        "instructor-email",
        "instructor-phone",
        "instructor-address",
        "instructor-intro",
        "instructor-agree-terms",
      ]

      for (const id of expectedIds) {
        const control = container.querySelector(`#${id}`)
        const label = container.querySelector(`label[for="${id}"]`)
        expect(control, `Missing control #${id}`).toBeTruthy()
        expect(label, `Missing <label htmlFor="${id}">`).toBeTruthy()
      }
    })
  })
})

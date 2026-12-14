// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import TeacherTaxProfilePanel from "./TeacherTaxProfilePanel"

const mocks = vi.hoisted(() => ({
  overview: null,
  previewResult: null,
  triggerPreview: null,
  submitProfile: null,
  uploadDocument: null,
}))

vi.mock("@/shared/context/LanguageContext", () => ({
  useLanguage: () => ({
    t: {
      billing: {
        errorCodes: {
          BILLING_TAX_PROFILE_INVALID: "Tax profile invalid (server).",
          BILLING_VAULT_DOCUMENT_INVALID: "Vault document invalid (server).",
        },
        payouts: {
          tax: {
            title: "Tax profile & 08/CK-TNCN",
            subtitle: "Masked tax details and the annual cap.",
            currentProfile: "Current profile",
            upcomingProfile: "Pre-verified next-year profile",
            version: "Version",
            verified: "Verified",
            preVerified: "Pre-verified",
            reviewNote: "Reviewer note",
            capTitle: "08/CK-TNCN annual cap",
            capDesc: "Taxable payout income counted against the annual cap.",
            ytdLabel: "YTD taxable income",
            capLabel: "Annual cap",
            remainingLabel: "Remaining",
            formTitle: "Submit a tax profile",
            uploadTitle: "Upload the 08/CK-TNCN commitment",
            previewTitle: "PIT withholding preview",
            previewPit: "Estimated PIT",
            previewTaxable: "Taxable amount",
            previewRate: "Withholding rate",
            previewReason: "Reason",
            previewDisabled:
              "PIT withholding is currently disabled for your payouts.",
            invalidCccd: "Enter a valid 12-digit citizen ID.",
            invalidDependentCount:
              "Dependents must be a whole number between 0 and 20.",
            submitSuccess: "The tax profile was submitted.",
            submitError: "Could not submit the tax profile. Please try again.",
            uploadSuccess: "The commitment document was uploaded.",
            uploadError:
              "Could not upload the commitment document. Please try again.",
            verificationStatuses: {
              Submitted: "Submitted",
              Verified: "Verified",
              Rejected: "Rejected",
            },
            commitmentStatuses: {
              None: "No 08/CK-TNCN commitment",
              Verified: "Commitment verified",
            },
            taxpayerTypes: {
              ResidentIndividual: "Resident individual",
              NonResidentIndividual: "Non-resident individual",
              CorporateEntity: "Corporate entity",
            },
            fields: {
              taxpayerType: "Taxpayer type",
              personalIdNumber: "Citizen ID (CCCD)",
              taxCode: "Tax code",
              phoneNumber: "Phone number",
              registeredAddress: "Registered address",
              businessName: "Business name",
              dependentCount: "Dependents",
              effectiveFromUtc: "Effective from",
              commitmentStatus: "08/CK-TNCN status",
              commitmentTaxYear: "Commitment tax year",
              commitmentExpiresOn: "Commitment expires on",
            },
            reasons: {
              PolicyDisabled:
                "PIT withholding is disabled by the current policy.",
              Form08CommitmentActive:
                "An active 08/CK-TNCN commitment applies.",
            },
          },
        },
      },
    },
  }),
}))

vi.mock("../api/payoutsApi", () => ({
  useGetInstructorTaxProfileQuery: () => ({
    data: mocks.overview,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: () => {},
  }),
  useSubmitInstructorTaxProfileMutation: () => [
    mocks.submitProfile,
    { isLoading: false },
  ],
  useUploadTaxCommitmentDocumentMutation: () => [
    mocks.uploadDocument,
    { isLoading: false },
  ],
  useLazyGetInstructorTaxPreviewQuery: () => [
    mocks.triggerPreview,
    { isFetching: false },
  ],
}))

const baseProfile = {
  profileVersion: 3,
  taxpayerType: "ResidentIndividual",
  personalIdNumberMasked: "••••••••1234",
  taxCodeMasked: "••••••••5678",
  phoneNumberMasked: "••••••••9012",
  registeredAddressMasked: "•••••••• Hà Nội",
  businessName: null,
  dependentCount: 2,
  commitmentStatus: "None",
  commitmentTaxYear: null,
  commitmentExpiresOn: null,
  verificationStatus: "Verified",
  isActive: true,
  effectiveFromUtc: "2026-01-01T00:00:00Z",
  reviewNote: null,
}

let container
let root

const render = () => {
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root.render(<TeacherTaxProfilePanel />)
  })
  return container
}

const setInputValue = (input, value) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )
  descriptor.set.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

const setSelectValue = (select, value) => {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    "value",
  )
  if (descriptor?.set) {
    descriptor.set.call(select, value)
  } else {
    select.value = value
  }
  select.dispatchEvent(new Event("change", { bubbles: true }))
}

const submitForm = async (form) => {
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  })
}

const submitPreview = async (rendered, grossAmount) => {
  const grossInput = rendered.querySelector("#tax-grossPayoutVnd")
  expect(grossInput).toBeTruthy()
  act(() => {
    setInputValue(grossInput, grossAmount)
  })
  await submitForm(grossInput.closest("form"))
}

describe("TeacherTaxProfilePanel (Ticket #30)", () => {
  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    mocks.overview = null
    mocks.previewResult = null
    mocks.triggerPreview = vi.fn(() => ({
      unwrap: () => Promise.resolve(mocks.previewResult),
    }))
    mocks.submitProfile = vi.fn(() => ({
      unwrap: () => Promise.resolve({}),
    }))
    mocks.uploadDocument = vi.fn(() => ({
      unwrap: () => Promise.resolve({}),
    }))
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    document.body.innerHTML = ""
  })

  it("renders masked PII only, never the raw citizen ID or tax code", () => {
    mocks.overview = {
      currentProfile: baseProfile,
      upcomingProfile: null,
      ytdTaxableIncomeVnd: 0,
      effectiveAnnualCapVnd: 0,
    }
    const rendered = render()

    expect(rendered.textContent).toContain("Current profile")
    expect(rendered.textContent).toContain("••••••••1234")
    expect(rendered.textContent).toContain("••••••••5678")
    expect(rendered.textContent).toContain("••••••••9012")
    expect(rendered.textContent).toContain("Version 3")
    expect(rendered.textContent).toContain("Verified")
  })

  it("shows the pre-verified badge for the next-year upcoming profile", () => {
    mocks.overview = {
      currentProfile: baseProfile,
      upcomingProfile: {
        ...baseProfile,
        profileVersion: 4,
        effectiveFromUtc: "2027-01-01T00:00:00Z",
      },
      ytdTaxableIncomeVnd: 0,
      effectiveAnnualCapVnd: 0,
    }
    const rendered = render()

    expect(rendered.textContent).toContain(
      "Pre-verified next-year profile",
    )
    expect(rendered.textContent).toContain("Pre-verified")
  })

  it("exposes the 08/CK-TNCN YTD cap as an accessible progress bar", () => {
    mocks.overview = {
      currentProfile: baseProfile,
      upcomingProfile: null,
      ytdTaxableIncomeVnd: 90000000,
      effectiveAnnualCapVnd: 100000000,
    }
    const rendered = render()

    const bar = rendered.querySelector('[role="progressbar"]')
    expect(bar).toBeTruthy()
    expect(bar.getAttribute("aria-valuemin")).toBe("0")
    expect(bar.getAttribute("aria-valuemax")).toBe("100000000")
    expect(bar.getAttribute("aria-valuenow")).toBe("90000000")
    expect(bar.getAttribute("aria-label")).toBe("08/CK-TNCN annual cap")
    expect(rendered.textContent).toContain("YTD taxable income")
    expect(rendered.textContent).toContain("08/CK-TNCN annual cap")
  })

  it("submits NonResidentIndividual without a CCCD and clears raw PII", async () => {
    const rendered = render()

    const taxpayerType = rendered.querySelector("#tax-taxpayerType")
    const personalIdNumber = rendered.querySelector("#tax-personalIdNumber")
    const taxCode = rendered.querySelector("#tax-taxCode")
    const phoneNumber = rendered.querySelector("#tax-phoneNumber")
    const registeredAddress = rendered.querySelector("#tax-registeredAddress")

    act(() => {
      setSelectValue(taxpayerType, "NonResidentIndividual")
      setInputValue(taxCode, "0123456789")
      setInputValue(phoneNumber, "0900000000")
      setInputValue(registeredAddress, "123 Le Loi, District 1")
    })

    await submitForm(taxpayerType.closest("form"))

    expect(mocks.submitProfile).toHaveBeenCalledTimes(1)
    const payload = mocks.submitProfile.mock.calls[0][0]
    expect(payload.taxpayerType).toBe("NonResidentIndividual")
    expect(payload.personalIdNumber).toBeNull()

    expect(personalIdNumber.value).toBe("")
    expect(taxCode.value).toBe("")
    expect(phoneNumber.value).toBe("")
    expect(registeredAddress.value).toBe("")
    expect(rendered.textContent).toContain("The tax profile was submitted.")
  })

  it("blocks ResidentIndividual submission without a valid 12-digit CCCD", async () => {
    const rendered = render()

    const taxpayerType = rendered.querySelector("#tax-taxpayerType")
    const personalIdNumber = rendered.querySelector("#tax-personalIdNumber")
    const form = taxpayerType.closest("form")

    expect(taxpayerType.value).toBe("ResidentIndividual")

    await submitForm(form)

    expect(mocks.submitProfile).not.toHaveBeenCalled()
    expect(rendered.textContent).toContain("Enter a valid 12-digit citizen ID.")

    act(() => {
      setInputValue(personalIdNumber, "12345")
    })

    await submitForm(form)

    expect(mocks.submitProfile).not.toHaveBeenCalled()
    expect(rendered.textContent).toContain("Enter a valid 12-digit citizen ID.")
  })

  it("renders 0 ₫ when the PIT preview reports withholdingEnabled: false", async () => {
    mocks.previewResult = {
      withholdingEnabled: false,
      estimatedPitVnd: 0,
      taxableAmountVnd: 0,
      withholdingRateBps: 0,
      ytdTaxableIncomeVnd: 0,
      effectiveAnnualCapVnd: 100000000,
      reason: "PolicyDisabled",
    }
    const rendered = render()

    await submitPreview(rendered, "2000000")

    expect(mocks.triggerPreview).toHaveBeenCalledWith({ grossPayoutVnd: 2000000 })
    expect(rendered.textContent).toContain(
      "PIT withholding is currently disabled for your payouts.",
    )
    expect(rendered.textContent).toContain("0 ₫")
    expect(rendered.textContent).not.toContain("Estimated PIT")
  })

  it("renders the estimated PIT, rate and reason when withholdingEnabled: true", async () => {
    mocks.previewResult = {
      withholdingEnabled: true,
      estimatedPitVnd: 1234500,
      taxableAmountVnd: 15000000,
      withholdingRateBps: 500,
      ytdTaxableIncomeVnd: 15000000,
      effectiveAnnualCapVnd: 100000000,
      reason: "Form08CommitmentActive",
    }
    const rendered = render()

    await submitPreview(rendered, "15000000")

    expect(rendered.textContent).toContain("Estimated PIT")
    expect(rendered.textContent).toContain("Taxable amount")
    expect(rendered.textContent).toContain("Withholding rate")
    expect(rendered.textContent).toContain("5%")
    expect(rendered.textContent).toContain(
      "An active 08/CK-TNCN commitment applies.",
    )
    expect(rendered.textContent).not.toContain(
      "PIT withholding is currently disabled for your payouts.",
    )
  })

  it.each(["-1", "21"])(
    "rejects an out-of-range dependentCount (%s) before calling the API",
    async (value) => {
      const rendered = render()
      const personalIdNumber = rendered.querySelector("#tax-personalIdNumber")
      const dependentCount = rendered.querySelector("#tax-dependentCount")
      const form = dependentCount.closest("form")

      act(() => {
        setInputValue(personalIdNumber, "123456789012")
        setInputValue(dependentCount, value)
      })

      await submitForm(form)

      expect(mocks.submitProfile).not.toHaveBeenCalled()
      expect(rendered.textContent).toContain(
        "Dependents must be a whole number between 0 and 20.",
      )
    },
  )

  it("submits a valid Resident profile with dependentCount and clears raw PII", async () => {
    const rendered = render()
    const personalIdNumber = rendered.querySelector("#tax-personalIdNumber")
    const taxCode = rendered.querySelector("#tax-taxCode")
    const dependentCount = rendered.querySelector("#tax-dependentCount")

    act(() => {
      setInputValue(personalIdNumber, "123456789012")
      setInputValue(taxCode, "0123456789")
      setInputValue(dependentCount, "2")
    })

    await submitForm(dependentCount.closest("form"))

    expect(mocks.submitProfile).toHaveBeenCalledTimes(1)
    expect(mocks.submitProfile.mock.calls[0][0]).toMatchObject({
      taxpayerType: "ResidentIndividual",
      personalIdNumber: "123456789012",
      dependentCount: 2,
    })
    expect(personalIdNumber.value).toBe("")
    expect(taxCode.value).toBe("")
    expect(rendered.textContent).toContain("The tax profile was submitted.")
  })

  it("maps BILLING_TAX_PROFILE_INVALID from the API to the localized error code", async () => {
    mocks.submitProfile = vi.fn(() => ({
      unwrap: () =>
        Promise.reject({ data: { errorCode: "BILLING_TAX_PROFILE_INVALID" } }),
    }))
    const rendered = render()
    const taxpayerType = rendered.querySelector("#tax-taxpayerType")

    act(() => {
      setSelectValue(taxpayerType, "NonResidentIndividual")
    })

    await submitForm(taxpayerType.closest("form"))

    expect(rendered.textContent).toContain("Tax profile invalid (server).")
    expect(rendered.textContent).not.toContain(
      "Could not submit the tax profile. Please try again.",
    )
  })

  it("uploads the Form 08/CK-TNCN commitment document", async () => {
    const rendered = render()
    const fileInput = rendered.querySelector("#tax-commitmentFile")
    const file = new File(["pdf"], "08-CK-TNCN.pdf", {
      type: "application/pdf",
    })

    Object.defineProperty(fileInput, "files", {
      value: [file],
      configurable: true,
    })
    act(() => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
    })

    await submitForm(fileInput.closest("form"))

    expect(mocks.uploadDocument).toHaveBeenCalledTimes(1)
    expect(rendered.textContent).toContain(
      "The commitment document was uploaded.",
    )
  })

  it("maps BILLING_VAULT_DOCUMENT_INVALID on commitment upload", async () => {
    mocks.uploadDocument = vi.fn(() => ({
      unwrap: () =>
        Promise.reject({ data: { errorCode: "BILLING_VAULT_DOCUMENT_INVALID" } }),
    }))
    const rendered = render()
    const fileInput = rendered.querySelector("#tax-commitmentFile")
    const file = new File(["pdf"], "08-CK-TNCN.pdf", {
      type: "application/pdf",
    })

    Object.defineProperty(fileInput, "files", {
      value: [file],
      configurable: true,
    })
    act(() => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }))
    })

    await submitForm(fileInput.closest("form"))

    expect(rendered.textContent).toContain("Vault document invalid (server).")
  })
})

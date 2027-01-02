// @vitest-environment happy-dom
import React, { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

const harness = vi.hoisted(() => ({
  ensureClassMaterialDeck: vi.fn(),
  ensurePersonalMaterialDeck: vi.fn(),
  startPresentation: vi.fn(),
}))

vi.mock("react-hot-toast", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock("@/store/api/presentationApi", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchPresentationPageBlobUrl: vi.fn().mockResolvedValue("blob:http://localhost/page-1"),
    useUploadRoomPresentationMutation: () => [vi.fn(), { isLoading: false }],
    useStartPresentationMutation: () => [harness.startPresentation, { isLoading: false }],
    useTakeoverPresentationMutation: () => [vi.fn(), { isLoading: false }],
    useChangePresentationPageMutation: () => [vi.fn(), { isLoading: false }],
    useClosePresentationMutation: () => [vi.fn(), { isLoading: false }],
    useLazyGetPresentationStateQuery: () => [vi.fn(() => ({ unwrap: async () => ({ active: false }) })), { isFetching: false }],
    useEnsureClassMaterialDeckMutation: () => [harness.ensureClassMaterialDeck, { isLoading: false }],
    useEnsurePersonalMaterialDeckMutation: () => [harness.ensurePersonalMaterialDeck, { isLoading: false }],
  }
})

import { usePresentation } from "./usePresentation"
import { PRESENTATION_DECK_STATUS, PRESENTATION_SOURCE_TYPE } from "@/store/api/presentationApi"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root
let container

const mountHook = async (props) => {
  const ref = { current: null }
  function Probe() {
    const result = usePresentation(props)
    React.useEffect(() => {
      ref.current = result
    })
    return null
  }
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(<Probe />)
  })
  return () => ref.current
}

afterEach(async () => {
  harness.ensureClassMaterialDeck.mockReset()
  harness.ensurePersonalMaterialDeck.mockReset()
  harness.startPresentation.mockReset()
  if (root) {
    await act(async () => {
      root.unmount()
    })
  }
  container?.remove()
})

describe("usePresentation role/room detection & deckStatus semantics", () => {
  it("detects class room and teacher from real VideoCallProvider + backend shapes", async () => {
    const getResult = await mountHook({
      sessionId: 1,
      roomData: {
        id: "class-1",
        isClassRoom: true,
        classId: "1",
        creatorId: 474,
      },
      lkRoom: null,
      user: {
        accountId: 474,
        role: "User",
        accountType: "Teacher",
        isTeacherAccount: true,
      },
      token: "jwt-tok",
      isHost: true,
      t: {},
    })

    expect(getResult().isClassRoom).toBe(true)
    expect(getResult().classId).toBe("1")
    expect(getResult().isTeacher).toBe(true)
    expect(getResult().canStartPresentation).toBe(true)
  })

  it("does not mark a learner with role=User as teacher even in a class room", async () => {
    const getResult = await mountHook({
      sessionId: 1,
      roomData: {
        id: "class-1",
        isClassRoom: true,
        classId: "1",
        creatorId: 474,
      },
      lkRoom: null,
      user: {
        accountId: 39,
        role: "User",
        accountType: "Learner",
        isTeacherAccount: false,
      },
      token: "jwt-tok",
      isHost: false,
      t: {},
    })

    expect(getResult().isClassRoom).toBe(true)
    expect(getResult().isTeacher).toBe(false)
  })

  it("treats deckStatus=2 (READY) as ready and deckStatus=1 (PROCESSING) as requiring ensure", async () => {
    harness.startPresentation.mockImplementation(() => ({
      unwrap: async () => ({
        active: true,
        presentationId: "p-1",
        deckId: 7,
        currentPage: 1,
        pageCount: 2,
      }),
    }))
    harness.ensureClassMaterialDeck.mockImplementation(() => ({
      unwrap: async () => ({ deckId: 99, pageCount: 2 }),
    }))

    const getResult = await mountHook({
      sessionId: 1,
      roomData: { id: "class-1", isClassRoom: true, classId: "1", creatorId: 474 },
      lkRoom: null,
      user: { accountId: 474, role: "User", accountType: "Teacher", isTeacherAccount: true },
      token: "jwt-tok",
      isHost: true,
      t: {},
    })

    await act(async () => {
      await getResult().startFromMaterial({
        sourceType: PRESENTATION_SOURCE_TYPE.CLASS_MATERIAL,
        materialId: 10,
        deckId: 7,
        deckStatus: PRESENTATION_DECK_STATUS.READY,
      })
    })
    expect(harness.ensureClassMaterialDeck).not.toHaveBeenCalled()
    expect(harness.startPresentation).toHaveBeenCalledWith(
      expect.objectContaining({ deckId: 7, sourceId: 10 }),
    )

    await act(async () => {
      await getResult().startFromMaterial({
        sourceType: PRESENTATION_SOURCE_TYPE.CLASS_MATERIAL,
        materialId: 11,
        deckId: 8,
        deckStatus: PRESENTATION_DECK_STATUS.PROCESSING,
      })
    })
    expect(harness.ensureClassMaterialDeck).toHaveBeenCalledWith({
      classId: "1",
      materialId: 11,
    })
  })
})

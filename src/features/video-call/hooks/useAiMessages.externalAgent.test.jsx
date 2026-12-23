// @vitest-environment happy-dom
import React, { act, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RoomEvent } from "livekit-client"

globalThis.IS_REACT_ACT_ENVIRONMENT = true

vi.mock("react-redux", () => ({
  useSelector: (selector) =>
    selector({
      videoCall: {
        callInfo: {
          apiRoomId: 353,
          roomId: 353,
          sessionId: 3081,
          user: { accountId: 101 },
        },
      },
    }),
}))

import {
  clearExternalAgentAuthContext,
  clearPendingExternalAgentTargets,
  registerPendingExternalAgentTarget,
  useAiMessages,
} from "./useAiMessages"

const LONE_SURROGATE_REGEX =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

const createFakeLkRoom = (remoteParticipants = []) => {
  const listeners = new Map()
  return {
    remoteParticipants,
    on: vi.fn((event, cb) => {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(cb)
    }),
    off: vi.fn((event, cb) => {
      listeners.get(event)?.delete(cb)
    }),
    emitData(topic, payloadObj, participant = null) {
      const encoded = new TextEncoder().encode(JSON.stringify(payloadObj))
      for (const cb of listeners.get(RoomEvent.DataReceived) || []) {
        cb(encoded, participant, undefined, topic)
      }
    },
  }
}

let mounted = null

const Harness = ({ hookRef, lkRoom, currentUserId, externalAgentAuth }) => {
  const result = useAiMessages(lkRoom, currentUserId, externalAgentAuth)
  useEffect(() => {
    hookRef.current = result
  })
  return null
}

const renderUseAiMessages = async ({
  lkRoom,
  currentUserId = 101,
  externalAgentAuth = {},
}) => {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const root = createRoot(container)
  const hookRef = { current: null }
  await act(async () => {
    root.render(
      <Harness
        hookRef={hookRef}
        lkRoom={lkRoom}
        currentUserId={currentUserId}
        externalAgentAuth={externalAgentAuth}
      />,
    )
  })
  mounted = { container, root }
  return () => hookRef.current
}

beforeEach(() => {
  sessionStorage.clear()
  clearPendingExternalAgentTargets()
  clearExternalAgentAuthContext()
})

afterEach(async () => {
  clearPendingExternalAgentTargets()
  clearExternalAgentAuthContext()
  if (mounted?.root) {
    await act(async () => mounted.root.unmount())
    mounted.container.remove()
  }
  mounted = null
})

describe("useAiMessages external-agent security & caps", () => {
  const verifiedAgentParticipant = {
    identity: "ext-agent-353-101-a1",
    name: "OpenClaw Bot",
    metadata: JSON.stringify({
      is_external_agent: true,
      agent_id: "a1",
      owner_account_id: 101,
    }),
  }

  describe("private external-agent-response", () => {
    it("drops packet when questioner is missing or empty (fail closed)", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "Missing questioner",
            is_public: false,
          },
          verifiedAgentParticipant,
        )
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "Empty questioner",
            questioner: "",
            is_public: false,
          },
          verifiedAgentParticipant,
        )
      })

      expect(getHook().aiMessages).toEqual([])
    })

    it("drops packet when questioner does not match currentUserId", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "For someone else",
            questioner: "202",
            is_public: false,
          },
          verifiedAgentParticipant,
        )
      })

      expect(getHook().aiMessages).toEqual([])
    })

    it("drops packet when participant is missing or not an external agent", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      await act(async () => {
        // Missing participant
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "No participant",
            questioner: "101",
            is_public: false,
          },
          null,
        )
        // Regular member spoofing external-agent-response
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "Fake Bot",
            mode: "catch_up",
            summary: "Member spoof",
            questioner: "101",
            is_public: false,
          },
          { identity: "202", name: "Regular Member", metadata: "{}" },
        )
      })

      expect(getHook().aiMessages).toEqual([])
    })

    it("drops packet when participant.identity does not match registered pending target agentIdentity", async () => {
      const otherConnectedAgent = {
        identity: "ext-agent-353-202-b2",
        name: "Other Bot",
        metadata: JSON.stringify({ is_external_agent: true }),
      }
      const lkRoom = createFakeLkRoom([
        verifiedAgentParticipant,
        otherConnectedAgent,
      ])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
            { agentIdentity: "ext-agent-353-202-b2" },
          ],
        },
      })

      registerPendingExternalAgentTarget(
        "req-pin-1",
        "ext-agent-353-101-a1",
      )

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            request_id: "req-pin-1",
            agent_name: "Other Bot",
            mode: "catch_up",
            summary: "Wrong bot hijacking request_id",
            questioner: "101",
            is_public: false,
          },
          otherConnectedAgent,
        )
      })

      expect(getHook().aiMessages).toEqual([])
    })

    it("accepts packet when questioner matches currentUserId and participant matches verified connected agent target", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      registerPendingExternalAgentTarget(
        "req-pin-ok",
        "ext-agent-353-101-a1",
      )

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            request_id: "req-pin-ok",
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "Verified private summary",
            questioner: "101",
            is_public: false,
          },
          verifiedAgentParticipant,
        )
      })

      const responseMsg = getHook().aiMessages.find((m) =>
        m.id.endsWith("-response"),
      )
      expect(responseMsg).toBeDefined()
      expect(responseMsg.message).toBe("Verified private summary")
      expect(responseMsg.isPublic).toBe(false)
      expect(responseMsg.agentIdentity).toBe("ext-agent-353-101-a1")
    })
  })

  describe("public external-agent-response", () => {
    it("drops public packet sent by a regular member", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
          hostAccountId: 10,
          coHostAccountId: 20,
        },
      })

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "Spoof Bot",
            mode: "catch_up",
            summary: "Member forged public summary",
            is_public: true,
          },
          { identity: "303", name: "Plain Member", metadata: "{}" },
        )
      })

      expect(getHook().aiMessages).toEqual([])
    })

    it("drops public packet sent by a disconnected or unregistered ext-agent-* not in connectedExternalAgents", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
          hostAccountId: 10,
        },
      })

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "Rogue Bot",
            mode: "catch_up",
            summary: "Unregistered bot broadcast",
            is_public: true,
          },
          {
            identity: "ext-agent-353-999-rogue",
            name: "Rogue Bot",
            metadata: JSON.stringify({ is_external_agent: true }),
          },
        )
      })

      expect(getHook().aiMessages).toEqual([])
    })

    it("accepts public packet sent by a verified connected external agent", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 202,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "Public summary from connected agent",
            is_public: true,
          },
          verifiedAgentParticipant,
        )
      })

      const responseMsg = getHook().aiMessages.find((m) =>
        m.id.endsWith("-response"),
      )
      expect(responseMsg).toBeDefined()
      expect(responseMsg.message).toBe("Public summary from connected agent")
      expect(responseMsg.isPublic).toBe(true)
    })

    it("accepts public packet sent by verified Host or ai_summary co-host and preserves sharedBy attribution", async () => {
      const lkRoom = createFakeLkRoom([])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 202,
        externalAgentAuth: {
          connectedExternalAgents: [],
          hostAccountId: 10,
          coHostAccountId: 20,
        },
      })

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            agent_identity: "ext-agent-353-10-a1",
            mode: "catch_up",
            summary: "Host shared summary",
            shared_by_name: "Host Minh",
            is_public: true,
          },
          {
            identity: "10",
            name: "Host Minh",
            attributes: { account_id: "10" },
          },
        )
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            agent_identity: "ext-agent-353-20-a2",
            mode: "action_items",
            summary: "CoHost shared summary",
            is_public: true,
          },
          {
            identity: "20",
            name: "CoHost Lan",
            attributes: { account_id: "20" },
          },
        )
      })

      const responses = getHook().aiMessages.filter((m) =>
        m.id.endsWith("-response"),
      )
      expect(responses).toHaveLength(2)
      expect(responses[0].message).toBe("Host shared summary")
      expect(responses[0].sharedBy).toBe("Host Minh")
      expect(responses[1].message).toBe("CoHost shared summary")
      expect(responses[1].sharedBy).toBe("CoHost Lan")
    })
  })

  describe("payload length caps", () => {
    it("truncates incoming summary > 8000 chars safely without leaving lone UTF-16 surrogates", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      // Place a surrogate-pair emoji ("🚀", 2 UTF-16 code units) straddling index 7999..8000
      const oversizedSummary = `${"a".repeat(7999)}🚀${"b".repeat(500)}`

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: oversizedSummary,
            questioner: "101",
            is_public: false,
          },
          verifiedAgentParticipant,
        )
      })

      const responseMsg = getHook().aiMessages.find((m) =>
        m.id.endsWith("-response"),
      )
      expect(responseMsg).toBeDefined()
      expect(responseMsg.message.length).toBeLessThanOrEqual(8000)
      expect(responseMsg.message.length).toBe(7999)
      expect(responseMsg.message).not.toMatch(LONE_SURROGATE_REGEX)
    })

    it("bounds follow_up_questions to <= 5 items and <= 200 chars each", async () => {
      const lkRoom = createFakeLkRoom([verifiedAgentParticipant])
      const getHook = await renderUseAiMessages({
        lkRoom,
        currentUserId: 101,
        externalAgentAuth: {
          connectedExternalAgents: [
            { agentIdentity: "ext-agent-353-101-a1" },
          ],
        },
      })

      const longQuestion = `${"q".repeat(199)}🚀${"z".repeat(50)}`
      const oversizedQuestions = Array.from({ length: 8 }, (_, idx) =>
        idx === 0 ? longQuestion : `Follow up ${idx} ${"x".repeat(220)}`,
      )

      await act(async () => {
        lkRoom.emitData(
          "external-agent-response",
          {
            agent_name: "OpenClaw Bot",
            mode: "catch_up",
            summary: "Bounded follow ups",
            follow_up_questions: oversizedQuestions,
            questioner: "101",
            is_public: false,
          },
          verifiedAgentParticipant,
        )
      })

      const responseMsg = getHook().aiMessages.find((m) =>
        m.id.endsWith("-response"),
      )
      expect(responseMsg).toBeDefined()
      expect(responseMsg.followUpSuggestions).toHaveLength(5)
      responseMsg.followUpSuggestions.forEach((item) => {
        expect(item.length).toBeLessThanOrEqual(200)
        expect(item).not.toMatch(LONE_SURROGATE_REGEX)
      })
      expect(responseMsg.followUpSuggestions[0].length).toBe(199)
    })
  })
})

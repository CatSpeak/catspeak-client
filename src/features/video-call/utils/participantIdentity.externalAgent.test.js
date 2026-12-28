import { describe, expect, it } from "vitest"
import {
  isExternalAiAgent,
  isHumanParticipant,
  isNonHumanParticipant,
} from "./participantIdentity"

describe("participantIdentity external AI agent detection", () => {
  it("classifies external AI agents by metadata, attributes, or ext-agent- prefix as non-human external agents", () => {
    const byMeta = {
      identity: "ext-agent-101-20-abc123",
      name: "My Notetaker",
      metadata: JSON.stringify({ is_external_agent: true, agent_name: "My Notetaker", owner_account_id: 20 }),
    }
    const byAttr = {
      identity: "custom-bot-1",
      name: "Attr Bot",
      attributes: { is_external_agent: "true", owner_account_id: "20" },
    }
    const byPrefix = {
      identity: "ext-agent-101-20-xyz789",
      name: "Prefix Bot",
    }

    for (const p of [byMeta, byAttr, byPrefix]) {
      expect(isNonHumanParticipant(p)).toBe(true)
      expect(isHumanParticipant(p)).toBe(false)
      expect(isExternalAiAgent(p)).toBe(true)
    }
  })

  it("does not classify human users or internal assistant-stt as external AI agents", () => {
    const human = { identity: "101", name: "Quang", metadata: "{}" }
    const sttAgent = {
      identity: "room-stt-101",
      name: "STT Agent",
      metadata: JSON.stringify({ is_stt_agent: true }),
    }

    expect(isExternalAiAgent(human)).toBe(false)
    expect(isHumanParticipant(human)).toBe(true)
    expect(isExternalAiAgent(sttAgent)).toBe(false)
    expect(isNonHumanParticipant(sttAgent)).toBe(true)
  })
})

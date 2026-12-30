import { describe, expect, it } from "vitest"
import { createVisit, lobbySpawnForIndex } from "./visit"
import { createPlan } from "./world/lobby/loungePlan"
import { canStand } from "./world/core/walk"

const rooms5 = ["learningResources", "exploreCourses", "workspace", "community", "catSpeak"]
const rooms6 = ["learningResources", "exploreCourses", "aiTutor", "workspace", "community", "catSpeak"]

describe("visit lobby spawn ring and bot filtering", () => {
  it("excludes external AI agents and STT bots from multiplayer spawn ordering", () => {
    const soloWithBots = {
      localParticipant: { identity: "user-a" },
      remoteParticipants: new Map([
        ["ext-agent-1-9-abc", { identity: "ext-agent-1-9-abc", attributes: { is_external_agent: "true" } }],
        ["room-stt-1", { identity: "room-stt-1", isAgent: true }],
        ["agent-assistant", {}],
      ]),
    }
    const soloVisit = createVisit(soloWithBots)
    expect(soloVisit.poses.lobby).toBeUndefined()

    const withHumansAndBots = {
      localParticipant: { identity: "user-b" },
      remoteParticipants: new Map([
        ["ext-agent-1-2-xyz", { identity: "ext-agent-1-2-xyz", metadata: JSON.stringify({ is_external_agent: true }) }],
        ["agent-stt", { identity: "agent-stt", isAgent: true }],
        ["user-a", { identity: "user-a" }],
        ["user-c", { identity: "user-c" }],
      ]),
    }
    const visit = createVisit(withHumansAndBots)
    // Sorted humans: ["user-a", "user-b", "user-c"] -> index 1
    expect(visit.poses.lobby).toEqual(lobbySpawnForIndex(1))
  })

  it("places 100+ players on concentric valid lobby rings avoiding center desk and stools without collapsing to [0, 5.55]", () => {
    const plan5 = createPlan(rooms5)
    const plan6 = createPlan(rooms6)
    const positions = []

    for (let i = 0; i < 100; i++) {
      const pose = lobbySpawnForIndex(i)
      const radius = Math.hypot(pose.x, pose.z)
      expect(radius).toBeGreaterThanOrEqual(3.8)
      expect(radius).toBeLessThanOrEqual(8.5)
      expect(canStand(plan5, pose.x, pose.z), `5-room slot ${i} (${pose.x}, ${pose.z})`).toBe(true)
      expect(canStand(plan6, pose.x, pose.z), `6-room slot ${i} (${pose.x}, ${pose.z})`).toBe(true)
      expect(pose.x === 0 && pose.z === 5.55).toBe(false)
      expect(pose.yaw).toBeCloseTo(Math.atan2(pose.x, pose.z), 3)
      positions.push(pose)
    }

    // Verify all 100 players have comfortable separation (> 0.9m)
    let minDist = Infinity
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const d = Math.hypot(positions[i].x - positions[j].x, positions[i].z - positions[j].z)
        if (d < minDist) minDist = d
      }
    }
    expect(minDist).toBeGreaterThan(0.9)

    // Overflow indices (>106) also stay walkable in both 5-room and 6-room lobbies
    for (let i = 106; i < 120; i++) {
      const pose = lobbySpawnForIndex(i)
      expect(canStand(plan5, pose.x, pose.z), `overflow 5-room slot ${i}`).toBe(true)
      expect(canStand(plan6, pose.x, pose.z), `overflow 6-room slot ${i}`).toBe(true)
    }
  })
})

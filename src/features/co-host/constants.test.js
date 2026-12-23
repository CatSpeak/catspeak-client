import test from "node:test"
// eslint-disable-next-line import/no-unresolved
import assert from "node:assert/strict"

import {
  CO_HOST_ALL,
  CO_HOST_GROUPS,
  CO_HOST_PERMISSIONS,
  CO_HOST_PERMISSION_LABELS,
  CO_HOST_PERMISSION_LABELS_ROOM,
  CO_HOST_PERMISSION_META,
  CO_HOST_PERMISSION_HELPERS_ROOM,
  countByGroup,
  isPermissionAllowedForRoomType,
} from "./constants.js"

const ALL_CODES = Object.values(CO_HOST_PERMISSIONS)

test("catalog has 20 unique codes shared with the backend", () => {
  assert.equal(ALL_CODES.length, 20)
  assert.equal(new Set(ALL_CODES).size, 20)
  assert.equal(CO_HOST_ALL.length, 20)
  assert.deepEqual([...CO_HOST_ALL].sort(), [...ALL_CODES].sort())
})

test("every code belongs to exactly one group and each group total is correct", () => {
  const grouped = CO_HOST_GROUPS.flatMap((g) => g.permissions)
  assert.equal(grouped.length, 20)
  assert.equal(new Set(grouped).size, 20)
  assert.deepEqual([...grouped].sort(), [...CO_HOST_ALL].sort())

  for (const g of CO_HOST_GROUPS) {
    assert.equal(g.total, g.permissions.length, `group ${g.id} total`)
  }
  const security = CO_HOST_GROUPS.find((g) => g.id === "room_security")
  assert.equal(security?.total, 7)

  const counts = countByGroup(CO_HOST_ALL)
  for (const g of CO_HOST_GROUPS) {
    assert.equal(counts[g.id], g.total, `countByGroup ${g.id}`)
  }
})

test("the split moderation codes are their own entries", () => {
  const moderation = CO_HOST_GROUPS.find((g) => g.id === "member_moderation")
  assert.ok(moderation, "member_moderation group exists")
  assert.deepEqual(moderation.permissions, [
    CO_HOST_PERMISSIONS.CAMERA_OFF_ALL,
    CO_HOST_PERMISSIONS.BLOCK_ALL_MICS,
    CO_HOST_PERMISSIONS.LOWER_ALL_HANDS,
    CO_HOST_PERMISSIONS.RESTRICT_CHAT,
    CO_HOST_PERMISSIONS.RESTRICT_VOICE,
    CO_HOST_PERMISSIONS.STOP_MEMBER_SHARE,
  ])
  // allow_member_recording and ai_summary sit in room_security.
  const security = CO_HOST_GROUPS.find((g) => g.id === "room_security")
  assert.ok(security.permissions.includes(CO_HOST_PERMISSIONS.ALLOW_MEMBER_RECORDING))
  assert.ok(security.permissions.includes(CO_HOST_PERMISSIONS.AI_SUMMARY))
})

test("ai_summary permission is defined across catalog maps and restricted to custom rooms", () => {
  assert.equal(CO_HOST_PERMISSIONS.AI_SUMMARY, "ai_summary")
  assert.ok(CO_HOST_ALL.includes(CO_HOST_PERMISSIONS.AI_SUMMARY))
  assert.ok(CO_HOST_PERMISSION_LABELS[CO_HOST_PERMISSIONS.AI_SUMMARY])
  assert.ok(CO_HOST_PERMISSION_LABELS_ROOM[CO_HOST_PERMISSIONS.AI_SUMMARY])
  assert.ok(CO_HOST_PERMISSION_META[CO_HOST_PERMISSIONS.AI_SUMMARY])
  assert.ok(CO_HOST_PERMISSION_HELPERS_ROOM[CO_HOST_PERMISSIONS.AI_SUMMARY])

  assert.equal(isPermissionAllowedForRoomType("ai_summary", "room"), true)
  assert.equal(isPermissionAllowedForRoomType("ai_summary", "class"), false)
  assert.equal(isPermissionAllowedForRoomType(CO_HOST_PERMISSIONS.MIC_TOGGLE, "room"), true)
  assert.equal(isPermissionAllowedForRoomType(CO_HOST_PERMISSIONS.MIC_TOGGLE, "class"), true)
})

test("every code has a label, a helper and icon meta in both room types", () => {
  for (const code of CO_HOST_ALL) {
    assert.ok(CO_HOST_PERMISSION_LABELS[code], `class label ${code}`)
    assert.ok(CO_HOST_PERMISSION_LABELS_ROOM[code], `room label ${code}`)
    assert.ok(CO_HOST_PERMISSION_META[code], `meta ${code}`)
    assert.ok(CO_HOST_PERMISSION_META[code].helper, `class helper ${code}`)
    assert.ok(CO_HOST_PERMISSION_HELPERS_ROOM[code], `room helper ${code}`)
  }
})

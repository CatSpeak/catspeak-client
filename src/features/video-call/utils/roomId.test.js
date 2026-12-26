import { test } from "vitest"
import assert from "@/shared/test-utils/nodeAssertStrict"
import { resolveNumericRoomId } from "./roomId.js"

test("resolveNumericRoomId accepts positive integers and numeric strings", () => {
  assert.equal(resolveNumericRoomId(42), 42)
  assert.equal(resolveNumericRoomId("42"), 42)
  assert.equal(resolveNumericRoomId(null, 99), 99)
  assert.equal(resolveNumericRoomId("class-42", "77"), 77)
})

test("resolveNumericRoomId rejects class-prefixed, zero, negative, NaN, and non-numeric values", () => {
  for (const invalid of ["class-42", 0, "0", "00", -5, "-5", NaN, 4.2, "4.2", "42abc", " 42 ", "", null, undefined]) {
    assert.equal(resolveNumericRoomId(invalid), null, `expected null for ${String(invalid)}`)
  }
})

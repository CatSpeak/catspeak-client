import { describe, expect, it, vi } from "vitest"
import { fetchAllVocabularies } from "./interactiveScriptApi"

const page = (ids, totalPages) => ({
  data: {
    items: ids.map((id) => ({ id })),
    pagination: { totalPages },
  },
})

describe("fetchAllVocabularies", () => {
  it("reads every page at the server's 100-word limit", async () => {
    const baseQuery = vi
      .fn()
      .mockResolvedValueOnce(page([1, 2], 3))
      .mockResolvedValueOnce(page([3, 4], 3))
      .mockResolvedValueOnce(page([5], 3))

    const result = await fetchAllVocabularies(baseQuery)

    expect(baseQuery).toHaveBeenCalledTimes(3)
    expect(baseQuery.mock.calls.map(([args]) => args.params)).toEqual([
      { PageNumber: 1, PageSize: 100 },
      { PageNumber: 2, PageSize: 100 },
      { PageNumber: 3, PageSize: 100 },
    ])
    expect(result.data.items.map((item) => item.id)).toEqual([1, 2, 3, 4, 5])
    expect(result.data.totalCount).toBe(5)
  })

  it("stops after one call when there is no pagination info", async () => {
    const baseQuery = vi.fn().mockResolvedValue({ data: { items: [{ id: 1 }] } })

    const result = await fetchAllVocabularies(baseQuery)

    expect(baseQuery).toHaveBeenCalledTimes(1)
    expect(result.data.items).toHaveLength(1)
  })

  it("returns the error so the caller can fall back", async () => {
    const error = { status: 500 }
    const baseQuery = vi
      .fn()
      .mockResolvedValueOnce(page([1], 2))
      .mockResolvedValueOnce({ error })

    const result = await fetchAllVocabularies(baseQuery)

    expect(result).toEqual({ error })
  })
})

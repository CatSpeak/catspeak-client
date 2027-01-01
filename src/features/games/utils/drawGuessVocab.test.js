import { describe, expect, it } from "vitest"

import {
  extractTextFromDocxXml,
  parseVocabText,
  pickNextDrawer,
  pickVocabChoices,
  markVocabWordUsed,
  readVocabFile,
} from "./drawGuessVocab"

describe("drawGuessVocab", () => {
  it("parses pasted lists, strips bullets and de-duplicates", () => {
    const words = parseVocabText("1. con mèo\n- Con Mèo\n• bánh mì, xe đạp;  \n\n(3) cầu vồng")
    expect(words).toEqual(["con mèo", "bánh mì", "xe đạp", "cầu vồng"])
  })

  it("extracts paragraphs from docx xml", () => {
    const xml =
      "<w:p><w:r><w:t>apple</w:t></w:r></w:p><w:p><w:r><w:t>Tom &amp; Jerry</w:t></w:r></w:p>"
    expect(parseVocabText(extractTextFromDocxXml(xml))).toEqual(["apple", "Tom & Jerry"])
  })

  it("rejects unsupported and empty files", async () => {
    await expect(readVocabFile({ name: "a.pdf", size: 10 })).rejects.toThrow("unsupported")
    await expect(
      readVocabFile({ name: "a.txt", size: 10, text: async () => "  \n " }),
    ).rejects.toThrow("empty")
  })

  it("picks 2 distinct words without repeats until the list is exhausted", () => {
    const words = ["a", "b", "c", "d"]
    const used = new Set()
    const first = pickVocabChoices(words, used)
    first.forEach((w) => markVocabWordUsed(used, w))
    const second = pickVocabChoices(words, used)
    expect(new Set([...first, ...second]).size).toBe(4)
  })

  it("rotates drawers without repeats until everyone drew", () => {
    const players = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const drawn = new Set()
    const ids = [0, 1, 2].map(() => pickNextDrawer(players, drawn).id)
    expect(new Set(ids).size).toBe(3)
    const next = pickNextDrawer(players, drawn, ids[2])
    expect(next.id).not.toBe(ids[2])
  })
})

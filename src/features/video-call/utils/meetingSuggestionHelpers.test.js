import { describe, expect, it } from "vitest"
import { TOPIC_SUGGESTIONS_DATASET } from "../data/meetingSuggestionsDataset.js"
import {
  formatSuggestionItem,
  resolveSuggestionIcon,
} from "./meetingSuggestionHelpers"

describe("meetingSuggestionHelpers — Japanese support", () => {
  it("uses the Japanese translation as the target text", () => {
    const formatted = formatSuggestionItem(
      {
        id: "movies_01",
        level: "simple",
        vi: "Bộ phim gần đây nhất bạn xem là gì?",
        en: "What is the latest movie you watched?",
        zh: "你最近看的一部电影是什么？",
        ja: "最近見た映画は何ですか？",
      },
      "🎬",
      "ja",
    )

    expect(formatted.targetText).toBe("最近見た映画は何ですか？")
    expect(formatted.displayText).toContain("最近見た映画は何ですか？")
  })

  it("falls back to English when a Japanese string is missing", () => {
    const formatted = formatSuggestionItem(
      { id: "x", level: "simple", vi: "Xin chào", en: "Hello" },
      "🎓",
      "ja",
    )

    expect(formatted.targetText).toBe("Hello")
  })
})

describe("meetingSuggestionHelpers — per-question icons", () => {
  it("does not borrow the requested topic icon when backfilling another topic", () => {
    // travel_01 belongs to the Travel topic and carries its own 🎓 icon; when a
    // Food topic backfills it, it must not render the 🍜 fallback.
    const travelQuestion = TOPIC_SUGGESTIONS_DATASET.travel.questions[0]
    const formatted = formatSuggestionItem(travelQuestion, "🍜", "en")

    expect(formatted.icon).toBe("🎓")
  })

  it("resolves the icon from the question's own topic", () => {
    const musicQuestion = TOPIC_SUGGESTIONS_DATASET.music.questions[0]

    expect(resolveSuggestionIcon(musicQuestion, "🍜")).toBe("🎵")
  })
})

describe("meetingSuggestionsDataset — Japanese completeness", () => {
  it("covers all 21 topics with topic names and every question translated", () => {
    const topics = Object.values(TOPIC_SUGGESTIONS_DATASET)

    expect(topics).toHaveLength(21)
    topics.forEach((topic) => {
      expect(topic.nameJa, `topic ${topic.topicId}`).toBeTruthy()
      expect(topic.questions.length).toBeGreaterThan(0)
      topic.questions.forEach((question) => {
        expect(question.ja, `question ${question.id}`).toBeTruthy()
      })
    })
  })
})

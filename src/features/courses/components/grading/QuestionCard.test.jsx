// @vitest-environment happy-dom
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import QuestionCard from "./QuestionCard"
import { translations } from "@/shared/i18n"

const makeHandlers = () => ({
  handleAddOption: vi.fn(),
  handleAudioUpload: vi.fn(),
  handleCopyQuestion: vi.fn(),
  handleDeleteQuestion: vi.fn(),
  handleDragEnd: vi.fn(),
  handleDragOver: vi.fn(),
  handleDragStart: vi.fn(),
  handleFillInBlankAnswerChange: vi.fn(),
  handleMaxWordCountChange: vi.fn(),
  handleMediaUpload: vi.fn(),
  handleMoveQuestion: vi.fn(),
  handleMultipleCorrectAnswerToggle: vi.fn(),
  handleOptionTextChange: vi.fn(),
  handleQuestionContentChange: vi.fn(),
  handleQuestionTypeChange: vi.fn(),
  handleRemoveAudio: vi.fn(),
  handleRemoveMedia: vi.fn(),
  handleRemoveOption: vi.fn(),
  handleRequiredToggle: vi.fn(),
  handleScoreChange: vi.fn(),
  handleSingleCorrectAnswer: vi.fn(),
  handleSkillTagChange: vi.fn(),
  handleTipTextChange: vi.fn(),
  setDraggableIndex: vi.fn(),
  toggleCollapse: vi.fn(),
})

const renderCard = (questionOverrides = {}) =>
  renderToStaticMarkup(
    <QuestionCard
      question={{
        id: "q-1",
        type: "MultipleChoiceSingle",
        content: "Choose the correct answer",
        options: ["A", "B"],
        correctAnswers: ["0"],
        score: 1,
        required: true,
        ...questionOverrides,
      }}
      index={0}
      total={1}
      collapsed={false}
      isDragged={false}
      isDraggable={false}
      ce={translations.en.courses.createExam}
      handlers={makeHandlers()}
    />,
  )

describe("QuestionCard Responsive, A11y & Safe Media URLs (M3B)", () => {
  it("wraps controls cleanly without sm:flex-none and exposes aria-label on question type select", () => {
    const html = renderCard()

    expect(html).toContain("flex-wrap")
    expect(html).not.toContain("sm:flex-none")
    expect(html).toContain(`aria-label="${translations.en.courses.createExam.questionTypeLabel}"`)
  })

  it.each([
    "blob:null/123",
    "blob:https://evil.example/123",
    "javascript:alert(1)",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "//evil.example/x.png",
    "/\\evil.example/x.png",
    `blob:${window.location.origin}/123\u0000`,
  ])("rejects unsafe mediaUrl and audioUrl (%s)", (unsafeUrl) => {
    const html = renderCard({
      mediaUrl: unsafeUrl,
      imageUrl: unsafeUrl,
      audioUrl: unsafeUrl,
    })

    expect(html).not.toContain("<img")
    expect(html).not.toContain("<audio")
  })

  it("renders same-origin blob:, resolves protected /api/media/ through auth, and keeps https:// + safe raster data: image/audio URLs", () => {
    const sameOriginBlobImg = `blob:${window.location.origin}/img-123`
    const sameOriginBlobAudio = `blob:${window.location.origin}/audio-123`

    const blobHtml = renderCard({
      mediaUrl: sameOriginBlobImg,
      audioUrl: sameOriginBlobAudio,
    })
    expect(blobHtml).toContain("<img")
    expect(blobHtml).toContain(`src="${sameOriginBlobImg}"`)
    expect(blobHtml).toContain("<audio")
    expect(blobHtml).toContain(`src="${sameOriginBlobAudio}"`)

    // Protected media must not be rendered before the authenticated hook
    // resolves it to a same-origin object URL.
    const relativeHtml = renderCard({
      mediaUrl: "/api/media/questions/1.png",
      audioUrl: "/api/media/questions/1.mp3",
    })
    expect(relativeHtml).toContain("<img")
    expect(relativeHtml).toContain("<audio")
    expect(relativeHtml).not.toContain('src="/api/media/questions/1.png"')
    expect(relativeHtml).not.toContain('src="/api/media/questions/1.mp3"')
    expect(relativeHtml).not.toContain("src=")

    const httpsHtml = renderCard({
      mediaUrl: "https://cdn.example.com/q.png",
      audioUrl: "https://cdn.example.com/q.mp3",
    })
    expect(httpsHtml).toContain(`src="https://cdn.example.com/q.png"`)
    expect(httpsHtml).toContain(`src="https://cdn.example.com/q.mp3"`)

    const rasterDataUrl = "data:image/png;base64,iVBORw0KGgo="
    const dataImgHtml = renderCard({
      mediaUrl: rasterDataUrl,
      audioUrl: "data:audio/mpeg;base64,AAAA",
    })
    expect(dataImgHtml).toContain(`src="${rasterDataUrl}"`)
    expect(dataImgHtml).not.toContain("<audio")
  })
})

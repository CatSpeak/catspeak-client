import React, { useState } from "react"
import { ChevronLeft, ChevronRight, Eye, EyeOff, Play, Volume2 } from "lucide-react"
import { countExamWords, fillRange, SPEAKER_NAMES, transcriptLines } from "../../utils/exam"
import { useSpeak } from "../../hooks/useSpeech"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import { BTN_GHOST, BTN_SECONDARY, INPUT, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import ExamBlock from "./ExamBlock"
import { ExamChart, ExamText } from "./examShared"

/** Thanh audio của phần nghe. Thi thật: chỉ hiện trạng thái. Luyện tập: nghe lại phần này, xem lời thoại. */
const AudioBar = ({ audio, practice, onReplay, showTranscript, onToggleTranscript, playsLabel }) => {
  const r = useLearnText().exam.room
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
      <Volume2 size={18} className={audio.playing ? "animate-pulse" : ""} aria-hidden="true" />
      <span className="flex-1" aria-live="polite">
        {audio.playing ? r.playing : playsLabel}
      </span>
      {practice && (
        <>
          <button type="button" onClick={onReplay} className={`${BTN_GHOST} !h-8`}>
            <Play size={14} aria-hidden="true" />
            {r.play}
          </button>
          <button type="button" onClick={onToggleTranscript} className={`${BTN_GHOST} !h-8`}>
            {showTranscript ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
            {showTranscript ? r.hideTranscript : r.transcript}
          </button>
        </>
      )}
    </div>
  )
}

const Transcript = ({ exam, part }) => (
  <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--g-line)] p-4 text-sm">
    {transcriptLines(exam, part).map(([who, text], i) => (
      <p key={i} className={`mb-1 ${TEXT_STRONG}`}>
        <b className={TEXT_MUTED}>{SPEAKER_NAMES[who] || who}:</b> <span lang={exam.lang}>{text}</span>
      </p>
    ))}
  </div>
)

/**
 * Phần nghe/đọc: tab các part, rồi nội dung part. Bài đọc dài (`passage`) chia 2 cột từ `lg`:
 * bài đọc cuộn riêng bên trái, câu hỏi bên phải, giống màn thi trên máy.
 */
export const ObjectiveSection = ({
  exam,
  section,
  partIndex,
  onPart,
  answers,
  onAnswer,
  practice,
  audio,
  onReplay,
  playsLabel,
}) => {
  const r = useLearnText().exam.room
  const [showTranscript, setShowTranscript] = useState(false)
  const { sec, items } = section
  const part = sec.parts[partIndex]
  const partItems = items.filter((it) => it.pi === partIndex)
  const blocks = (part.blocks || []).map((block, bi) => (
    <ExamBlock
      key={bi}
      exam={exam}
      block={block}
      items={partItems.filter((it) => it.bi === bi)}
      answers={answers}
      onAnswer={onAnswer}
      showTranscript={practice && showTranscript}
      playingQid={audio.qid}
    />
  ))

  return (
    <div className="flex flex-col gap-5">
      {sec.parts.length > 1 && (
        <div role="tablist" className="flex flex-wrap gap-2">
          {sec.parts.map((p, pi) => {
            const its = items.filter((it) => it.pi === pi)
            const done = its.filter((it) => answers[it.id] !== undefined && answers[it.id] !== "").length
            return (
              <button
                key={pi}
                type="button"
                role="tab"
                aria-selected={pi === partIndex}
                onClick={() => onPart(pi)}
                className={`rounded-xl border px-3 py-1.5 text-left text-sm cursor-pointer ${
                  pi === partIndex
                    ? "border-[var(--g-red)] bg-[var(--g-chip)] font-semibold"
                    : "border-[var(--g-line)] bg-[var(--g-card)] hover:border-[var(--g-muted)]"
                } ${TEXT_STRONG}`}
              >
                {p.n}{" "}
                <span className={`text-xs ${TEXT_MUTED}`}>
                  {done}/{its.length}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className={`${PANEL} flex flex-col gap-4 p-5 lg:p-6`}>
        <div>
          <h2 className={`text-lg font-bold ${TEXT_STRONG}`} lang={exam.lang}>
            {part.h || part.n}
          </h2>
          {part.bn && <p className={`text-sm ${TEXT_MUTED}`}>{fillRange(part.bn, partItems)}</p>}
          {part.ins && (
            <ExamText text={fillRange(part.ins, partItems)} lang={exam.lang} className={`mt-2 text-sm ${TEXT_MUTED}`} />
          )}
        </div>
        {sec.type === "listen" && (
          <>
            <AudioBar
              audio={audio}
              practice={practice}
              onReplay={() => onReplay(partIndex)}
              showTranscript={showTranscript}
              onToggleTranscript={() => setShowTranscript((v) => !v)}
              playsLabel={playsLabel}
            />
            {practice && showTranscript && <Transcript exam={exam} part={part} />}
          </>
        )}
        {part.passage ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <article
              className="rounded-xl bg-[var(--g-bg)] p-5 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto"
              aria-label={r.passage}
            >
              <h3 className={`mb-3 text-lg font-bold ${TEXT_STRONG}`}>{part.passage.t}</h3>
              {part.passage.p.map((para, i) => (
                <p key={i} className={`mb-3 text-sm leading-relaxed ${TEXT_STRONG}`} lang={exam.lang}>
                  {part.passage.lab && <b className="mr-2">{"ABCDEFG"[i]}</b>}
                  {para}
                </p>
              ))}
            </article>
            <div className="flex flex-col gap-6 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto lg:pr-2">{blocks}</div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">{blocks}</div>
        )}
      </div>
    </div>
  )
}

/** Phần viết: đề (và biểu đồ) bên trái, ô viết có đếm từ bên phải (từ `lg`). */
export const WriteSection = ({ exam, section, partIndex, onPart, answers, onAnswer }) => {
  const r = useLearnText().exam.room
  const { items } = section
  const item = items[partIndex]
  const { w, p } = item
  const value = answers[item.id] || ""
  const words = countExamWords(value, exam.lang)
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" className="flex flex-wrap gap-2">
        {items.map((it, i) => (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={i === partIndex}
            onClick={() => onPart(i)}
            className={`rounded-xl border px-3 py-1.5 text-sm cursor-pointer ${
              i === partIndex
                ? "border-[var(--g-red)] bg-[var(--g-chip)] font-semibold"
                : "border-[var(--g-line)] bg-[var(--g-card)]"
            } ${TEXT_STRONG}`}
          >
            {it.p.n}{" "}
            <span className={`text-xs ${TEXT_MUTED}`}>
              {fmt(r.words, { count: countExamWords(answers[it.id], exam.lang) })}
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${PANEL} flex flex-col gap-4 p-5`}>
          <h2 className={`text-lg font-bold ${TEXT_STRONG}`}>{p.n}</h2>
          {p.bn && <p className={`text-sm font-medium ${TEXT_MUTED}`}>{p.bn}</p>}
          <ExamText text={w.p} lang={exam.lang} className={`text-sm leading-relaxed ${TEXT_STRONG}`} />
          {w.chart && <ExamChart chart={w.chart} />}
        </section>
        <section className={`${PANEL} flex flex-col gap-2 p-5`}>
          <label htmlFor={`w-${item.id}`} className={`text-sm font-semibold ${TEXT_STRONG}`}>
            {r.yourAnswer}
          </label>
          <textarea
            id={`w-${item.id}`}
            value={value}
            onChange={(e) => onAnswer(item.id, e.target.value)}
            spellCheck={false}
            lang={exam.lang}
            className={`${INPUT} min-h-[22rem] flex-1 resize-y leading-relaxed`}
          />
          <div className={`flex justify-between text-sm ${TEXT_MUTED}`}>
            <span>{fmt(r.words, { count: words })}</span>
            {w.min && (
              <span className={words >= w.min ? "text-emerald-700 dark:text-emerald-300" : ""}>
                {fmt(r.minWords, { count: w.min })}
              </span>
            )}
          </div>
          <p className={`text-xs ${TEXT_MUTED}`}>{r.writeNote}</p>
        </section>
      </div>
    </div>
  )
}

/** Phần nói: từng câu hỏi của giám khảo (đọc bằng giọng máy), người học trả lời to và ghi ý chính. */
export const SpeakSection = ({ exam, section, partIndex, onPart, answers, onAnswer, practice }) => {
  const r = useLearnText().exam.room
  const speak = useSpeak(exam.lang)
  const [shown, setShown] = useState(practice)
  const { items } = section
  const item = items[partIndex]
  return (
    <div className={`${PANEL} mx-auto flex w-full max-w-3xl flex-col gap-5 p-6`}>
      <p className={`text-sm font-semibold ${TEXT_MUTED}`}>
        Part {item.sp.part} · {partIndex + 1}/{items.length}
      </p>
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => speak(item.sp.t)}
          aria-label={r.play}
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white hover:bg-sky-700 cursor-pointer"
        >
          <Volume2 size={24} aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          {shown ? (
            <p className={`text-lg ${TEXT_STRONG}`} lang={exam.lang}>
              {item.sp.t}
            </p>
          ) : (
            <button type="button" onClick={() => setShown(true)} className={BTN_SECONDARY}>
              <Eye size={16} aria-hidden="true" />
              {r.transcript}
            </button>
          )}
        </div>
      </div>
      <p className={`text-sm ${TEXT_MUTED}`}>{r.speakNote}</p>
      <textarea
        value={answers[item.id] || ""}
        onChange={(e) => onAnswer(item.id, e.target.value)}
        lang={exam.lang}
        placeholder={r.yourAnswer}
        className={`${INPUT} min-h-32 resize-y`}
      />
      <div className="flex justify-between">
        <button
          type="button"
          disabled={partIndex === 0}
          onClick={() => onPart(partIndex - 1)}
          className={BTN_SECONDARY}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={partIndex === items.length - 1}
          onClick={() => {
            onPart(partIndex + 1)
            setShown(practice)
          }}
          className={BTN_SECONDARY}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

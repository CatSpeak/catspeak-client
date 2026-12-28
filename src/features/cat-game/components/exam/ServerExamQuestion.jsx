import React, { useCallback, useState } from "react"
import { Mic, Square } from "lucide-react"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useSpeechInput from "../../hooks/useSpeechInput"
import { answerKind, keyText, wordCount } from "../../utils/serverExam"
import {
  BTN_GHOST,
  BTN_SECONDARY,
  INPUT,
  OPTION_BAD,
  OPTION_BASE,
  OPTION_OK,
  OPTION_SELECTED,
  PANEL,
  TEXT_MUTED,
  TEXT_STRONG,
} from "../ui"

/** Câu gõ một dòng (gap_fill) hoặc bài viết nhiều dòng (essay, có đếm từ). Bấm Lưu mới gửi. */
const TypedAnswer = ({ lang, locked, n, onSend, text = "", setText, essay = false, maxWords }) => {
  const s = useLearnText().exam.server
  const [own, setOwn] = useState("")
  const value = setText ? text : own
  const change = setText || setOwn
  const Field = essay ? "textarea" : "input"
  return (
    <form
      className={`flex gap-2 ${essay ? "flex-col" : ""}`}
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) onSend(value.trim())
      }}
    >
      <Field
        value={value}
        onChange={(e) => change(e.target.value)}
        disabled={locked}
        aria-label={fmt(s.answerFor, { n })}
        lang={lang}
        rows={essay ? 8 : undefined}
        className={`${INPUT} ${essay ? "min-h-44 resize-y" : ""}`}
      />
      <div className="flex items-center justify-between gap-3">
        {essay && (
          <span className={`text-sm tabular-nums ${TEXT_MUTED}`}>
            {fmt(maxWords ? s.wordsOf : s.words, { n: wordCount(value, lang), max: maxWords })}
          </span>
        )}
        <button type="submit" className={`${BTN_SECONDARY} ${essay ? "ml-auto" : ""}`} disabled={locked}>
          {s.save}
        </button>
      </div>
    </form>
  )
}

/**
 * Câu nói: micro (hoặc ghi âm rồi chép thành chữ) cho `{ transcript }`, hoặc bỏ qua. Không có micro, hay server không
 * chép được giọng nói, thì gõ lại.
 */
const SpeakAnswer = ({ lang, answer, locked, onSend, n }) => {
  const g = useLearnText()
  const s = g.exam.server
  const x = g.exercise
  const onFinal = useCallback((text) => text.trim() && onSend({ transcript: text.trim() }), [onSend])
  const mic = useSpeechInput(lang, onFinal)
  const said = answer?.skipped ? x.skipped : answer?.transcript
  return (
    <div className="flex flex-col items-start gap-3">
      {mic.supported && (
        <button
          type="button"
          disabled={locked}
          onClick={mic.listening ? mic.stop : mic.start}
          className={`inline-flex h-12 items-center gap-2 rounded-full px-5 font-semibold text-white disabled:opacity-50 ${
            mic.listening ? "animate-pulse bg-rose-600" : "bg-[var(--g-red)] hover:brightness-95"
          }`}
        >
          {mic.listening ? <Square size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          {mic.listening ? x.stop : x.speak}
        </button>
      )}
      {(!mic.supported || mic.failed) && (
        <>
          <p role={mic.failed ? "alert" : undefined} className={`text-sm ${TEXT_MUTED}`}>
            {mic.failed ? x.speechFailed : x.micUnsupported}
          </p>
          <TypedAnswer lang={lang} locked={locked} n={n} onSend={(text) => onSend({ transcript: text })} />
        </>
      )}
      {(mic.interim || said) && (
        <p className={TEXT_STRONG} lang={lang}>
          <span className={`mr-2 text-sm ${TEXT_MUTED}`}>{x.youSaid}:</span>
          {mic.interim || said}
        </p>
      )}
      {!locked && !answer?.skipped && (
        <button type="button" className={BTN_GHOST} onClick={() => onSend({ skipped: true })}>
          {s.skipSpeak}
        </button>
      )}
    </div>
  )
}

/** Chấm ngay của chế độ luyện tập. Bài viết và câu nói không có đúng sai rõ ràng: chỉ hiện bài mẫu. */
const Feedback = ({ kind, fb }) => {
  const s = useLearnText().exam.server
  const sample = keyText(fb.correctAnswer)
  const marked = kind !== "essay" && kind !== "speak"
  return (
    <p role="status" className="text-sm">
      {marked && <b>{fb.correct ? s.right : s.wrong}</b>}
      {sample && (
        <span className={marked ? "" : "block"}>
          {marked ? " · " : ""}
          {fmt(marked ? s.answerIs : s.sample, { a: sample })}
        </span>
      )}
      {fb.explanationVi && <span className={`block ${TEXT_MUTED}`}>{fb.explanationVi}</span>}
    </p>
  )
}

/**
 * Một câu của đề server. `answer` là câu trả lời đã gửi; `text`/`setText` giữ chữ đang gõ của câu viết để không mất
 * khi đổi phần. `fb` là kết quả chấm ngay (luyện tập); có `fb` thì câu bị khoá. `playing` tô câu đang được đọc.
 */
const ServerExamQuestion = ({ q, n, lang, answer, fb, text, setText, onSend, locked, playing }) => {
  const kind = answerKind(q)
  const done = locked || Boolean(fb)
  return (
    <fieldset
      className={`${PANEL} flex flex-col gap-2 p-4 ${playing ? "ring-2 ring-[var(--g-gold)]" : ""}`}
      aria-current={playing || undefined}
    >
      <legend className={`font-semibold ${TEXT_STRONG}`} lang={lang}>
        {n}. {q.prompt}
      </legend>
      {kind === "choice" && (
        <div className="grid gap-2 sm:grid-cols-2">
          {q.options.map((o) => {
            const picked = answer?.optionId === o.id
            const tone = fb && picked ? (fb.correct ? OPTION_OK : OPTION_BAD) : picked ? OPTION_SELECTED : ""
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={picked}
                disabled={done}
                onClick={() => onSend({ optionId: o.id })}
                className={`${OPTION_BASE} ${tone}`}
                lang={lang}
              >
                {o.text}
              </button>
            )
          })}
        </div>
      )}
      {kind === "text" && <TypedAnswer lang={lang} locked={done} n={n} onSend={(t) => onSend({ text: t })} />}
      {kind === "essay" && (
        <TypedAnswer
          essay
          lang={lang}
          locked={done}
          n={n}
          text={text}
          setText={setText}
          maxWords={q.maxWords}
          onSend={(t) => onSend({ text: t })}
        />
      )}
      {kind === "speak" && <SpeakAnswer lang={lang} answer={answer} locked={done} n={n} onSend={onSend} />}
      {fb && <Feedback kind={kind} fb={fb} />}
    </fieldset>
  )
}

export default ServerExamQuestion

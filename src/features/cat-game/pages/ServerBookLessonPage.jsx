import React, { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Star } from "lucide-react"
import { useGetTextbookLessonQuery, useSubmitTextbookProgressMutation } from "../api/catGameApi"
import { isModeAvailable } from "../constants/learnModes"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { learnPath } from "../utils/catGamePaths"
import { newRequestId, serverErrorKind } from "../utils/catGameServer"
import SectionHeader from "../components/SectionHeader"
import ServerErrorCard from "../components/ServerErrorCard"
import SpeakButton from "../components/SpeakButton"
import VocabCards from "../components/books/VocabCards"
import SaveWordButton from "../components/books/SaveWordButton"
import useSavedWords from "../hooks/useSavedWords"
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  INPUT,
  OPTION_BAD,
  OPTION_BASE,
  OPTION_OK,
  OPTION_SELECTED,
  PANEL,
  TEXT_MUTED,
  TEXT_STRONG,
} from "../components/ui"

const SECTION_MAX = 3

/** Phiên âm của một dòng: pinyin (zh) hoặc romaji (ja); tiếng Anh không có. */
const readingOf = (item) => item.pinyin || item.romaji || item.reading || ""

/** Nội dung bài là JSON do người soạn nhập: trường nào không phải mảng thì coi như rỗng, để một phần lệch không làm sập cả trang. */
const list = (value) => (Array.isArray(value) ? value : [])

/**
 * Gửi kết quả một phần lên server. Mỗi lần bấm là một clientRequestId mới; gửi lại sau lỗi dùng lại id cũ để server
 * không thưởng hai lần.
 */
const useSectionSubmit = (lessonId, sectionKey) => {
  const dispatch = useCatGameDispatch()
  const [submit, { isLoading }] = useSubmitTextbookProgressMutation()
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(null)
  const send = (body, clientRequestId = newRequestId()) => {
    setFailed(null)
    submit({ lessonId, sectionKey, clientRequestId, ...body })
      .unwrap()
      .then((res) => {
        setResult(res)
        if (res.reward) dispatch({ type: "serverReward", reward: res.reward })
      })
      .catch((error) => setFailed({ error, retry: () => send(body, clientRequestId) }))
  }
  const reset = () => {
    setResult(null)
    setFailed(null)
  }
  return { send, reset, busy: isLoading, result, failed }
}

/** Kết quả vừa gửi (sao mới, thưởng) hoặc lỗi kèm nút gửi lại. */
const SubmitStatus = ({ submit }) => {
  const g = useLearnText()
  const s = g.books.server
  const x = g.exercise
  if (submit.failed)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        <span>{serverErrorKind(submit.failed.error) === "offline" ? x.serverOffline : x.serverFailed}</span>
        <button type="button" className={BTN_SECONDARY} onClick={submit.failed.retry}>
          {x.retry}
        </button>
      </div>
    )
  const res = submit.result
  if (!res) return null
  return (
    <p role="status" className="text-sm font-semibold">
      {res.newlyEarnedStars > 0
        ? fmt(s.earned, { n: res.newlyEarnedStars, xp: res.reward?.xp || 0, food: res.reward?.food || 0 })
        : s.noNewStars}
    </p>
  )
}

/** Phần đọc (từ vựng, ngữ pháp, hội thoại): đọc xong bấm "đã học" để nhận sao. */
const ReadSection = ({ lang, title, section, stars, submit }) => {
  const s = useLearnText().books.server
  const { bookId } = useParams()
  const store = useSavedWords(bookId)
  const vocab = list(section.vocab)
  const dialogue = list(section.dialogue)
  return (
    <>
      {vocab.length > 0 && <VocabCards lang={lang} title={title} words={vocab} bookId={bookId} />}
      {vocab.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {vocab.map((v) => (
            <li key={v.word} className="flex items-center gap-3 rounded-xl bg-[var(--g-chip)] px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className={`block font-bold ${TEXT_STRONG}`} lang={lang}>
                  {v.word}
                </span>
                <span className={`text-sm ${TEXT_MUTED}`}>
                  {v.reading && <span lang={lang}>{v.reading} · </span>}
                  {v.meaningVi}
                </span>
              </span>
              <SaveWordButton item={v} store={store} />
              <SpeakButton text={v.word} lang={lang} />
            </li>
          ))}
        </ul>
      )}
      {list(section.grammar).map((gr) => (
        <div key={gr.title} className="flex flex-col gap-1">
          <h4 className={`font-semibold ${TEXT_STRONG}`}>{gr.title}</h4>
          <p className="text-sm">{gr.explanationVi}</p>
          <ul className="flex flex-col gap-1">
            {list(gr.examples).map((e) => (
              <li key={e.text} className="rounded-xl bg-[var(--g-chip)] px-3 py-2 text-sm">
                <span className="font-semibold" lang={lang}>
                  {e.text}
                </span>
                {readingOf(e) && (
                  <span className={`block ${TEXT_MUTED}`} lang={lang}>
                    {readingOf(e)}
                  </span>
                )}
                <span className={`block ${TEXT_MUTED}`}>{e.meaningVi}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {dialogue.length > 0 && (
        <ol className="flex flex-col gap-2">
          {dialogue.map((d, i) => (
            <li key={i} className="flex items-start gap-2">
              <b className="mt-1 w-6 shrink-0 text-sm text-[var(--g-acc)]">{d.speaker}</b>
              <span className="min-w-0 flex-1 rounded-xl bg-[var(--g-chip)] px-3 py-2 text-sm">
                <span className="font-semibold" lang={lang}>
                  {d.text}
                </span>
                {readingOf(d) && (
                  <span className={`block ${TEXT_MUTED}`} lang={lang}>
                    {readingOf(d)}
                  </span>
                )}
                <span className={`block ${TEXT_MUTED}`}>{d.meaningVi}</span>
              </span>
              <SpeakButton text={d.text} lang={lang} />
            </li>
          ))}
        </ol>
      )}
      <button
        type="button"
        className={`${BTN_SECONDARY} self-start`}
        disabled={submit.busy || stars >= SECTION_MAX}
        onClick={() => submit.send({ completed: true })}
      >
        {stars >= SECTION_MAX ? s.learned : s.markLearned}
      </button>
    </>
  )
}

/** Bài luyện trắc nghiệm: chọn hết rồi nộp; server trả đúng sai từng câu, giải thích hiện sau khi nộp. */
const PracticeSection = ({ lang, section, submit }) => {
  const g = useLearnText()
  const s = g.books.server
  const [picked, setPicked] = useState({})
  const checked = submit.result ? Object.fromEntries(list(submit.result.answers).map((a) => [a.exerciseId, a])) : null
  // Chỉ dạng chọn đáp án hiện được ở đây; câu thiếu danh sách lựa chọn thì bỏ qua.
  const exercises = list(section.exercises).filter((e) => list(e.options).length > 0)
  const all = exercises.every((e) => picked[e.exerciseId])
  return (
    <>
      <ol className="flex flex-col gap-3">
        {exercises.map((e, i) => {
          const fb = checked?.[e.exerciseId]
          return (
            <li key={e.exerciseId}>
              <fieldset className="flex flex-col gap-2">
                <legend className={`font-semibold ${TEXT_STRONG}`}>
                  {i + 1}. {e.prompt}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {e.options.map((o) => {
                    const on = picked[e.exerciseId] === o.id
                    const state = fb && on ? (fb.correct ? OPTION_OK : OPTION_BAD) : on ? OPTION_SELECTED : ""
                    return (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={on}
                        disabled={Boolean(checked) || submit.busy}
                        onClick={() => setPicked((p) => ({ ...p, [e.exerciseId]: o.id }))}
                        className={`${OPTION_BASE} ${state}`}
                        lang={lang}
                      >
                        {o.text}
                      </button>
                    )
                  })}
                </div>
                {fb && (
                  <p className="text-sm">
                    <b>{fb.correct ? s.right : s.wrong}</b>
                    {e.explanationVi && <span className={`block ${TEXT_MUTED}`}>{e.explanationVi}</span>}
                  </p>
                )}
              </fieldset>
            </li>
          )
        })}
      </ol>
      {checked ? (
        <button
          type="button"
          className={`${BTN_SECONDARY} self-start`}
          onClick={() => {
            setPicked({})
            submit.reset()
          }}
        >
          {s.again}
        </button>
      ) : (
        <button
          type="button"
          className={`${BTN_PRIMARY} self-start`}
          disabled={!all || submit.busy}
          onClick={() =>
            submit.send({
              answers: exercises.map((e) => ({ exerciseId: e.exerciseId, answer: { optionId: picked[e.exerciseId] } })),
            })
          }
        >
          {s.check}
        </button>
      )}
    </>
  )
}

/** Viết đoạn ngắn: server chỉ kiểm độ dài tối thiểu (minChars), không chấm nội dung. */
const WritingSection = ({ lang, section, submit }) => {
  const s = useLearnText().books.server
  const [text, setText] = useState("")
  const min = section.minChars || 30
  const len = text.trim().length
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (len) submit.send({ writingText: text.trim() })
      }}
    >
      <label htmlFor={`tb-w-${section.key}`} className="text-sm">
        {section.promptVi}
      </label>
      <textarea
        id={`tb-w-${section.key}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        maxLength={2000}
        lang={lang}
        className={INPUT}
      />
      <span className={`text-xs ${TEXT_MUTED}`}>{fmt(s.chars, { n: len, min })}</span>
      <button type="submit" className={`${BTN_PRIMARY} self-start`} disabled={!len || submit.busy}>
        {s.send}
      </button>
    </form>
  )
}

/** Tập viết nét: phần Viết chữ chưa nối server (ke-hoach-noi-api.md §7.4), nên chỉ hiện chữ và chỗ tập không lưu. */
const StrokeSection = ({ lang, section }) => {
  const s = useLearnText().books.server
  return (
    <>
      <p className="flex flex-wrap gap-2">
        {list(section.strokeChars).map((ch) => (
          <span key={ch} className="g-display rounded-xl bg-[var(--g-chip)] px-4 py-2 text-3xl" lang={lang}>
            {ch}
          </span>
        ))}
      </p>
      <p className={`text-sm ${TEXT_MUTED}`}>{s.strokeNote}</p>
      {isModeAvailable(lang, "writing") && (
        <Link to={learnPath(lang, "writing")} className={`${BTN_SECONDARY} self-start`}>
          {s.strokeOpen}
        </Link>
      )}
    </>
  )
}

/** Loại phần theo dữ liệu của nó; phần không nhận ra thì không hiện. */
const kindOf = (section) =>
  list(section.exercises).some((e) => list(e.options).length > 0)
    ? "practice"
    : list(section.strokeChars).length > 0
      ? "stroke"
      : section.promptVi
        ? "writing"
        : [section.vocab, section.grammar, section.dialogue].some((x) => list(x).length > 0)
          ? "read"
          : null

const LessonSection = ({ lang, lessonId, section, stars }) => {
  const s = useLearnText().books.server
  const submit = useSectionSubmit(lessonId, section.key)
  const kind = kindOf(section)
  if (!kind) return null
  return (
    <section aria-labelledby={`tb-${section.key}`} className={`${PANEL} flex flex-col gap-3 p-5`}>
      <h3 id={`tb-${section.key}`} className={`flex items-center justify-between gap-3 font-bold ${TEXT_STRONG}`}>
        {section.titleVi}
        {kind !== "stroke" && (
          <span
            className="flex items-center gap-0.5"
            role="img"
            aria-label={fmt(s.stars, { n: stars, max: SECTION_MAX })}
          >
            {Array.from({ length: SECTION_MAX }, (_, i) => (
              <Star
                key={i}
                size={16}
                aria-hidden="true"
                className={i < stars ? "fill-amber-400 text-amber-400" : "text-[var(--g-line)]"}
              />
            ))}
          </span>
        )}
      </h3>
      {kind === "read" && (
        <ReadSection lang={lang} title={section.titleVi} section={section} stars={stars} submit={submit} />
      )}
      {kind === "practice" && <PracticeSection lang={lang} section={section} submit={submit} />}
      {kind === "writing" && <WritingSection lang={lang} section={section} submit={submit} />}
      {kind === "stroke" && <StrokeSection lang={lang} section={section} />}
      <SubmitStatus submit={submit} />
    </section>
  )
}

/**
 * /:lang/game/learn/books-server/:bookId/:lessonNo — một bài giáo trình lưu ở server (đợt 7). Các phần xếp dọc;
 * mỗi phần tối đa 3 sao, server giữ số sao cao nhất và chỉ thưởng phần sao mới tăng.
 */
const ServerBookLessonPage = () => {
  const { lang, bookId, lessonNo } = useParams()
  const g = useLearnText()
  const s = g.books.server
  const lesson = useGetTextbookLessonQuery({ bookId, lessonNo: Number(lessonNo) })
  const back = learnPath(lang, "books")
  if (lesson.isError)
    return (
      <ServerErrorCard error={lesson.error} onRetry={lesson.refetch} backTo={back} backLabel={g.modes.books.name} />
    )
  if (!lesson.data)
    return (
      <p role="status" className={TEXT_MUTED}>
        {g.loading}
      </p>
    )
  const data = lesson.data
  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        title={data.title}
        subtitle={`${data.bookTitleVi} · ${data.meaningVi} · ${fmt(s.stars, { n: data.stars, max: data.maxStars })}`}
        backTo={back}
        backLabel={g.modes.books.name}
      />
      {list(data.sections).map((section) => (
        <LessonSection
          key={section.key}
          lang={lang}
          lessonId={data.lessonId}
          section={section}
          stars={data.sectionStars?.[section.key] || 0}
        />
      ))}
    </div>
  )
}

export default ServerBookLessonPage

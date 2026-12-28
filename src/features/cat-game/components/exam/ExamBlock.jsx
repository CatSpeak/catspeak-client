import React from "react"
import { fillRange, hasAnswer, optionLabel } from "../../utils/exam"
import useLearnText from "../../hooks/useLearnText"
import { TEXT_MUTED, TEXT_STRONG } from "../ui"
import { ExamImage, ExamText } from "./examShared"

const OPT = "flex items-center gap-3 rounded-xl border-2 px-3 py-2 text-left text-sm transition-colors cursor-pointer"
const OPT_IDLE = "border-[var(--g-line)] bg-[var(--g-card)] hover:border-[var(--g-muted)]"
const OPT_ON = "border-[var(--g-red)] bg-[var(--g-chip)]"
const BUBBLE =
  "flex min-w-8 h-8 shrink-0 items-center justify-center rounded-full border border-current px-2 text-xs font-bold"

const GAP_INPUT =
  "mx-1 inline-block h-8 w-36 rounded-md border border-[var(--g-line)] bg-[var(--g-card)] px-2 align-baseline text-sm text-[var(--g-ink)] outline-none focus:border-[var(--g-red)]"

/** Câu hỏi JLPT kiểu sắp xếp: ＿＿ là ô trống, ★ là ô cần chọn. */
const StarText = ({ text, lang }) => (
  <span lang={lang}>
    {String(text)
      .split(/(＿＿|★)/)
      .map((part, i) =>
        part === "＿＿" ? (
          <span key={i} className="mx-0.5 inline-block w-10 border-b-2 border-[var(--g-muted)] align-bottom" />
        ) : part === "★" ? (
          <span
            key={i}
            className="mx-0.5 inline-block w-10 border-b-2 border-[var(--g-red)] text-center text-[var(--g-acc)] align-bottom"
          >
            ★
          </span>
        ) : (
          part
        ),
      )}
  </span>
)

/** Các lựa chọn của một câu, nhãn theo phiếu trả lời của kỳ thi (A–D, 1–4, √/×, TRUE/FALSE/NOT GIVEN). */
const Options = ({ exam, item, value, onPick, showTranscript }) => {
  const { q } = item
  const lang = exam.lang
  const g = useLearnText()
  const picked = (k) => hasAnswer(value) && Number(value) === k

  if (q.t === "tf" || q.t === "tfng" || q.t === "sel" || q.t === "spk") {
    const count = q.t === "tf" ? 2 : q.t === "tfng" ? 3 : q.t === "sel" ? item.b.opts.length : q.o.length
    return (
      <div className="flex flex-col gap-2">
        {q.t === "spk" && <p className={`text-xs ${TEXT_MUTED}`}>{g.exam.room.speakOptionsNote ?? ""}</p>}
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {Array.from({ length: count }, (_, k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={picked(k)}
              onClick={() => onPick(k)}
              className={`${OPT} ${picked(k) ? OPT_ON : OPT_IDLE}`}
            >
              <span className={`${BUBBLE} ${picked(k) ? "text-[var(--g-acc)]" : TEXT_MUTED}`}>
                {optionLabel(exam, item, k)}
              </span>
            </button>
          ))}
        </div>
        {q.t === "spk" && showTranscript && (
          <p className={`text-xs ${TEXT_MUTED}`} lang={lang}>
            {q.o.map((o, k) => `(${optionLabel(exam, item, k)}) ${o}`).join(" · ")}
          </p>
        )}
      </div>
    )
  }

  if (q.t === "pic") {
    return (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
        {q.o.map((o, k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={picked(k)}
            onClick={() => onPick(k)}
            className={`${OPT} flex-col justify-center py-3 ${picked(k) ? OPT_ON : OPT_IDLE}`}
          >
            <span className={`${BUBBLE} ${picked(k) ? "text-[var(--g-acc)]" : TEXT_MUTED}`}>
              {optionLabel(exam, item, k)}
            </span>
            <span className="text-3xl" aria-hidden="true">
              {o}
            </span>
          </button>
        ))}
      </div>
    )
  }

  const short = exam.sheet === "jlpt" && q.o.every((o) => [...String(o)].length <= 10)
  return (
    <div className={`grid gap-2 ${short ? "grid-cols-2 sm:grid-cols-4" : "sm:grid-cols-2"}`} role="radiogroup">
      {q.o.map((o, k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={picked(k)}
          onClick={() => onPick(k)}
          className={`${OPT} ${picked(k) ? OPT_ON : OPT_IDLE}`}
        >
          <span className={`${BUBBLE} ${picked(k) ? "text-[var(--g-acc)]" : TEXT_MUTED}`}>
            {optionLabel(exam, item, k)}
          </span>
          <ExamText text={o} lang={lang} as="span" className={TEXT_STRONG} />
        </button>
      ))}
    </div>
  )
}

/** Một câu hỏi: số câu, hình (nếu có), đề, các lựa chọn hoặc ô điền. */
export const ExamQuestion = ({ exam, item, value, onAnswer, showTranscript, playing }) => {
  const { q } = item
  const g = useLearnText()
  const lang = exam.lang
  return (
    <div
      id={`q-${item.id}`}
      className={`flex scroll-mt-24 gap-3 rounded-xl p-3 transition-colors ${playing ? "bg-sky-50 dark:bg-sky-950/30" : ""}`}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
          hasAnswer(value) ? "bg-[var(--g-red)] text-white" : "bg-[var(--g-line)] text-[var(--g-ink)]"
        }`}
      >
        {item.n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {q.svg && <ExamImage name={q.svg} alt={g.exam.room.image} />}
        {q.pic && (
          <p className="text-5xl" aria-hidden="true">
            {q.pic}
          </p>
        )}
        {q.q &&
          (q.q.includes("★") ? (
            <p className={`text-base ${TEXT_STRONG}`}>
              <StarText text={q.q} lang={lang} />
            </p>
          ) : (
            <ExamText text={q.q} lang={lang} className={`text-base ${TEXT_STRONG}`} />
          ))}
        {q.star && <ExamText text={`★ ${q.star}`} lang={lang} className={`text-sm ${TEXT_MUTED}`} />}
        {showTranscript && q.pre && (
          <p className={`text-xs ${TEXT_MUTED}`} lang={lang}>
            {q.pre}
          </p>
        )}
        {q.t === "gap" ? (
          <input
            type="text"
            value={value || ""}
            onChange={(e) => onAnswer(e.target.value)}
            aria-label={`${item.n}`}
            autoComplete="off"
            spellCheck={false}
            lang={lang}
            className={`${GAP_INPUT} !mx-0`}
          />
        ) : (
          <Options exam={exam} item={item} value={value} onPick={onAnswer} showTranscript={showTranscript} />
        )}
      </div>
    </div>
  )
}

/** Đoạn văn có chỗ trống đánh số (TOEIC Part 6): ---(18)--- thành ô số 18. */
const NumberedContext = ({ text, lang }) => (
  <div
    className={`whitespace-pre-line rounded-xl bg-[var(--g-bg)] p-4 text-sm leading-relaxed ${TEXT_STRONG}`}
    lang={lang}
  >
    {String(text)
      .split(/---\((\d+)\)---/g)
      .map((part, i) =>
        i % 2 ? (
          <span
            key={i}
            className="mx-1 inline-flex h-6 min-w-10 items-center justify-center rounded border border-[var(--g-red)] px-1 text-xs font-bold text-[var(--g-acc)]"
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
  </div>
)

/** Mẫu điền ô (IELTS form/note completion): [[i]] thành ô nhập của câu thứ i trong khối. */
const Template = ({ tpl, items, answers, onAnswer, lang }) => (
  <div className={`rounded-xl border border-[var(--g-line)] p-5 text-sm leading-loose ${TEXT_STRONG}`} lang={lang}>
    {String(tpl)
      .split("\n")
      .map((line, li) => (
        <p key={li} className="min-h-4">
          {line.split(/\[\[(\d+)\]\]/g).map((part, i) => {
            if (i % 2 === 0) return part
            const item = items[Number(part)]
            return (
              <span key={i} id={`q-${item.id}`} className="inline-flex scroll-mt-24 items-baseline">
                <b className="text-xs text-[var(--g-acc)]">{item.n}</b>
                <input
                  type="text"
                  value={answers[item.id] || ""}
                  onChange={(e) => onAnswer(item.id, e.target.value)}
                  aria-label={`${item.n}`}
                  autoComplete="off"
                  spellCheck={false}
                  className={GAP_INPUT}
                />
              </span>
            )
          })}
        </p>
      ))}
  </div>
)

/**
 * Một khối đề (xBlock): hướng dẫn, ngữ cảnh/đoạn văn, bảng, hình, danh sách lựa chọn chung,
 * rồi các câu hỏi hoặc mẫu điền ô.
 */
const ExamBlock = ({ exam, block, items, answers, onAnswer, showTranscript, playingQid }) => {
  const lang = exam.lang
  const g = useLearnText()
  return (
    <div className="flex flex-col gap-4">
      {block.ins && <ExamText text={fillRange(block.ins, items)} className={`text-sm font-medium ${TEXT_MUTED}`} />}
      {block.ctxH && <p className={`text-sm font-bold ${TEXT_STRONG}`}>{fillRange(block.ctxH, items)}</p>}
      {block.ctx &&
        (block.ctxNum ? (
          <NumberedContext text={block.ctx} lang={lang} />
        ) : (
          <ExamText
            text={block.ctx}
            lang={lang}
            className={`rounded-xl bg-[var(--g-bg)] p-4 text-sm leading-relaxed ${TEXT_STRONG}`}
          />
        ))}
      {block.tbl && (
        <div className="overflow-x-auto" lang={lang}>
          <p className={`mb-2 text-sm font-bold ${TEXT_STRONG}`}>{block.tbl.t}</p>
          <table className={`w-full border-collapse text-sm ${TEXT_STRONG}`}>
            <thead>
              <tr>
                {block.tbl.h.map((h) => (
                  <th key={h} className="border border-[var(--g-line)] bg-[var(--g-chip)] px-3 py-2 text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.tbl.r.map((row, ri) => (
                <tr key={ri}>
                  {row.map((cell, ci) => (
                    <td key={ci} className="border border-[var(--g-line)] px-3 py-2">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {block.tbl.f && <p className={`mt-1 text-xs ${TEXT_MUTED}`}>{block.tbl.f}</p>}
        </div>
      )}
      {block.svg && <ExamImage name={block.svg} alt={g.exam.room.image} />}
      {block.opts && block.pics && (
        <div className="flex flex-wrap gap-3">
          {block.opts.map((o, k) => (
            <span key={k} className="flex flex-col items-center rounded-xl border border-[var(--g-line)] px-4 py-2">
              <b className={`text-sm ${TEXT_STRONG}`}>{block.ol[k]}</b>
              <span className="text-3xl" aria-hidden="true">
                {o}
              </span>
            </span>
          ))}
        </div>
      )}
      {block.opts && !block.pics && !block.svg && (
        <div className="rounded-xl border border-[var(--g-line)] p-4 text-sm" lang={lang}>
          {block.optsT && <p className={`mb-2 font-bold ${TEXT_STRONG}`}>{block.optsT}</p>}
          <ul className="flex flex-col gap-1">
            {block.opts.map((o, k) => (
              <li key={k} className={TEXT_STRONG}>
                {block.ol[k] !== o && <b className="mr-2">{block.ol[k]}</b>}
                {o}
              </li>
            ))}
          </ul>
        </div>
      )}
      {block.tpl ? (
        <Template tpl={block.tpl} items={items} answers={answers} onAnswer={onAnswer} lang={lang} />
      ) : (
        <div className="flex flex-col gap-1">
          {items.map((item) => (
            <ExamQuestion
              key={item.id}
              exam={exam}
              item={item}
              value={answers[item.id]}
              onAnswer={(v) => onAnswer(item.id, v)}
              showTranscript={showTranscript}
              playing={playingQid === item.id}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ExamBlock

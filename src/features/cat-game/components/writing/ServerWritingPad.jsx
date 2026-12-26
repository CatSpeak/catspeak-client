import React, { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { Sparkles } from "lucide-react"
import { useCompleteCharMutation, useGetCharStrokesQuery, useGetWriteSetQuery } from "../../api/catGameApi"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useCatGameDispatch from "../../context/useCatGameDispatch"
import { learnPath } from "../../utils/catGamePaths"
import { newRequestId, serverErrorKind } from "../../utils/catGameServer"
import { charOf } from "../../utils/strokes"
import SectionHeader from "../SectionHeader"
import SpeakButton from "../SpeakButton"
import LoadState from "../LoadState"
import ServerErrorCard from "../ServerErrorCard"
import { BTN_SECONDARY, PANEL, TEXT_MUTED, TEXT_STRONG } from "../ui"
import StrokeBoard from "./StrokeBoard"

/**
 * Gửi kết quả bước Viết nhớ (POST /v1/write/chars/{char}/complete). Mỗi lần viết xong là một clientRequestId mới; gửi
 * lại sau lỗi dùng lại id cũ để server không thưởng hai lần.
 */
const useCompleteChar = (char, variant) => {
  const dispatch = useCatGameDispatch()
  const [complete, { isLoading }] = useCompleteCharMutation()
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(null)
  const send = (mistakes, clientRequestId = newRequestId()) => {
    setFailed(null)
    setResult(null)
    complete({ char, variant, step: "recall", mistakes, clientRequestId })
      .unwrap()
      .then((res) => {
        setResult(res)
        if (res.reward) dispatch({ type: "serverReward", reward: res.reward })
      })
      .catch((error) => setFailed({ error, retry: () => send(mistakes, clientRequestId) }))
  }
  return { send, busy: isLoading, result, failed }
}

/** Kết quả vừa gửi: đã thuộc (kèm thưởng lần đầu), chưa đạt vì nhiều lỗi, hoặc lỗi kèm nút gửi lại. */
const CompleteStatus = ({ submit }) => {
  const g = useLearnText()
  const t = g.writing.server
  const x = g.exercise
  if (submit.busy)
    return (
      <p role="status" className={`text-sm ${TEXT_MUTED}`}>
        {t.saving}
      </p>
    )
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
  if (!res.passed)
    return (
      <p role="status" className="text-sm font-semibold">
        {t.notPassed}
      </p>
    )
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-2xl border-2 border-[var(--g-ok)] bg-[var(--g-okbg)] px-4 py-3 text-sm font-semibold text-[var(--g-ok)]"
    >
      <Sparkles size={18} aria-hidden="true" />
      {res.firstTimeRewarded ? fmt(t.passedReward, { xp: res.reward?.xp || 0 }) : t.passedAgain}
    </p>
  )
}

/** Bảng viết một chữ đã tải nét. Gắn `key` theo chữ để bắt đầu lại khi đổi chữ. */
const CharPractice = ({ lang, item, char, variant, onNext }) => {
  const g = useLearnText()
  const t = g.writing.server
  const strokes = useGetCharStrokesQuery({ char, variant })
  const submit = useCompleteChar(char, variant)
  const data = strokes.data
  const onDone = (step, mistakes) => {
    if (step === "recall") submit.send(mistakes)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <section className={`${PANEL} flex flex-col items-center gap-4 p-5 lg:p-8`}>
        {strokes.isError ? (
          strokes.error?.status === 404 ? (
            <p className={`py-8 text-center text-sm ${TEXT_MUTED}`}>{t.noStrokes}</p>
          ) : (
            <ServerErrorCard error={strokes.error} onRetry={strokes.refetch} />
          )
        ) : !data ? (
          <LoadState />
        ) : (
          <StrokeBoard
            char={char}
            gridSize={data.gridSize}
            outlines={data.outlines}
            medians={data.medians}
            onDone={onDone}
            onNext={onNext}
          />
        )}
        <CompleteStatus submit={submit} />
      </section>
      <aside className={`${PANEL} flex flex-col gap-4 p-6 lg:sticky lg:top-24`}>
        <div className="flex items-center gap-4">
          <span className={`text-7xl leading-none ${TEXT_STRONG}`} lang={lang}>
            {char}
          </span>
          <SpeakButton text={item.character} lang={lang} size="lg" label={char} />
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {item.reading && (
            <>
              <dt className={TEXT_MUTED}>{g.writing.reading}</dt>
              <dd className={`font-semibold ${TEXT_STRONG}`}>{item.reading}</dd>
            </>
          )}
          {item.meaningVi && (
            <>
              <dt className={TEXT_MUTED}>{g.writing.meaning}</dt>
              <dd className={`font-semibold ${TEXT_STRONG}`}>{item.meaningVi}</dd>
            </>
          )}
          {data && (
            <>
              <dt className={TEXT_MUTED}>{t.strokeLabel}</dt>
              <dd className={`font-semibold tabular-nums ${TEXT_STRONG}`}>{data.medians.length}</dd>
            </>
          )}
          {variant === "traditional" && char !== item.character && (
            <>
              <dt className={TEXT_MUTED}>{g.writing.simplified.label}</dt>
              <dd className={`font-semibold ${TEXT_STRONG}`} lang={lang}>
                {item.character}
              </dd>
            </>
          )}
        </dl>
        <p className={`text-sm ${TEXT_MUTED}`}>{item.done ? t.doneNote : t.passNote}</p>
      </aside>
    </div>
  )
}

/**
 * /:lang/game/learn/writing/:setId/:index khi có tài khoản: chữ thứ `index` của bộ chữ server, dải chữ để chuyển chữ
 * và bảng viết theo thứ tự nét. `?v=traditional` luyện dạng phồn thể.
 */
const ServerWritingPad = ({ lang, setId, index }) => {
  const g = useLearnText()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const set = useGetWriteSetQuery({ setId })
  const variant = set.data?.hasTraditional && params.get("v") === "traditional" ? "traditional" : "simplified"
  const query = variant === "traditional" ? "?v=traditional" : ""
  const back = `${learnPath(lang, "writing")}?set=${encodeURIComponent(setId)}${variant === "traditional" ? "&v=traditional" : ""}`

  if (set.isError) return <ServerErrorCard error={set.error} onRetry={set.refetch} />
  if (!set.data) return <LoadState />
  const chars = set.data.characters
  const item = chars[index]
  if (!item)
    return (
      <p className={TEXT_MUTED}>
        <Link to={back} className="underline">
          {g.writing.sets}
        </Link>
      </p>
    )
  const hrefOf = (i) => `${learnPath(lang, "writing", setId, i)}${query}`
  const char = charOf(item, variant)
  const stripStart = Math.max(0, Math.min(index - 4, chars.length - 9))

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={set.data.titleVi}
        subtitle={fmt(g.writing.position, { current: index + 1, total: chars.length })}
        backTo={back}
        backLabel={g.writing.sets}
      />
      <ol className="flex gap-1 overflow-x-auto pb-1">
        {chars.slice(stripStart, stripStart + 9).map((c, k) => {
          const i = stripStart + k
          return (
            <li key={c.character} className="shrink-0">
              <Link
                to={hrefOf(i)}
                aria-current={i === index ? "true" : undefined}
                aria-label={c.done ? fmt(g.writing.writtenChar, { char: charOf(c, variant) }) : charOf(c, variant)}
                className={`flex size-11 items-center justify-center rounded-lg text-lg ${
                  i === index
                    ? "bg-[var(--g-red)] text-white"
                    : c.done
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "bg-[var(--g-chip)] text-[var(--g-ink)]"
                }`}
                lang={lang}
              >
                {charOf(c, variant)}
              </Link>
            </li>
          )
        })}
      </ol>
      <CharPractice
        key={`${char}-${variant}`}
        lang={lang}
        item={item}
        char={char}
        variant={variant}
        onNext={index < chars.length - 1 ? () => navigate(hrefOf(index + 1)) : undefined}
      />
    </div>
  )
}

export default ServerWritingPad

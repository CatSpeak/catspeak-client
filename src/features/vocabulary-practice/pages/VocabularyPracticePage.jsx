import React, { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { BookOpenCheck, Headphones, Keyboard, Type } from "lucide-react"
import PageTitle from "@/shared/components/ui/PageTitle"
import Label from "@/shared/components/ui/Label"
import HelperText from "@/shared/components/ui/HelperText"
import SegmentedControl from "@/shared/components/ui/SegmentedControl"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { FEATURES } from "@/shared/config/featureFlags"
import { flashcardApi } from "@/features/ai-tutor/api/flashcardApi"
import { seededShuffle } from "@/features/ai-tutor/utils/flashcardReview"
import DueReminderBanner from "../components/DueReminderBanner"
import PracticeRound from "../components/PracticeRound"
import { fmt } from "../i18n"
import usePracticeText from "../hooks/usePracticeText"
import { MODE_LIST, PRACTICE_MODES, supportsMode } from "../utils/practiceModes"
import {
  parsePracticeParams,
  PRACTICE_ROUTE,
  PRACTICE_SOURCES,
  sourceQuery,
} from "../utils/practicePaths"

const ROUND_SIZE = 10
const FETCH_LIMIT = 60

const MODE_ICON = {
  [PRACTICE_MODES.WORD]: Type,
  [PRACTICE_MODES.SENTENCE]: Keyboard,
  [PRACTICE_MODES.LISTEN]: Headphones,
  [PRACTICE_MODES.FLASHCARD]: BookOpenCheck,
}

/**
 * /workspace/vocabulary-practice?mode=&source=&autostart=1  (FE-02, FE-05, FE-03)
 *
 * Chọn chế độ + nguồn thẻ -> lấy tối đa 60 thẻ từ sổ, lọc thẻ hợp chế độ, xáo lấy 10.
 * Dữ liệu là thẻ của sổ từ vựng (staging catspeak-ai), cùng schema CardBack đang dùng.
 */
const VocabularyPracticePage = () => {
  const { p } = usePracticeText()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initial = useRef(parsePracticeParams(searchParams)).current // giá trị lúc mở trang
  const [mode, setMode] = useState(initial.mode)
  const [source, setSource] = useState(initial.source || "due")
  const [round, setRound] = useState(null) // { items, key }
  const [status, setStatus] = useState("idle") // idle | loading | empty | error
  const [fetchCards] = flashcardApi.endpoints.getDeckCards.useLazyQuery()

  const start = useCallback(
    async (override = {}) => {
      const m = override.mode ?? mode
      const src = override.source ?? source
      setStatus("loading")
      try {
        const page = await fetchCards(
          { ...sourceQuery(src), limit: FETCH_LIMIT },
          true,
        ).unwrap()
        const usable = (page?.items ?? []).filter((c) => supportsMode(c, m))
        const items = seededShuffle(usable, Date.now()).slice(0, ROUND_SIZE)
        if (!items.length) {
          setStatus("empty")
          return
        }
        setStatus("idle")
        setRound({ items, mode: m, key: Date.now() })
      } catch {
        setStatus("error")
      }
    },
    [fetchCards, source, mode],
  )

  // "Ôn ngay" từ banner nhắc ôn (kể cả khi đang đứng ở trang này): vào thẳng lượt ôn,
  // rồi bỏ autostart khỏi URL để tải lại trang không tự mở lượt mới.
  const autostart = searchParams.get("autostart") === "1"
  useEffect(() => {
    if (!autostart) return
    const params = parsePracticeParams(searchParams)
    const src = params.source || source
    setMode(params.mode)
    setSource(src)
    start({ mode: params.mode, source: src })
    navigate(PRACTICE_ROUTE, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ phản ứng khi autostart bật
  }, [autostart])

  if (round) {
    return (
      <div className="flex flex-1 flex-col p-4">
        <PracticeRound
          key={round.key}
          mode={round.mode}
          items={round.items}
          fsrsEnabled={FEATURES.practiceFsrs}
          onExit={() => setRound(null)}
          onAgain={() => start({ mode: round.mode })}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-4 p-4">
      <PageTitle>{p.title}</PageTitle>

      <DueReminderBanner />

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label as="span">{p.modeLabel}</Label>

          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {MODE_LIST.map((m) => {
              const Icon = MODE_ICON[m]
              const on = mode === m
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMode(m)}
                  className={`flex flex-col items-start gap-4 rounded-xl border p-4 text-left cursor-pointer bg-white dark:bg-[#1A1A1A] ${
                    on
                      ? "border-transparent ring-2 ring-cath-red-700"
                      : "border-border dark:border-darkBorder hover:bg-itemHover dark:hover:bg-[#272727]"
                  }`}
                >
                  <Icon className="h-6 w-6 text-secondary dark:text-[#AAAAAA]" />
                  <div className="flex flex-col">
                    <span className="text-base font-semibold text-[#111827] dark:text-white">
                      {p.modes[m].name}
                    </span>
                    <span className="text-sm text-secondary dark:text-[#AAAAAA]">
                      {p.modes[m].desc}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col items-start gap-2">
          <Label as="span">{p.sourceLabel}</Label>
          <SegmentedControl
            aria-label={p.sourceLabel}
            value={source}
            onChange={setSource}
            options={PRACTICE_SOURCES.map((s) => ({
              value: s,
              label: p.sources[s],
            }))}
          />
          <HelperText>{fmt(p.poolHint, { n: ROUND_SIZE })}</HelperText>
        </div>

        {status === "empty" && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {p.emptyPool}
          </p>
        )}
        {status === "error" && (
          <p className="text-sm text-rose-700 dark:text-rose-400">
            {p.loadError}
          </p>
        )}

        <PillButton
          variant="primary"
          onClick={() => start()}
          loading={status === "loading"}
          loadingText={p.loading}
          className="self-start"
        >
          {status === "error" ? p.retry : p.start}
        </PillButton>
      </section>
    </div>
  )
}

export default VocabularyPracticePage

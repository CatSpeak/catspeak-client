import React, { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { GAME_RULES, LEVELS } from "../../constants/catGame"
import { PERSONALITY_POSES } from "../../constants/catPoses"
import { PATH_OFFSETS, unitColor } from "../../constants/learnModes"
import { fmt } from "../../i18n"
import useLearnText from "../../hooks/useLearnText"
import useCatGameState from "../../context/useCatGameState"
import { useGetLearnPathQuery, useGetUnitHandbookQuery } from "../../api/catGameApi"
import { learnPath, playPath } from "../../utils/catGamePaths"
import { levelOf } from "../../utils/catGameState"
import { SERVER_TEST_LESSON } from "../../utils/catGameServer"
import { toNotebookUnit } from "../../utils/serverHandbook"
import { challengeLevels } from "../../utils/pathLocks"
import Cat from "../Cat"
import LoadState from "../LoadState"
import SectionHeader from "../SectionHeader"
import ServerErrorCard from "../ServerErrorCard"
import LevelChips from "../learn/LevelChips"
import ChallengeList from "./ChallengeList"
import JumpCard from "./JumpCard"
import LevelSummary from "./LevelSummary"
import LockedLevelCard from "./LockedLevelCard"
import PathNode from "./PathNode"
import UnitBand from "./UnitBand"
import UnitNotebook from "./UnitNotebook"

/** Tham số URL của bài: 0–7, hoặc "test" cho bài 9 của server. */
const lessonParam = (lesson) => (lesson.lessonNumber === SERVER_TEST_LESSON ? "test" : lesson.lessonNumber - 1)

/** Bài đang học: bài "current" đầu tiên trong unit "current" đầu tiên. */
const findTarget = (units) => {
  const unit = units.find((u) => u.status === "current")
  const lesson = unit?.lessons.find((l) => l.status === "current")
  return lesson ? { unit: unit.unitNumber - 1, lesson: lessonParam(lesson) } : null
}

/** Bản đồ zig-zag của một unit theo trạng thái server. Bài lấy từ server nên vào thẳng màn làm bài. */
const ServerUnitPath = ({ lang, level, unit, target }) => {
  const { path: p, curriculum: c } = useLearnText()
  const state = useCatGameState()
  const [pop, setPop] = useState(null)
  const pose = PERSONALITY_POSES[state.personality] || PERSONALITY_POSES.cute
  const unitIndex = unit.unitNumber - 1

  useEffect(() => {
    if (pop === null) return undefined
    const onKey = (e) => e.key === "Escape" && setPop(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [pop])

  return (
    <ol className="g-path" aria-label={p.allLessons}>
      <li aria-hidden="true" className={`g-pathcat w-20 sm:w-24 ${unitIndex % 2 ? "is-left" : "is-right"}`}>
        <Cat {...pose} skin={state.skin} props={[...(pose.props || []), ...state.wear]} />
      </li>
      {unit.lessons.map((lesson) => {
        const index = lesson.lessonNumber - 1
        const param = lessonParam(lesson)
        const test = param === "test"
        const done = lesson.status === "completed"
        const name = test
          ? p.testName
          : `${fmt(c.lesson, { n: lesson.lessonNumber })} · ${c.skills[lesson.skill]} · ${c.focus[lesson.focus]}`
        const body = done
          ? fmt(p.serverDone, { stars: lesson.stars })
          : test
            ? fmt(p.testInfo, { pct: Math.round(GAME_RULES.testPass * 100), food: GAME_RULES.food.unitTest })
            : p.serverInfo
        return (
          <PathNode
            key={lesson.lessonId}
            x={PATH_OFFSETS[index % PATH_OFFSETS.length]}
            open={pop === index}
            onToggle={() => setPop((v) => (v === index ? null : index))}
            lockedText={p.lockedInfo}
            startLabel={p.startHere}
            kind={test ? "test" : "lesson"}
            done={done}
            locked={lesson.status === "locked"}
            current={target?.unit === unitIndex && target.lesson === param}
            label={name}
            tag={test ? p.legend.s4 : `${lesson.lessonNumber} · ${c.skills[lesson.skill]} · ${p.short[lesson.focus]}`}
            tagTone={test ? "s4" : `s${index >> 1}`}
            info={{
              title: name,
              body,
              action: { to: playPath(lang, "path", level, unitIndex, param), label: done ? p.review : c.start },
            }}
          />
        )
      })}
    </ol>
  )
}

/** Sổ tay của unit đang mở ở cột phải, đọc từ server. */
const ServerNotebook = ({ lang, unit }) => {
  const p = useLearnText().path
  const handbook = useGetUnitHandbookQuery(unit.unitId)
  return (
    <section className="g-card p-4">
      <h2 className="g-display mb-3 text-lg font-extrabold text-[var(--g-ink)]">
        {fmt(p.notebook, { n: unit.unitNumber })} · {unit.titleVi}
      </h2>
      {handbook.data ? (
        <UnitNotebook lang={lang} unit={toNotebookUnit(handbook.data, unit.grammarTitle)} compact />
      ) : handbook.error ? (
        <ServerErrorCard error={handbook.error} onRetry={handbook.refetch} retrying={handbook.isFetching} />
      ) : (
        <LoadState />
      )}
    </section>
  )
}

/**
 * Lộ trình học đọc từ GET /v1/learn/path (đợt 2 của catspeak-game/ke-hoach-noi-api.md). Bố cục giống bản không lưu
 * (pages/PathPage.jsx); trạng thái khoá, số bài đã xong và sao là của server. Nhảy unit chỉ trong cấp đang mở
 * (server chỉ lấy câu hỏi của cùng cấp); cấp chưa mở thì làm Challenge.
 */
const ServerPath = ({ lang, level }) => {
  const g = useLearnText()
  const p = g.path
  const state = useCatGameState()
  const [params, setParams] = useSearchParams()
  const current = levelOf(state, lang)
  const path = useGetLearnPathQuery({ lang, level })
  const units = path.data?.units || []
  const target = findTarget(units)
  const unitParam = params.get("unit")
  const openIndex =
    unitParam === "none" ? null : Math.min(Math.max(Number(unitParam ?? target?.unit ?? 0) || 0, 0), units.length - 1)
  const openUnit = openIndex === null ? null : units[openIndex] || null
  const challenges = challengeLevels(state, lang)
  const isOpenLevel = (lv) => LEVELS.indexOf(lv) <= LEVELS.indexOf(current)
  const toggleUnit = (index) => setParams({ unit: index === openIndex ? "none" : String(index) }, { replace: true })

  const header = (
    <SectionHeader
      title={g.modes.path.name}
      backTo={learnPath(lang)}
      backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      actions={
        <Link to={playPath(lang, "placement")} className="g-btn is-ghost is-small">
          {g.placement.open}
        </Link>
      }
    />
  )
  if (!path.data) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        {path.error ? (
          <ServerErrorCard error={path.error} onRetry={path.refetch} retrying={path.isFetching} />
        ) : (
          <LoadState />
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {header}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <LevelChips
            value={level}
            current={current}
            label={g.curriculum.level}
            getHref={(lv) => learnPath(lang, "path", lv)}
            lockedLabel={(lv) => (isOpenLevel(lv) ? "" : fmt(p.levelLocked, { level: lv }))}
          />
          {!path.data.levelUnlocked && (
            <LockedLevelCard
              lang={lang}
              level={level}
              current={current}
              until={challenges.find((x) => x.level === level)?.until}
            />
          )}
          <LevelSummary level={level} passed={path.data.unitsDone} total={path.data.unitsTotal} />
          <ul aria-label={fmt(p.unitsLabel, { level })} className="flex flex-col gap-3">
            {units.map((u, index) => {
              const open = index === openIndex
              const locked = u.status === "locked"
              const color = unitColor(level, index)
              const skipped =
                open && locked && path.data.levelUnlocked
                  ? units
                      .filter((x) => x.unitNumber < u.unitNumber && x.status !== "completed")
                      .map((x) => ({ level, unit: x.unitNumber - 1 }))
                  : []
              return (
                <li key={u.unitId} style={{ "--uc": color }}>
                  <UnitBand
                    color={color}
                    index={index}
                    name={u.titleVi}
                    sub={`${fmt(p.unitLabel, { level, n: u.unitNumber })}${u.grammarTitle ? ` · ${u.grammarTitle}` : ""}`}
                    done={u.lessonsDone}
                    total={u.lessonsTotal}
                    passed={u.status === "completed"}
                    locked={locked}
                    open={open}
                    onToggle={() => toggleUnit(index)}
                    notebookTo={learnPath(lang, "path", level, index, "notebook")}
                    notebookLabel={fmt(p.notebook, { n: u.unitNumber })}
                  />
                  {skipped.length > 0 && (
                    <JumpCard
                      unit={index}
                      name={u.titleVi}
                      skipped={skipped}
                      to={playPath(lang, "jump", level, index)}
                    />
                  )}
                  {open && <ServerUnitPath lang={lang} level={level} unit={u} target={target} />}
                </li>
              )
            })}
          </ul>
          <div className="lg:hidden">
            <ChallengeList lang={lang} levels={challenges} />
          </div>
        </div>

        <aside className="hidden flex-col gap-4 lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          {openUnit && <ServerNotebook key={openUnit.unitId} lang={lang} unit={openUnit} />}
          <ChallengeList lang={lang} levels={challenges} />
        </aside>
      </div>
    </div>
  )
}

export default ServerPath

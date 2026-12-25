import React, { useEffect, useMemo, useState } from "react"
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom"
import { GAME_RULES } from "../constants/catGame"
import { PERSONALITY_POSES } from "../constants/catPoses"
import { PATH_OFFSETS, isLevel, unitColor } from "../constants/learnModes"
import { fmt } from "../i18n"
import useLearnText from "../hooks/useLearnText"
import useCurriculum from "../hooks/useCurriculum"
import useCatGameState from "../context/useCatGameState"
import { learnPath, playPath } from "../utils/catGamePaths"
import { buildUnitLessons } from "../utils/curriculum"
import { lessonKey, levelOf, unitTestKey } from "../utils/catGameState"
import {
  challengeLevels,
  isLessonOpen,
  isLevelOpen,
  isTestOpen,
  isUnitOpen,
  jumpRange,
  nextTarget,
  unitDoneCount,
} from "../utils/pathLocks"
import Cat from "../components/Cat"
import SectionHeader from "../components/SectionHeader"
import LevelChips from "../components/learn/LevelChips"
import ChallengeList from "../components/path/ChallengeList"
import JumpCard from "../components/path/JumpCard"
import PathNode from "../components/path/PathNode"
import UnitBand from "../components/path/UnitBand"
import UnitNotebook from "../components/path/UnitNotebook"
import LevelSummary from "../components/path/LevelSummary"
import LockedLevelCard from "../components/path/LockedLevelCard"
import ServerPath from "../components/path/ServerPath"
import { isServerPath } from "../utils/catGameServer"

const NODES_PER_UNIT = GAME_RULES.lessonsPerUnit + 1

/** Bản đồ zig-zag của một unit: 8 bài và bài tổng kết, mèo đứng cạnh (prototype: .path trong vPath). */
const UnitPath = ({ lang, level, units, unit, target }) => {
  const g = useLearnText()
  const { path: p, curriculum: c } = g
  const state = useCatGameState()
  const [pop, setPop] = useState(null)
  const lessons = useMemo(() => buildUnitLessons(lang, level, units, unit), [lang, level, units, unit])
  const pose = PERSONALITY_POSES[state.personality] || PERSONALITY_POSES.cute

  useEffect(() => {
    if (pop === null) return undefined
    const onKey = (e) => e.key === "Escape" && setPop(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [pop])

  const isCurrent = (lesson) => target && target.level === level && target.unit === unit && target.lesson === lesson
  const common = (index) => ({
    x: PATH_OFFSETS[index % PATH_OFFSETS.length],
    open: pop === index,
    onToggle: () => setPop((v) => (v === index ? null : index)),
    lockedText: p.lockedInfo,
    startLabel: p.startHere,
  })

  return (
    <ol className="g-path" aria-label={p.allLessons}>
      <li aria-hidden="true" className={`g-pathcat w-20 sm:w-24 ${unit % 2 ? "is-left" : "is-right"}`}>
        <Cat {...pose} skin={state.skin} props={[...(pose.props || []), ...state.wear]} />
      </li>
      {lessons.map((lesson) => {
        const done = Boolean(state.done[lang][lessonKey(level, unit, lesson.index)])
        const name = `${fmt(c.lesson, { n: lesson.index + 1 })} · ${c.skills[lesson.skill]} · ${c.focus[lesson.focus]}`
        const count = lesson.questions.length
        return (
          <PathNode
            key={lesson.index}
            {...common(lesson.index)}
            kind="lesson"
            done={done}
            locked={!isLessonOpen(state, lang, level, unit, lesson.index)}
            current={isCurrent(lesson.index)}
            label={name}
            tag={`${lesson.index + 1} · ${c.skills[lesson.skill]} · ${p.short[lesson.focus]}`}
            tagTone={`s${lesson.index >> 1}`}
            info={{
              title: name,
              body: done
                ? fmt(p.lessonInfoDone, { count })
                : fmt(p.lessonInfo, { count, food: GAME_RULES.food.lesson, perfect: GAME_RULES.food.perfect }),
              action: {
                to: learnPath(lang, "path", level, unit, lesson.index),
                label: done ? p.review : p.learnAndStart,
              },
            }}
          />
        )
      })}
      <PathNode
        {...common(GAME_RULES.lessonsPerUnit)}
        kind="test"
        done={Boolean(state.tests[lang][unitTestKey(level, unit)])}
        locked={!isTestOpen(state, lang, level, unit)}
        current={isCurrent("test")}
        label={p.testName}
        tag={p.legend.s4}
        tagTone="s4"
        info={{
          title: p.testName,
          body: fmt(p.testInfo, { pct: Math.round(GAME_RULES.testPass * 100), food: GAME_RULES.food.unitTest }),
          action: { to: playPath(lang, "path", level, unit, "test"), label: c.start },
        }}
      />
    </ol>
  )
}

/**
 * Lộ trình học (prototype: vPath trong 042-learning-map-va-gioi-thieu-bai.js), mục mặc định của tab Học.
 * Cột giữa: chip cấp, tóm tắt cấp, 20 băng unit; unit đang mở bung ra bản đồ zig-zag 9 nút.
 * Từ `lg` có cột phải dính: sổ tay của unit đang mở và danh sách Challenge. Dưới `lg` sổ tay là trang riêng.
 * `?unit=` giữ unit đang mở (mặc định là unit có bài kế tiếp), `?unit=none` là thu gọn hết.
 */
const LocalPathPage = ({ lang, level }) => {
  const g = useLearnText()
  const p = g.path
  const state = useCatGameState()
  const [params, setParams] = useSearchParams()
  const current = levelOf(state, lang)
  const units = useCurriculum(lang, level)

  const target = nextTarget(state, lang)
  const unitParam = params.get("unit")
  const fallback = target && target.level === level ? target.unit : 0
  const openUnit =
    unitParam === "none" ? null : Math.min(Math.max(Number(unitParam ?? fallback) || 0, 0), units.length - 1)
  const levelOpen = isLevelOpen(state, lang, level)
  const passed = units.filter((_, i) => state.tests[lang][unitTestKey(level, i)]).length
  const challenges = challengeLevels(state, lang)
  const toggleUnit = (index) => setParams({ unit: index === openUnit ? "none" : String(index) }, { replace: true })

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        title={g.modes.path.name}
        backTo={learnPath(lang)}
        backLabel={fmt(g.title, { lang: g.langNames[lang] })}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
          <LevelChips
            value={level}
            current={current}
            label={g.curriculum.level}
            getHref={(lv) => learnPath(lang, "path", lv)}
            lockedLabel={(lv) => (isLevelOpen(state, lang, lv) ? "" : fmt(p.levelLocked, { level: lv }))}
          />
          {!levelOpen && (
            <LockedLevelCard
              lang={lang}
              level={level}
              current={current}
              until={challenges.find((x) => x.level === level)?.until}
            />
          )}
          <LevelSummary level={level} passed={passed} total={units.length} />
          <ul aria-label={fmt(p.unitsLabel, { level })} className="flex flex-col gap-3">
            {units.map((u) => {
              const open = u.index === openUnit
              const unitOpen = isUnitOpen(state, lang, level, u.index)
              const color = unitColor(level, u.index)
              const skipped = open && !unitOpen ? jumpRange(state, lang, level, u.index) : []
              return (
                <li key={u.index} style={{ "--uc": color }}>
                  <UnitBand
                    color={color}
                    index={u.index}
                    name={u.name}
                    sub={`${fmt(p.unitLabel, { level, n: u.index + 1 })} · ${u.grammar.name}`}
                    done={unitDoneCount(state, lang, level, u.index)}
                    total={NODES_PER_UNIT}
                    passed={Boolean(state.tests[lang][unitTestKey(level, u.index)])}
                    locked={!unitOpen}
                    open={open}
                    onToggle={() => toggleUnit(u.index)}
                    notebookTo={learnPath(lang, "path", level, u.index, "notebook")}
                    notebookLabel={fmt(p.notebook, { n: u.index + 1 })}
                  />
                  {open && skipped.length > 0 && (
                    <JumpCard
                      unit={u.index}
                      name={u.name}
                      skipped={skipped}
                      to={playPath(lang, "jump", level, u.index)}
                    />
                  )}
                  {open && <UnitPath lang={lang} level={level} units={units} unit={u.index} target={target} />}
                </li>
              )
            })}
          </ul>
          <div className="lg:hidden">
            <ChallengeList lang={lang} levels={challenges} />
          </div>
        </div>

        <aside className="hidden flex-col gap-4 lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          {openUnit !== null && (
            <section className="g-card p-4">
              <h2 className="g-display mb-3 text-lg font-extrabold text-[var(--g-ink)]">
                {fmt(p.notebook, { n: openUnit + 1 })} · {units[openUnit].name}
              </h2>
              <UnitNotebook lang={lang} unit={units[openUnit]} compact />
            </section>
          )}
          <ChallengeList lang={lang} levels={challenges} />
        </aside>
      </div>
    </div>
  )
}

/** Đã nối API và ngôn ngữ này có Lộ trình ở server thì đọc từ server (components/path/ServerPath.jsx). */
const PathPage = () => {
  const { lang, level: levelParam } = useParams()
  const state = useCatGameState()
  if (levelParam !== undefined && !isLevel(levelParam)) return <Navigate to={learnPath(lang, "path")} replace />
  const level = isLevel(levelParam) ? levelParam : levelOf(state, lang)
  return isServerPath(state, lang) ? (
    <ServerPath lang={lang} level={level} />
  ) : (
    <LocalPathPage lang={lang} level={level} />
  )
}

export default PathPage

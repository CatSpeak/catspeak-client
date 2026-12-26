import React, { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Check, Volume2 } from "lucide-react"
import { fmt } from "../i18n"
import useCatGameText from "../hooks/useCatGameText"
import { useSpeak, useVoiceList } from "../hooks/useSpeech"
import useCatGameState from "../context/useCatGameState"
import useCatGameDispatch from "../context/useCatGameDispatch"
import { GAME_LANGS } from "../constants/catGame"
import { DAILY_GOALS } from "../constants/shop"
import { levelOf } from "../utils/catGameState"
import { catGamePath } from "../utils/catGamePaths"
import SectionHeader from "../components/SectionHeader"

const PERSONALITIES = ["cute", "lazy", "energetic", "smart", "mischievous"]
const RATES = [0.75, 0.9, 1, 1.15]
const DEMO = { en: "Hello! Nice to meet you.", zh: "你好！很高兴认识你。", ja: "こんにちは。はじめまして。" }

/** Một nhóm nút chọn một (radio) dạng ô, ví dụ mục tiêu ngày, tính cách mèo, tốc độ đọc. */
const Choices = ({ label, options, value, onChange, cols = "grid-cols-3" }) => (
  <div role="radiogroup" aria-label={label} className={`grid gap-2 ${cols}`}>
    {options.map(([v, text, sub]) => {
      const on = v === value
      return (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onChange(v)}
          className={`flex min-h-12 flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-sm font-bold ${
            on ? "border-[var(--g-red)] bg-[var(--g-chip)]" : "border-[var(--g-line)] hover:border-[var(--g-red)]"
          }`}
        >
          <span className="flex items-center gap-1">
            {on && <Check size={14} aria-hidden="true" />}
            {text}
          </span>
          {sub && <small className="font-normal text-[var(--g-muted)]">{sub}</small>}
        </button>
      )
    })}
  </div>
)

const Card = ({ id, title, children }) => (
  <section id={id} aria-labelledby={`${id}-h`} className="g-card flex scroll-mt-24 flex-col gap-3 p-4">
    <h2 id={`${id}-h`} className="g-display text-lg font-extrabold">
      {title}
    </h2>
    {children}
  </section>
)

/** Ô nhập tên: giữ chữ đang gõ ở state riêng, ghi vào state game khi rời ô. Trang đặt `key` theo giá trị đã lưu. */
const NameField = ({ id, label, value, placeholder, max, onSave }) => {
  const [text, setText] = useState(value)
  return (
    <label htmlFor={id} className="flex flex-col gap-1 text-sm font-semibold">
      {label}
      <input
        id={id}
        value={text}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => onSave(text.trim())}
        className="rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-2 text-base font-normal text-[var(--g-ink)] focus:border-[var(--g-red)] focus:outline-none"
      />
    </label>
  )
}

/**
 * /:lang/game/settings — Cài đặt (prototype: vPfSet, PF_SECS trong 135-man-cai-dat.js; giọng đọc trong 129-giong-doc.js).
 * Trên web các mục nằm cùng một trang, có mục lục ở đầu. Giọng đọc dùng giọng có sẵn của trình duyệt.
 * Không port: mục tiêu học (dữ liệu onboarding), chủ đề sáng/tối (theo cài đặt của client), nhạc nền,
 * giọng nhân vật của host prototype và "đổi giọng mỗi câu", gói hội viên.
 */
const SettingsPage = () => {
  const { lang } = useParams()
  const g = useCatGameText()
  const t = g.settings
  const state = useCatGameState()
  const dispatch = useCatGameDispatch()
  const voices = useVoiceList(lang)
  const speak = useSpeak(lang)
  const voice = state.voice[lang]
  const server = state.source === "server"
  const set = (key, value) => dispatch({ type: "setPref", key, value })
  const setVoice = (patch) => dispatch({ type: "setVoice", lang, patch })
  const sections = ["learning", "names", "course", "voice", "effects", "hints", "about"]

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader title={t.title} backTo={catGamePath(lang, "profile")} backLabel={g.tabs.profile} />
      <nav aria-label={t.toc}>
        <ul className="flex flex-wrap gap-2">
          {sections.map((s) => (
            <li key={s}>
              <a href={`#set-${s}`} className="g-tag hover:border-[var(--g-red)]">
                {fmt(t[s].title, { lang: g.langNames[lang] })}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-5">
          <Card id="set-learning" title={t.learning.title}>
            <Choices
              label={t.learning.goal}
              value={state.dailyMinutes}
              onChange={(v) => set("dailyMinutes", v)}
              options={Object.entries(DAILY_GOALS).map(([m, xp]) => [
                Number(m),
                fmt(t.learning.minutes, { n: m }),
                `${xp} XP`,
              ])}
            />
            <p className="text-sm font-semibold">{t.learning.personality}</p>
            <Choices
              label={t.learning.personality}
              value={state.personality}
              onChange={(v) => set("personality", v)}
              options={PERSONALITIES.map((p) => [p, t.learning.personalities[p]])}
            />
          </Card>

          <Card id="set-names" title={t.names.title}>
            <NameField
              key={`u-${state.userName}`}
              id="set-user"
              label={t.names.user}
              value={state.userName}
              placeholder={g.profile.you}
              max={24}
              onSave={(v) => set("userName", v)}
            />
            {server && <p className="text-xs text-[var(--g-muted)]">{t.names.userServer}</p>}
            <NameField
              key={`c-${state.catName}`}
              id="set-cat"
              label={t.names.cat}
              value={state.catName}
              max={16}
              onSave={(v) => set("catName", v || "Miu")}
            />
          </Card>

          <Card id="set-course" title={t.course.title}>
            <p className="text-sm text-[var(--g-muted)]">{t.course.note}</p>
            <ul className="flex flex-col gap-2">
              {GAME_LANGS.map((l) => (
                <li key={l}>
                  <Link
                    to={catGamePath(l, "settings")}
                    aria-current={l === lang ? "page" : undefined}
                    className={`flex items-center justify-between gap-3 rounded-xl border-2 p-3 hover:border-[var(--g-red)] ${
                      l === lang ? "border-[var(--g-red)] bg-[var(--g-chip)]" : "border-[var(--g-line)]"
                    }`}
                  >
                    <span>
                      <b className="block">{g.langNames[l]}</b>
                      <small className="text-[var(--g-muted)]">
                        {fmt(g.profile.level, { level: levelOf(state, l) })}
                      </small>
                    </span>
                    {l === lang && <Check size={18} aria-label={g.profile.current} />}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card id="set-voice" title={fmt(t.voice.title, { lang: g.langNames[lang] })}>
            <p className="text-sm text-[var(--g-muted)]">{t.voice.note}</p>
            <p className="text-sm font-semibold">{t.voice.rate}</p>
            <Choices
              label={t.voice.rate}
              cols="grid-cols-4"
              value={voice.rate}
              onChange={(v) => setVoice({ rate: v })}
              options={RATES.map((r, i) => [r, t.voice.rates[i]])}
            />
            {voices.length > 1 ? (
              <label htmlFor="set-voice-name" className="flex flex-col gap-1 text-sm font-semibold">
                {t.voice.name}
                <select
                  id="set-voice-name"
                  value={voice.name}
                  onChange={(e) => setVoice({ name: e.target.value })}
                  className="rounded-xl border-2 border-[var(--g-line)] bg-[var(--g-card)] px-3 py-2 font-normal text-[var(--g-ink)]"
                >
                  <option value="">{t.voice.auto}</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm text-[var(--g-muted)]">{voices.length ? t.voice.oneVoice : t.voice.noVoice}</p>
            )}
            <button type="button" className="g-btn is-ghost self-start" onClick={() => speak(DEMO[lang])}>
              <Volume2 size={18} aria-hidden="true" />
              {t.voice.demo}
            </button>
            <p className="text-xs text-[var(--g-muted)]">{t.voice.tip}</p>
          </Card>

          <Card id="set-effects" title={t.effects.title}>
            <Choices
              label={t.effects.festive}
              cols="grid-cols-2"
              value={state.festive}
              onChange={(v) => set("festive", v)}
              options={[
                [true, t.effects.on],
                [false, t.effects.off],
              ]}
            />
            <p className="text-sm text-[var(--g-muted)]">{t.effects.festiveNote}</p>
            <p className="text-sm text-[var(--g-muted)]">{t.effects.motion}</p>
          </Card>

          <Card id="set-hints" title={t.hints.title}>
            <Choices
              label={t.hints.title}
              cols="grid-cols-2"
              value={!state.hintsOff}
              onChange={(v) => set("hintsOff", !v)}
              options={[
                [true, t.effects.on],
                [false, t.effects.off],
              ]}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="g-btn is-ghost is-small"
                onClick={() => dispatch({ type: "resetHints" })}
              >
                {t.hints.reset}
              </button>
              <Link to={catGamePath(lang, "guide")} className="g-btn is-ghost is-small">
                {t.hints.guide}
              </Link>
            </div>
          </Card>

          <Card id="set-about" title={t.about.title}>
            <p className="text-sm">{t.about.body}</p>
            <p className="text-sm text-[var(--g-muted)]">{t.about.coin}</p>
            <p className="text-sm text-[var(--g-muted)]">{server ? t.about.savedServer : t.about.saved}</p>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default SettingsPage

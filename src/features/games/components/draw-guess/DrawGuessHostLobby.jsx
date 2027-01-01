import React, { useState } from "react"
import { Clock, Dices, Play, Sparkles, UserCheck, Users } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import Avatar from "@/shared/components/ui/Avatar"
import mascotWelcome from "@/features/tour-guide/assets/mascot/mascot_step1_welcome.png"
import {
  DRAW_DURATION_PRESETS,
  MAX_DRAW_DURATION_SEC,
  MIN_DRAW_DURATION_SEC,
  clampDrawDuration,
  clampTotalRounds,
} from "../../utils/drawGuessProtocol"
import DrawGuessVocabPanel from "./DrawGuessVocabPanel"

const DrawGuessHostLobby = ({ game }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}
  const { config, players, isLocalHost, updateConfig, startNextRound, vocabWords } = game
  const isVocab = config.wordSource === "vocab"
  const hasPlayers = players.length > 0
  const canStart = hasPlayers && (!isVocab || vocabWords.length >= 2)
  const [customSeconds, setCustomSeconds] = useState(String(config.drawDurationSec || 60))

  if (!isLocalHost) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <img
          src={mascotWelcome}
          alt="CatSpeak Mascot"
          className="h-36 w-36 object-contain drop-shadow-md"
        />
        <div className="space-y-1.5">
          <h3 className="text-xl font-black text-cath-red-700 dark:text-red-400">
            {copy.title || "CatSketch — Đuổi Hình Bắt Chữ"}
          </h3>
          <p className="max-w-sm text-sm text-slate-600 dark:text-neutral-300">
            {copy.waitingHostSetup ||
              "Đang chờ chủ phòng chọn người ra đề, họa sĩ và thời gian vẽ..."}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {players.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold shadow-2xs dark:border-[#3F3F3F] dark:bg-[#242424]"
            >
              <Avatar size={22} src={p.avatarUrl} name={p.name} />
              <span className="max-w-[120px] truncate">{p.name}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const handleCustomDurationBlur = () => {
    const clamped = clampDrawDuration(customSeconds)
    setCustomSeconds(String(clamped))
    updateConfig({ drawDurationSec: clamped })
  }

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-4 overflow-y-auto p-3 md:p-5">
      {/* Mascot Hero Banner */}
      <div className="flex items-center gap-4 rounded-2xl border border-red-200/80 bg-gradient-to-r from-red-50 via-white to-amber-50 p-4 shadow-2xs dark:border-red-900/40 dark:from-red-950/35 dark:via-[#1E1E1E] dark:to-amber-950/20">
        <img
          src={mascotWelcome}
          alt="CatSpeak Mascot"
          className="h-20 w-20 shrink-0 object-contain drop-shadow-sm sm:h-24 sm:w-24"
        />
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1 rounded-full bg-cath-red-700/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-cath-red-700 dark:bg-red-500/20 dark:text-red-300">
            <Sparkles size={12} />
            <span>{copy.hostSetupBadge || "Thiết lập chủ phòng"}</span>
          </div>
          <h3 className="mt-1 text-lg font-black text-slate-900 dark:text-white sm:text-xl">
            {copy.title || "CatSketch — Đuổi Hình Bắt Chữ"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-neutral-300 sm:text-sm">
            {copy.lobbyDesc ||
              "Chọn người đặt từ khóa, người vẽ (hoặc Random), chỉnh thời gian vẽ rồi bắt đầu!"}
          </p>
        </div>
      </div>

      {/* Word source */}
      <div className="rounded-2xl border border-border bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]">
        <div className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
          {copy.wordSourceLabel || "Nguồn từ khóa"}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: "manual", label: copy.wordSourceManual || "Người ra đề tự đặt" },
            { id: "vocab", label: copy.wordSourceVocab || "Danh sách từ vựng" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => updateConfig({ wordSource: opt.id })}
              className={`rounded-xl px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                config.wordSource === opt.id
                  ? "bg-cath-red-700 text-white shadow-sm"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#2C2C2C] dark:text-neutral-200 dark:hover:bg-[#363636]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {isVocab && (
          <p className="mt-2 text-[11px] text-slate-500 dark:text-neutral-400">
            {copy.vocabAutoNote ||
              "Họa sĩ được random không lặp cho đến khi mọi người đều đã vẽ. Game tự chạy theo số vòng đã cài."}
          </p>
        )}
      </div>

      {isVocab && <DrawGuessVocabPanel game={game} />}

      {/* Role Cards */}
      {!isVocab && (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* Word Setter */}
        <div className="rounded-2xl border border-border bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <UserCheck size={16} className="text-cath-red-600 dark:text-red-400" />
            <span>{copy.wordSetterLabel || "Người đặt từ khóa"}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: "host", label: copy.setterHost || "Tôi (Host)" },
              { id: "random", label: copy.roleRandom || "Random" },
              { id: "pick", label: copy.rolePick || "Chỉ định" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  updateConfig({
                    wordSetterMode: opt.id,
                    wordSetterId:
                      opt.id === "host"
                        ? game.myId
                        : opt.id === "pick"
                          ? config.wordSetterId || players[0]?.id
                          : null,
                  })
                }
                className={`rounded-xl px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  config.wordSetterMode === opt.id
                    ? "bg-cath-red-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#2C2C2C] dark:text-neutral-200 dark:hover:bg-[#363636]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {config.wordSetterMode === "pick" && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {players.map((p) => {
                const selected = String(config.wordSetterId) === String(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateConfig({ wordSetterId: p.id })}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? "border-cath-red-600 bg-red-50 text-cath-red-700 dark:border-red-500 dark:bg-red-950/50 dark:text-red-300"
                        : "border-border bg-white text-slate-700 hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-neutral-200"
                    }`}
                  >
                    <Avatar size={18} src={p.avatarUrl} name={p.name} />
                    <span className="max-w-[100px] truncate">{p.name}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Drawer */}
        <div className="rounded-2xl border border-border bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Dices size={16} className="text-cath-red-600 dark:text-red-400" />
            <span>{copy.drawerLabel || "Người vẽ"}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: "random", label: copy.drawerRandom || "Random ngẫu nhiên" },
              { id: "pick", label: copy.drawerPick || "Chọn người vẽ" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  updateConfig({
                    drawerMode: opt.id,
                    drawerId:
                      opt.id === "pick" ? config.drawerId || players[0]?.id : null,
                  })
                }
                className={`rounded-xl px-2 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  config.drawerMode === opt.id
                    ? "bg-cath-red-700 text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#2C2C2C] dark:text-neutral-200 dark:hover:bg-[#363636]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {config.drawerMode === "pick" && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {players.map((p) => {
                const selected = String(config.drawerId) === String(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => updateConfig({ drawerId: p.id })}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? "border-cath-red-600 bg-red-50 text-cath-red-700 dark:border-red-500 dark:bg-red-950/50 dark:text-red-300"
                        : "border-border bg-white text-slate-700 hover:bg-slate-50 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-neutral-200"
                    }`}
                  >
                    <Avatar size={18} src={p.avatarUrl} name={p.name} />
                    <span className="max-w-[100px] truncate">{p.name}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Draw Duration & Rules */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Clock size={16} className="text-cath-red-600 dark:text-red-400" />
              <span>{copy.drawDurationLabel || "Thời gian vẽ"}</span>
            </span>
            <span className="text-xs font-bold text-cath-red-700 dark:text-red-400">
              {config.drawDurationSec}s
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DRAW_DURATION_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setCustomSeconds(String(sec))
                  updateConfig({ drawDurationSec: sec })
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  config.drawDurationSec === sec
                    ? "bg-cath-red-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-[#2C2C2C] dark:text-neutral-200"
                }`}
              >
                {sec}s
              </button>
            ))}
            <input
              type="number"
              min={MIN_DRAW_DURATION_SEC}
              max={MAX_DRAW_DURATION_SEC}
              value={customSeconds}
              onChange={(e) => setCustomSeconds(e.target.value)}
              onBlur={handleCustomDurationBlur}
              aria-label={copy.drawDurationLabel || "Draw duration"}
              className="w-20 rounded-lg border border-border bg-slate-50 px-2 py-1 text-center text-xs font-bold text-slate-900 outline-none focus:border-cath-red-500 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-white"
            />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3 dark:border-[#333]">
            <span className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              {copy.roundsLabel || "Số vòng"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updateConfig({ totalRounds: clampTotalRounds(config.totalRounds - 1) })
                }
                className="h-7 w-7 rounded-lg bg-slate-100 font-bold hover:bg-slate-200 dark:bg-[#2C2C2C] dark:hover:bg-[#3A3A3A] cursor-pointer"
              >
                −
              </button>
              <span className="w-6 text-center text-sm font-black">{config.totalRounds}</span>
              <button
                type="button"
                onClick={() =>
                  updateConfig({ totalRounds: clampTotalRounds(config.totalRounds + 1) })
                }
                className="h-7 w-7 rounded-lg bg-slate-100 font-bold hover:bg-slate-200 dark:bg-[#2C2C2C] dark:hover:bg-[#3A3A3A] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]">
          <label className="flex cursor-pointer items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {copy.hostParticipatesLabel || "Chủ phòng tham gia chơi"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                {copy.hostParticipatesDesc ||
                  "Mặc định tắt: chủ phòng chỉ điều phối (không vẽ, không đoán, không tính điểm). Bật nếu muốn chơi cùng học viên."}
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(config.hostParticipates)}
              onChange={(e) => updateConfig({ hostParticipates: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-cath-red-600"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-border pt-3 dark:border-[#333]">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {copy.allGuessModeLabel || "Cho cả lớp cùng đoán đến hết giờ"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                {copy.allGuessModeDesc ||
                  "Khi tắt: người đầu tiên đoán đúng thắng ngay. Khi bật: ẩn đáp án trong chat chung để mọi người tiếp tục đoán."}
              </div>
            </div>
            <input
              type="checkbox"
              checked={!config.endOnFirstCorrect}
              onChange={(e) => updateConfig({ endOnFirstCorrect: !e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-cath-red-600"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-border pt-3 dark:border-[#333]">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {copy.autoHintsLabel || "Tự động mở chữ cái gợi ý"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                {copy.autoHintsDesc || "Mở dần ký tự ở mốc 50% và 25% thời gian."}
              </div>
            </div>
            <input
              type="checkbox"
              checked={config.autoHints}
              onChange={(e) => updateConfig({ autoHints: e.target.checked })}
              className="mt-0.5 h-4 w-4 accent-cath-red-600"
            />
          </label>
        </div>
      </div>

      {/* Player Roster & Start */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-3 dark:border-[#3F3F3F] dark:bg-[#202020]">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 dark:text-neutral-300">
          <Users size={15} />
          <span>
            {(copy.playersReady || "{{count}} người chơi sẵn sàng").replaceAll(
              "{{count}}",
              String(players.length),
            )}
          </span>
          {!hasPlayers && (
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {copy.needParticipatingPlayer ||
                "Chưa có học viên nào trong phòng (hoặc bật 'Chủ phòng tham gia chơi' để bắt đầu)."}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => startNextRound()}
          disabled={!canStart}
          className="inline-flex items-center gap-2 rounded-xl bg-cath-red-700 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-cath-red-700/25 transition-all hover:bg-cath-red-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <Play size={16} fill="currentColor" />
          <span>{copy.startRoundBtn || "Bắt đầu vòng 1"}</span>
        </button>
      </div>
    </div>
  )
}

export default DrawGuessHostLobby

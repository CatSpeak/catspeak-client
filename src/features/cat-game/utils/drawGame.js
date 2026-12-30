import { DRAW_WORDS } from "../constants/drawWords"
import { shuffle } from "./random"

/**
 * Minigame 6: một người vẽ, cả nhóm đoán (prototype: dgStart, dgPickWord, dgReveal, dgHint trong 212-doan-hinh.js),
 * chế độ chơi chung một máy. Gợi ý hiện dần: còn 60% thời gian thì lộ chữ đầu, còn 30% thì lộ nghĩa tiếng Việt.
 * Người đoán đúng được 50 + tới 50 theo thời gian còn lại, người vẽ được 40.
 */
export const DRAW_GAME = Object.freeze({
  maxPlayers: 8,
  rounds: [1, 2, 3],
  seconds: [60, 80, 100],
  colors: ["#222222", "#e3222f", "#f0782a", "#f2b632", "#2e9d4b", "#1e63d6", "#8e44ad", "#8b5a2b"],
  sizes: [4, 8, 16],
  players: ["#e3222f", "#1e63d6", "#2e9d4b", "#d99a00", "#8e44ad", "#e8590c", "#0f9aa0", "#d6336c"],
  guessBase: 50,
  guessSpeed: 50,
  drawer: 40,
})

const WORDS = DRAW_WORDS.map(([en, zh, py, ja, kana, vi]) => ({ en: en.split("/")[0], zh, py, ja, kana, vi }))

export const drawWord = (w, lang) => (lang === "en" ? w.en : lang === "zh" ? w.zh : w.ja)
export const drawReading = (w, lang) => (lang === "zh" ? w.py : lang === "ja" && w.kana !== w.ja ? w.kana : "")

/** 3 từ để người vẽ chọn, tránh các từ đã vẽ trong ván (hết từ thì dùng lại từ đầu). */
export const pickDrawWords = (used, rand = Math.random) => {
  const pool = WORDS.filter((w) => !used.includes(w.en))
  return shuffle(pool.length >= 3 ? pool : WORDS, rand).slice(0, 3)
}

/** Mức gợi ý theo phần thời gian còn lại (0–1). */
export const hintLevel = (left) => (left < 0.3 ? 2 : left < 0.6 ? 1 : 0)

/** Gợi ý chữ đầu: chữ cái đầu (en), âm đầu pinyin (zh), kana đầu (ja). */
export const firstHint = (w, lang) =>
  lang === "en" ? w.en[0].toUpperCase() : lang === "zh" ? `${w.py.split(" ")[0].slice(0, 2)}…` : [...w.kana][0]

export const guessPoints = (left) => DRAW_GAME.guessBase + Math.round(DRAW_GAME.guessSpeed * Math.max(0, left))

/** XP cuối ván: 20 và 5 cho mỗi tranh được đoán đúng. */
export const drawXp = (gallery) => 20 + gallery.filter((x) => x.ok).length * 5

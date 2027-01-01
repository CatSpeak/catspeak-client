/**
 * Vocabulary list import (paste / .docx / .txt / .csv) and no-repeat random picking
 * for CatSketch "Vocabulary list" mode. Everything runs client-side on the Host.
 */

import { MAX_KEYWORD_LENGTH, normalizeKeyword } from "./drawGuessMatcher"

export const MAX_VOCAB_WORDS = 500
export const MAX_VOCAB_FILE_BYTES = 2 * 1024 * 1024
export const VOCAB_CHOICE_COUNT = 2
export const VOCAB_PICK_SEC = 30
export const VOCAB_RESULT_AUTO_NEXT_SEC = 8

const SPLIT_PATTERN = /[\r\n;\t,，、；]+/
const LEADING_MARK_PATTERN = /^\s*(?:[-*•·●▪◦]+|\(?\d{1,3}[.)\]:-])\s*/u
const SUPPORTED_EXTENSIONS = [".docx", ".txt", ".csv", ".md"]

const keyOf = (word) => word.normalize("NFC").toLowerCase()

/** Parse raw text into a clean, de-duplicated vocabulary list. */
export const parseVocabText = (rawText, { max = MAX_VOCAB_WORDS } = {}) => {
  const seen = new Set()
  const words = []
  for (const part of String(rawText ?? "").split(SPLIT_PATTERN)) {
    const word = normalizeKeyword(part.replace(LEADING_MARK_PATTERN, ""))
    if (!word || word.length > MAX_KEYWORD_LENGTH) continue
    const key = keyOf(word)
    if (seen.has(key)) continue
    seen.add(key)
    words.push(word)
    if (words.length >= max) break
  }
  return words
}

const decodeXmlEntities = (text) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, "&")

/** Convert WordprocessingML (word/document.xml) into plain text, one paragraph per line. */
export const extractTextFromDocxXml = (xml) =>
  decodeXmlEntities(
    String(xml ?? "")
      .replace(/<w:tab\b[^>]*\/>/g, "\t")
      .replace(/<w:(?:br|cr)\b[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  )

const getExtension = (name) => {
  const match = /\.[^./\\]+$/.exec(String(name ?? "").toLowerCase())
  return match ? match[0] : ""
}

/**
 * Read a vocabulary file (.docx, .txt, .csv, .md).
 * Rejects with Error(code) where code is: "unsupported" | "too_large" | "empty" | "invalid".
 */
export const readVocabFile = async (file) => {
  if (!file) throw new Error("invalid")
  const ext = getExtension(file.name)
  if (!SUPPORTED_EXTENSIONS.includes(ext)) throw new Error("unsupported")
  if (file.size > MAX_VOCAB_FILE_BYTES) throw new Error("too_large")

  let text = ""
  if (ext === ".docx") {
    try {
      const { default: JSZip } = await import("jszip")
      const zip = await JSZip.loadAsync(await file.arrayBuffer())
      const entry = zip.file("word/document.xml")
      if (!entry) throw new Error("invalid")
      const xml = await entry.async("string")
      text = extractTextFromDocxXml(xml)
    } catch {
      throw new Error("invalid")
    }
  } else {
    text = await file.text()
  }

  const words = parseVocabText(text)
  if (words.length === 0) throw new Error("empty")
  return words
}

const pickOne = (list) => list[Math.floor(Math.random() * list.length)]

/**
 * Pick `count` random words avoiding repeats until the whole list was used.
 * `usedKeys` is a Set mutated in place (reset automatically when exhausted).
 */
export const pickVocabChoices = (words, usedKeys, count = VOCAB_CHOICE_COUNT) => {
  const list = Array.isArray(words) ? words : []
  if (list.length === 0) return []
  const target = Math.min(count, list.length)

  const choices = []
  while (choices.length < target) {
    let pool = list.filter(
      (w) =>
        !usedKeys.has(keyOf(w)) && !choices.some((c) => keyOf(c) === keyOf(w)),
    )
    if (pool.length === 0) {
      // Every word was used: start a fresh cycle (keep this round's picks out of it).
      usedKeys.clear()
      pool = list.filter((w) => !choices.some((c) => keyOf(c) === keyOf(w)))
    }
    if (pool.length === 0) break
    choices.push(pickOne(pool))
  }
  return choices
}

export const markVocabWordUsed = (usedKeys, word) => {
  if (word) usedKeys.add(keyOf(String(word)))
}

/**
 * Pick the next drawer at random, avoiding players who already drew until everyone has.
 * `drawnIds` is a Set mutated in place. Returns the chosen player (or null).
 */
export const pickNextDrawer = (
  players,
  drawnIds,
  lastDrawerId = null,
  excludeIds = new Set(),
) => {
  const list = Array.isArray(players) ? players : []
  if (list.length === 0) return null
  const eligible = list.filter((p) => !excludeIds.has(String(p.id)))
  const candidates = eligible.length > 0 ? eligible : list
  let pool = candidates.filter((p) => !drawnIds.has(String(p.id)))
  if (pool.length === 0) {
    candidates.forEach((p) => drawnIds.delete(String(p.id)))
    pool =
      candidates.length > 1
        ? candidates.filter((p) => String(p.id) !== String(lastDrawerId))
        : candidates
  }
  const drawer = pickOne(pool)
  drawnIds.add(String(drawer.id))
  return drawer
}

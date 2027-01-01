import React, { useRef, useState } from "react"
import { FileUp, ListChecks, Trash2 } from "lucide-react"

import { useLanguage } from "@/shared/context/LanguageContext"
import {
  MAX_VOCAB_WORDS,
  parseVocabText,
  readVocabFile,
} from "../../utils/drawGuessVocab"

const ERROR_FALLBACKS = {
  unsupported: "Chỉ hỗ trợ file .docx, .txt, .csv hoặc .md",
  too_large: "File quá lớn (tối đa 2 MB)",
  empty: "Không tìm thấy từ vựng nào trong nội dung",
  invalid: "Không đọc được file. Hãy kiểm tra lại định dạng",
}

const DrawGuessVocabPanel = ({ game }) => {
  const { t } = useLanguage()
  const copy = t?.rooms?.game?.drawGuess ?? {}
  const { vocabWords, setVocabWords } = game
  const [text, setText] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const fileRef = useRef(null)

  const errorMessage = (code) =>
    copy[`vocabErr_${code}`] || ERROR_FALLBACKS[code] || ERROR_FALLBACKS.invalid

  const applyText = () => {
    const words = parseVocabText(text)
    if (words.length === 0) {
      setError(errorMessage("empty"))
      return
    }
    setError("")
    setVocabWords(words)
  }

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    setLoading(true)
    try {
      const words = await readVocabFile(file)
      setError("")
      setVocabWords(words)
      setText(words.join("\n"))
    } catch (err) {
      setError(errorMessage(err?.message))
    } finally {
      setLoading(false)
    }
  }

  const clearAll = () => {
    setText("")
    setError("")
    setVocabWords([])
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-4 shadow-2xs dark:border-[#3F3F3F] dark:bg-[#202020]">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <ListChecks size={16} className="text-cath-red-600 dark:text-red-400" />
          <span>{copy.vocabPanelTitle || "Danh sách từ vựng"}</span>
        </span>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          {(copy.vocabCount || "{{count}} từ").replaceAll(
            "{{count}}",
            String(vocabWords.length),
          )}
        </span>
      </div>
      <p className="mb-3 text-[11px] text-slate-500 dark:text-neutral-400">
        {copy.vocabPanelDesc ||
          "Mỗi vòng, họa sĩ được chọn ngẫu nhiên (không lặp) sẽ nhận 2 từ ngẫu nhiên và có 30 giây chọn 1 từ để vẽ."}
      </p>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        maxLength={20000}
        placeholder={
          copy.vocabPastePlaceholder ||
          "Dán danh sách từ vựng (mỗi từ một dòng hoặc cách nhau bằng dấu phẩy)"
        }
        className="w-full resize-y rounded-xl border border-border bg-slate-50 p-2.5 text-xs text-slate-900 outline-none focus:border-cath-red-500 dark:border-[#3F3F3F] dark:bg-[#2A2A2A] dark:text-white"
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={applyText}
          disabled={!text.trim()}
          className="rounded-xl bg-cath-red-700 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-cath-red-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {copy.vocabApplyBtn || "Áp dụng danh sách"}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-[#3F3F3F] dark:bg-[#242424] dark:text-neutral-200 cursor-pointer"
        >
          <FileUp size={14} />
          <span>{copy.vocabImportBtn || "Nhập từ file (.docx, .txt)"}</span>
        </button>
        {vocabWords.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 cursor-pointer"
          >
            <Trash2 size={14} />
            <span>{copy.vocabClearBtn || "Xóa"}</span>
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".docx,.txt,.csv,.md"
          onChange={handleFile}
          className="hidden"
          data-testid="draw-guess-vocab-file"
        />
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {vocabWords.length >= MAX_VOCAB_WORDS && (
        <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
          {(copy.vocabMaxNote || "Chỉ lấy tối đa {{max}} từ đầu tiên.").replaceAll(
            "{{max}}",
            String(MAX_VOCAB_WORDS),
          )}
        </p>
      )}
      {vocabWords.length > 0 && vocabWords.length < 2 && (
        <p className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
          {copy.vocabNeedTwo || "Cần ít nhất 2 từ để bắt đầu."}
        </p>
      )}

      {vocabWords.length > 0 && (
        <div className="mt-3 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
          {vocabWords.slice(0, 40).map((word) => (
            <span
              key={word}
              className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-[#2C2C2C] dark:text-neutral-200"
            >
              {word}
            </span>
          ))}
          {vocabWords.length > 40 && (
            <span className="px-1 text-[11px] text-slate-500">+{vocabWords.length - 40}</span>
          )}
        </div>
      )}
    </div>
  )
}

export default DrawGuessVocabPanel

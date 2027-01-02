import React, { useState } from "react"
import { createPortal } from "react-dom"
import { BarChart3, Plus, Trash2, X } from "lucide-react"
import toast from "react-hot-toast"
import { PillButton } from "@/shared/components/ui/buttons"
import {
  useCreatePollMutation,
  useUpdatePollMutation,
} from "@/store/api/social/conversationsApi"
import { useLanguage } from "@/shared/context/LanguageContext"

const buildInitialOptions = (initialPoll) => {
  if (Array.isArray(initialPoll?.options) && initialPoll.options.length >= 2) {
    return initialPoll.options.map((o) => ({
      id: o.id || null,
      text: o.text || "",
      voterCount: Number.isFinite(o.voteCount)
        ? o.voteCount
        : Array.isArray(o.voterIds)
          ? o.voterIds.length
          : 0,
    }))
  }
  return [
    { id: null, text: "", voterCount: 0 },
    { id: null, text: "", voterCount: 0 },
  ]
}

const CreatePollModal = ({
  open,
  onClose,
  onSuccess,
  conversationId,
  mode = "create",
  messageId = null,
  initialPoll = null,
}) => {
  const { t } = useLanguage()
  const isEdit = mode === "edit" && Boolean(messageId)

  const [question, setQuestion] = useState(initialPoll?.question || "")
  const [options, setOptions] = useState(() => buildInitialOptions(initialPoll))
  const [allowMultiple, setAllowMultiple] = useState(
    Boolean(initialPoll?.allowMultiple),
  )
  const [prevOpen, setPrevOpen] = useState(open)

  if (open && !prevOpen) {
    setPrevOpen(true)
    setQuestion(initialPoll?.question || "")
    setOptions(buildInitialOptions(initialPoll))
    setAllowMultiple(Boolean(initialPoll?.allowMultiple))
  } else if (!open && prevOpen) {
    setPrevOpen(false)
  }

  const [createPoll, { isLoading: isCreating }] = useCreatePollMutation()
  const [updatePoll, { isLoading: isUpdating }] = useUpdatePollMutation()
  const isLoading = isCreating || isUpdating

  if (!open) return null

  const resetAndClose = () => {
    if (!isEdit) {
      setQuestion("")
      setOptions([
        { id: null, text: "", voterCount: 0 },
        { id: null, text: "", voterCount: 0 },
      ])
      setAllowMultiple(false)
    }
    onClose?.()
  }

  const handleOptionChange = (index, value) => {
    setOptions((prev) =>
      prev.map((item, i) => (i === index ? { ...item, text: value } : item)),
    )
  }

  const handleAddOption = () => {
    if (options.length >= 10) return
    setOptions((prev) => [...prev, { id: null, text: "", voterCount: 0 }])
  }

  const handleRemoveOption = (index) => {
    if (options.length <= 2) return
    if (options[index]?.voterCount > 0) return
    setOptions((prev) => prev.filter((_, i) => i !== index))
  }

  const cleanedOptions = options
    .map((o) => ({ id: o.id, text: (o.text || "").trim() }))
    .filter((o) => o.text.length > 0)

  const canSubmit =
    question.trim().length > 0 && cleanedOptions.length >= 2 && !isLoading

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canSubmit || !conversationId) return

    const seen = new Set()
    for (const opt of cleanedOptions) {
      const normalized = opt.text.toLowerCase()
      if (seen.has(normalized)) {
        toast.error(
          t?.chat?.poll?.duplicateOptions ||
            "Các lựa chọn bình chọn không được trùng nhau.",
        )
        return
      }
      seen.add(normalized)
    }

    try {
      if (isEdit) {
        await updatePoll({
          conversationId,
          messageId,
          question: question.trim(),
          options: cleanedOptions,
          allowMultiple,
        }).unwrap()
        toast.success(t?.chat?.poll?.updatedSuccess || "Đã cập nhật bình chọn")
      } else {
        await createPoll({
          conversationId,
          question: question.trim(),
          options: cleanedOptions.map((o) => o.text),
          allowMultiple,
        }).unwrap()
        toast.success(t?.chat?.poll?.createdSuccess || "Đã tạo bình chọn")
      }
      resetAndClose()
      onSuccess?.()
    } catch (err) {
      console.error("Failed to save poll:", err)
      toast.error(
        err?.data?.message ||
          (isEdit
            ? t?.chat?.poll?.updateFailed || "Không thể cập nhật bình chọn"
            : t?.chat?.poll?.createFailed || "Không thể tạo bình chọn"),
      )
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
      onClick={resetAndClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full h-[100dvh] sm:h-auto sm:max-w-md sm:max-h-[90dvh] flex flex-col rounded-none sm:rounded-2xl bg-white dark:bg-[#212121] border-0 sm:border border-border dark:border-[#3F3F3F] shadow-xl p-5 gap-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#990011]/10 text-[#990011] dark:bg-red-500/20 dark:text-red-300">
              <BarChart3 size={16} />
            </div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              {isEdit
                ? t?.chat?.poll?.editTitle || "Chỉnh sửa bình chọn"
                : t?.chat?.poll?.createTitle || "Tạo bình chọn"}
            </h3>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-[#2F2F2F] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-gray-600 dark:text-neutral-300">
            {t?.chat?.poll?.questionLabel || "Câu hỏi bình chọn"}
          </label>
          <input
            type="text"
            value={question}
            maxLength={300}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              t?.chat?.poll?.questionPlaceholder || "Ví dụ: Chọn giờ học bù tuần này?"
            }
            className="w-full rounded-xl bg-gray-100 dark:bg-[#272727] px-3 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#990011]/50"
            autoFocus
          />
        </div>

        <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
          <label className="text-xs font-medium text-gray-600 dark:text-neutral-300">
            {t?.chat?.poll?.optionsLabel || "Các lựa chọn"}
          </label>
          {options.map((opt, idx) => (
            <div key={opt.id || `new_${idx}`} className="flex items-center gap-2">
              <input
                type="text"
                value={opt.text}
                maxLength={120}
                onChange={(e) => handleOptionChange(idx, e.target.value)}
                placeholder={`${t?.chat?.poll?.optionPlaceholder || "Lựa chọn"} ${idx + 1}`}
                className="flex-1 rounded-xl bg-gray-100 dark:bg-[#272727] px-3 py-2 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#990011]/50"
              />
              {options.length > 2 && opt.voterCount === 0 && (
                <button
                  type="button"
                  onClick={() => handleRemoveOption(idx)}
                  aria-label="Remove option"
                  className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          ))}
        </div>

        {options.length < 10 && (
          <button
            type="button"
            onClick={handleAddOption}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#990011] dark:text-red-400 hover:underline cursor-pointer"
          >
            <Plus size={14} />
            {t?.chat?.poll?.addOption || "Thêm lựa chọn"}
          </button>
        )}

        <label className="flex items-center gap-2.5 text-xs text-gray-700 dark:text-neutral-300 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(e) => setAllowMultiple(e.target.checked)}
            className="h-4 w-4 accent-[#990011] rounded"
          />
          <span>
            {t?.chat?.poll?.allowMultiple || "Cho phép chọn nhiều phương án"}
          </span>
        </label>

        <div className="mt-auto sm:mt-0 flex items-center justify-end gap-2 pt-2 shrink-0">
          <PillButton
            type="button"
            variant="outline"
            onClick={resetAndClose}
            className="flex-1 sm:flex-none"
          >
            {t?.chat?.cancel || "Hủy"}
          </PillButton>
          <PillButton
            type="submit"
            disabled={!canSubmit}
            loading={isLoading}
            className="flex-1 sm:flex-none"
          >
            {isEdit
              ? t?.chat?.save || "Lưu"
              : t?.chat?.poll?.submit || "Tạo bình chọn"}
          </PillButton>
        </div>
      </form>
    </div>,
    document.body,
  )
}

export default CreatePollModal

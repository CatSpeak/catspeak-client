import React, { useRef, useState } from "react"
import { Editor } from "@tinymce/tinymce-react"
import { SendHorizonal, X } from "lucide-react"
import { PillButton } from "@/shared/components/ui/buttons"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTheme } from "@/shared/context/ThemeContext"
import { getTinyMceThemeInit } from "@/shared/utils/tinymceTheme"

/**
 * Phần nhập bình luận sử dụng TinyMCE rich-text editor.
 *
 * @param {string}   [currentUserAvatar] - URL avatar người dùng hiện tại
 * @param {string}   [currentUserName]   - Tên người dùng hiện tại
 * @param {string}   [placeholder]       - Placeholder cho editor
 * @param {function} [onSubmit]          - Callback(htmlContent) khi gửi bình luận
 */
const CommentInput = ({ onSubmit }) => {
  const { t } = useLanguage()
  const { isDark, resolvedTheme } = useTheme()
  const dict = t.courses.lectureHall.postDetail

  const [value, setValue] = useState("")
  const editorRef = useRef(null)

  const handleEditorChange = (newContent) => {
    setValue(newContent)
  }

  const handleSubmit = () => {
    // Strip HTML tags to check if there's actual text content
    const textOnly = value.replace(/<[^>]*>/g, "").trim()
    if (!textOnly) return
    onSubmit && onSubmit(value)
    setValue("")
    // Reset editor content
    if (editorRef.current) {
      editorRef.current.setContent("")
    }
  }

  const hasContent = value.replace(/<[^>]*>/g, "").trim().length > 0

  return (
    <div className="flex-1 relative">
      <div className="rounded-[20px] overflow-hidden border border-[#E2E2E2] dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] focus-within:border-[#750000] dark:focus-within:border-[#FF6B6B] transition-colors shadow-sm flex flex-col">
        <style>{`
          .tox-tinymce {
            border: none !important;
            border-radius: 20px !important;
            background-color: transparent !important;
          }
          .tox-edit-area {
            background-color: #F3F4F5 !important;
            border-radius: 20px 20px 0 0 !important;
          }
          .dark .tox-edit-area {
            background-color: #222222 !important;
          }
          .tox .tox-editor-header {
            border-top: 1px solid white !important; /* hide default border to blend */
            box-shadow: none !important;
            padding: 8px 48px 8px 16px !important;
            background-color: white !important;
            border-radius: 0 0 20px 20px !important;
          }
          .dark .tox .tox-editor-header {
            border-top: 1px solid #1A1A1A !important;
            background-color: #1A1A1A !important;
          }
          .tox .tox-toolbar__primary {
            display: flex !important;
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            scrollbar-width: none;
          }
          .tox .tox-toolbar__primary::-webkit-scrollbar {
            display: none;
          }
          /* Custom icons color */
          .tox .tox-tbtn svg {
            fill: #191C1D !important;
          }
          .dark .tox .tox-tbtn svg {
            fill: #E2E2E2 !important;
          }
          .dark .tox .tox-tbtn:hover {
            background-color: #2A2A2A !important;
          }
        `}</style>
        <div className="bg-[#F3F4F5] dark:bg-[#222222] w-full rounded-t-[20px]">
          <Editor
            key={`tinymce-${resolvedTheme}`}
            tinymceScriptSrc="/tinymce/tinymce.min.js"
            value={value}
            onInit={(_evt, editor) => { editorRef.current = editor }}
            onEditorChange={handleEditorChange}
            init={{
              min_height: 140,
              menubar: false,
              statusbar: false,
              plugins: ["autolink", "lists", "link", "image", "autoresize"],
              toolbar:
                "bold italic underline bullist numlist link image",
              toolbar_location: "bottom",
              placeholder: dict.inputPlaceholder || "Nhập phản hồi",
              autoresize_bottom_margin: 0,
              setup: (editor) => {
                editor.on("keydown", (e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    handleSubmit()
                  }
                })
              },
              ...getTinyMceThemeInit(isDark, {
                background: "transparent",
                fontSize: "15px",
                extraContentStyle:
                  "body { padding: 16px 20px !important; margin: 0 !important; display: block; } p { margin: 0; line-height: 1.5; } .mce-content-body[data-mce-placeholder]:not(.mce-visualblocks)::before { left: 20px !important; top: 16px !important; }",
              }),
            }}
          />
        </div>
        {/* Send Button */}
        <div className="absolute bottom-[6px] right-3 z-10">
          <button
            onClick={handleSubmit}
            disabled={!hasContent}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
              hasContent
                ? "bg-[#990011] text-white hover:bg-[#80000e] dark:bg-[#990011] dark:hover:bg-[#b30014]"
                : "bg-gray-200 text-gray-400 dark:bg-[#2A2A2A] dark:text-gray-500 cursor-not-allowed"
            }`}
          >
            <SendHorizonal size={16} className="ml-[-2px] text-current" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default CommentInput

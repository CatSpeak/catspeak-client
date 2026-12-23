import React from "react"
import { SETTINGS_CARD_CLASS } from "@/shared/constants/settingsTokens"

export const SettingsReadRow = ({ label, value, children, className = "" }) => (
  <div
    className={`grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-1 sm:gap-4 py-3 border-b border-gray-100 last:border-b-0 dark:border-[#262626] ${className}`}
  >
    <div className="text-sm font-medium text-[#475467] dark:text-neutral-400">
      {label}
    </div>
    <div className="text-sm text-[#101828] dark:text-white break-words">
      {children ?? value}
    </div>
  </div>
)

const EDIT_BUTTON_CLASS =
  "min-h-[44px] sm:min-h-[38px] rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-medium text-[#344054] hover:bg-gray-50 dark:border-[#333333] dark:bg-[#222222] dark:text-neutral-200 dark:hover:bg-[#2A2A2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 whitespace-nowrap shrink-0"

const CANCEL_BUTTON_CLASS =
  "min-h-[44px] sm:min-h-[40px] rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-medium text-[#344054] hover:bg-gray-50 dark:border-[#333333] dark:bg-[#222222] dark:text-neutral-200 dark:hover:bg-[#2A2A2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 dark:focus-visible:ring-red-400/40 disabled:cursor-not-allowed disabled:opacity-50"

const SAVE_BUTTON_CLASS =
  "min-h-[44px] sm:min-h-[40px] rounded-lg bg-[#990011] px-4 text-sm font-medium text-white hover:bg-[#7A000E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011]/30 focus-visible:ring-offset-2 dark:focus-visible:ring-red-400/40 disabled:cursor-not-allowed disabled:opacity-50"

export const SettingsSectionCard = ({
  id,
  title,
  description,
  badge,
  headerAction,
  isEditing = false,
  onEdit,
  editLabel = "Edit",
  isDirty = false,
  isSaving = false,
  onSave,
  onCancel,
  saveLabel = "Save",
  cancelLabel = "Cancel",
  saveButtonProps = {},
  showEditWhenEditing = false,
  children,
  footer,
  className = "",
}) => {
  const showEditButton = onEdit && (!isEditing || showEditWhenEditing)
  const showActionBar = isEditing && (onSave || onCancel)

  return (
    <section id={id} className={`${SETTINGS_CARD_CLASS} p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#101828] dark:text-white">
              {title}
            </h2>
            {badge}
          </div>
          {description && (
            <p className="text-sm text-[#475467] dark:text-neutral-400 mt-0.5">
              {description}
            </p>
          )}
        </div>
        {headerAction ? (
          <div className="shrink-0">{headerAction}</div>
        ) : showEditButton ? (
          <button type="button" onClick={onEdit} className={EDIT_BUTTON_CLASS}>
            {editLabel}
          </button>
        ) : null}
      </div>

      {children}

      {footer ? (
        footer
      ) : showActionBar ? (
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-gray-100 pt-4 dark:border-[#262626]">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className={CANCEL_BUTTON_CLASS}
            >
              {cancelLabel}
            </button>
          )}
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              disabled={!isDirty || isSaving}
              className={SAVE_BUTTON_CLASS}
              {...saveButtonProps}
            >
              {saveLabel}
            </button>
          )}
        </div>
      ) : null}
    </section>
  )
}

export default SettingsSectionCard

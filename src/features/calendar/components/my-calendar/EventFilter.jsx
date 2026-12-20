import React, { useState } from "react"
import { Bookmark } from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import { PillButton } from "@/shared/components/ui/buttons"
import { Checkbox } from "@/shared/components/ui/inputs"
import Dropdown from "@/shared/components/ui/Dropdown"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import {
  DEFAULT_FILTERS,
  EVENT_TYPE_KEYS,
  getEventTypeOptions,
} from "@/features/calendar/data/calendarConstants"

const WAITLISTED_KEY = EVENT_TYPE_KEYS?.WAITLISTED_EVENT || "waitlisted-event"
const SAVED_KEY = EVENT_TYPE_KEYS?.SAVED_EVENT || "saved-event"

const renderFilterSwatch = (opt) => {
  if (opt.key === WAITLISTED_KEY) {
    return (
      <span
        aria-hidden="true"
        className="w-3.5 h-3.5 rounded-sm border-[1.5px] border-dashed border-[#D97706] bg-[#FFFBEB] dark:bg-amber-950/40 shrink-0"
      />
    )
  }
  if (opt.key === SAVED_KEY) {
    return (
      <span
        aria-hidden="true"
        className="w-3.5 h-3.5 rounded-sm border-[1.5px] border-dashed border-[#2563EB] bg-[#EFF6FF] dark:bg-blue-950/40 shrink-0"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="w-3.5 h-3.5 rounded-full shrink-0"
      style={{ backgroundColor: opt.color }}
    />
  )
}

const EventFilter = ({
  open,
  onClose,
  onApply,
  activeFilters,
  classesOptions = [],
}) => {
  const { t } = useLanguage()
  const { isTeacher } = useRoleOverride()
  const eventTypeOptions = getEventTypeOptions(t, isTeacher)
  const allAllowedKeys = eventTypeOptions.map((opt) => opt.key)

  const [selected, setSelected] = useState(() => {
    if (activeFilters && Array.isArray(activeFilters.eventTypes)) {
      return {
        eventTypes: activeFilters.eventTypes,
        classIds: activeFilters.classIds || [],
      }
    }
    return {
      eventTypes: DEFAULT_FILTERS?.eventTypes || allAllowedKeys,
      classIds: [],
    }
  })

  const handleReset = () => {
    const resetValue = { eventTypes: allAllowedKeys, classIds: [] }
    setSelected(resetValue)
    onApply?.(resetValue)
  }

  const handleApply = () => {
    onApply?.(selected)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t?.calendar?.eventFilter || "Bộ lọc sự kiện"}
      bodyClassName="px-4 sm:px-6 flex-1 overflow-y-auto"
      footer={
        <div className="flex items-center gap-3 pt-2">
          <PillButton
            variant="secondary"
            onClick={handleReset}
            className="flex-1 min-h-[44px]"
          >
            {t?.calendar?.filterReset || "Đặt lại"}
          </PillButton>
          <PillButton
            variant="primary"
            onClick={handleApply}
            className="flex-1 min-h-[44px]"
          >
            {t?.calendar?.filterApply || "Áp dụng"}
          </PillButton>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t?.calendar?.eventType || "Loại lịch"}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {eventTypeOptions.map((opt) => {
              const isChecked = selected?.eventTypes?.includes(opt.key) || false
              return (
                <label
                  key={opt.key}
                  className="min-h-[44px] px-2 rounded-lg flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-200 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors"
                >
                  <Checkbox
                    checked={isChecked}
                    onChange={(e) => {
                      const prev = selected?.eventTypes || []
                      if (e.target.checked) {
                        setSelected({
                          ...selected,
                          eventTypes: prev.includes(opt.key)
                            ? prev
                            : [...prev, opt.key],
                        })
                      } else {
                        setSelected({
                          ...selected,
                          eventTypes: prev.filter((k) => k !== opt.key),
                        })
                      }
                    }}
                  />
                  {renderFilterSwatch(opt)}
                  <span className="truncate">{opt.label}</span>
                  {(opt.key === SAVED_KEY || opt.icon === "bookmark") && (
                    <Bookmark
                      className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0 fill-current"
                      aria-hidden="true"
                    />
                  )}
                </label>
              )
            })}
          </div>
        </div>

        {isTeacher && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">
              {t?.calendar?.classOrCourse || "Lớp học / Khóa học"}
            </h4>
            <Dropdown
              options={classesOptions.map((opt) => ({
                label: opt.title,
                value: opt.id,
              }))}
              value={selected.classIds}
              onChange={(val) => setSelected({ ...selected, classIds: val })}
              mode="multiple"
              enableSearch={true}
              closeOnSelect={false}
              placeholder={t?.calendar?.selectClass || "Chọn lớp học"}
              dropdownClassName="w-full"
            />
          </div>
        )}
      </div>
    </Modal>
  )
}

export default EventFilter

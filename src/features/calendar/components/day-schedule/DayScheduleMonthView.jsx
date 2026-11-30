import React, { useMemo } from "react"
import { ChevronDown, CalendarX } from "lucide-react"
import Tabs, { TabContent } from "@/shared/components/ui/navigation/Tabs"
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  formatMonthDayRowLabel,
  formatMonthScheduleHeading,
} from "../../utils/calendarLocaleFormat"

/**
 * View tổng quan tháng: hiển thị danh sách ngày có sự kiện và ngày có đăng ký.
 *
 * Props:
 *   currentDate          – dayjs object (tháng hiện tại)
 *   eventCountsByDay     – { [day]: count } – số sự kiện theo ngày
 *   registeredMonthEvents – array sự kiện đã đăng ký trong tháng
 *   registeredByDay      – { [day]: count }
 *   daysWithRegistered   – number[] – danh sách ngày có đăng ký
 *   monthTab             – "upcoming" | "registered"
 *   setMonthTab          – setter
 *   onSelectDate         – (day: number) => void
 *   isLoading            – đang tải
 *   cal                  – bản dịch
 */
const DayScheduleMonthView = ({
  currentDate,
  eventCountsByDay,
  totalUniqueEvents,
  registeredMonthEvents,
  registeredByDay,
  daysWithRegistered,
  monthTab,
  setMonthTab,
  onSelectDate,
  isLoading = false,
  isError = false,
  onRetry,
  cal = {},
}) => {
  const { language } = useLanguage()
  const eventCounts = eventCountsByDay || {}
  const daysWithEvents = Object.keys(eventCounts)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((day) => eventCounts[day] > 0)

  const totalUpcoming = totalUniqueEvents || 0

  const handleTabChange = (nextTab) => {
    setMonthTab(nextTab)
  }

  const tabs = useMemo(
    () => [
      {
        id: "upcoming",
        label: cal.upcoming || "Sắp diễn ra",
        badge:
          totalUpcoming > 0 ? (
            <span className="w-[22px] h-[22px] rounded-full text-[11px] font-bold flex items-center justify-center bg-[#F4AB1B] text-gray-950">
              {totalUpcoming}
            </span>
          ) : null,
      },
      {
        id: "registered",
        label: cal.registered || "Đã đăng ký",
        badge:
          daysWithRegistered?.length > 0 ? (
            <span className="w-[22px] h-[22px] rounded-full text-[11px] font-bold flex items-center justify-center bg-[#F4AB1B] text-gray-950">
              {registeredMonthEvents?.length || 0}
            </span>
          ) : null,
      },
    ],
    [
      cal.upcoming,
      cal.registered,
      totalUpcoming,
      daysWithRegistered,
      registeredMonthEvents,
    ],
  )

  return (
    <div className="flex flex-col h-full flex-1 bg-white dark:bg-[#1A1A1A] border border-transparent dark:border-[#3F3F3F] rounded-xl">
      {/* Title */}
      <div className="h-[56px] px-4 flex items-center">
        <h3 className="text-xl font-bold text-black dark:text-white">
          {formatMonthScheduleHeading(
            currentDate.format("M"),
            language,
            cal,
          )}
        </h3>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={tabs}
        activeTab={monthTab}
        onChange={handleTabChange}
        fullWidth={false}
        className="mb-4"
      />

      {/* Content */}
      <div className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden px-4 pb-4 space-y-3 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#990011] dark:[&::-webkit-scrollbar-thumb]:bg-red-400 [&::-webkit-scrollbar-thumb]:bg-clip-padding [&::-webkit-scrollbar-thumb]:border-2 [&::-webkit-scrollbar-thumb]:border-solid [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[6px] pr-1">
        {isError && !isLoading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center">
            <p className="text-sm text-secondary dark:text-neutral-400">
              {cal.loadEventsError || "Không thể tải sự kiện. Vui lòng thử lại."}
            </p>
            <PillButton onClick={onRetry}>
              {cal.retry || "Thử lại"}
            </PillButton>
          </div>
        ) : isLoading ? (
          <LoadingSpinner
            className="flex-1 flex flex-col items-center justify-center py-8"
            text={cal.loadingEvents || "Đang tải sự kiện..."}
          />
        ) : (
          <TabContent
            activeTab={monthTab}
            tabs={tabs}
            className="flex-1 flex flex-col space-y-3 w-full"
            containerClassName="flex-1 flex flex-col"
          >
            {monthTab === "upcoming" ? (
                daysWithEvents.length === 0 ? (
                  <EmptyState
                    variant="component"
                    icon={CalendarX}
                    title={
                      cal.noEventsMonth ||
                      cal.noEvents ||
                      "Không có sự kiện nào trong tháng này"
                    }
                    className="flex-1 my-auto"
                  />
                ) : (
                  daysWithEvents.map((day) => (
                    <div
                      key={day}
                      onClick={() => onSelectDate && onSelectDate(day)}
                      className="flex items-center justify-between px-5 py-[14px] border border-border dark:border-[#3F3F3F] dark:bg-[#202020] rounded-[16px] cursor-pointer hover:border-[#990011] dark:hover:border-red-400 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[15px] font-medium text-black dark:text-white">
                          {formatMonthDayRowLabel(day, language, cal)}
                        </span>
                        <span className="w-[22px] h-[22px] rounded-full text-[11px] font-bold flex items-center justify-center bg-[#F4AB1B] text-gray-950">
                          {eventCounts[day] < 10
                            ? `0${eventCounts[day]}`
                            : eventCounts[day]}
                        </span>
                      </div>
                      <ChevronDown size={20} className="text-black dark:text-white" />
                    </div>
                  ))
                )
              ) : // Registered tab
              daysWithRegistered.length === 0 ? (
                <EmptyState
                  variant="component"
                  icon={CalendarX}
                  title={
                    cal.noRegisteredEventsMonth ||
                    cal.noRegisteredEvents ||
                    "Bạn chưa đăng ký sự kiện nào trong tháng này"
                  }
                  className="flex-1 my-auto"
                />
              ) : (
                daysWithRegistered.map((day) => (
                  <div
                    key={day}
                    onClick={() => onSelectDate && onSelectDate(day)}
                    className="flex items-center justify-between px-5 py-[14px] border border-[#990011]/30 dark:border-red-500/40 dark:bg-[#202020] rounded-[16px] cursor-pointer hover:border-[#990011] dark:hover:border-red-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[15px] font-medium text-black dark:text-white">
                        {formatMonthDayRowLabel(day, language, cal)}
                      </span>
                      <span className="w-[22px] h-[22px] rounded-full text-[11px] font-bold flex items-center justify-center bg-[#990011] text-white">
                        {registeredByDay[day] < 10
                          ? `0${registeredByDay[day]}`
                          : registeredByDay[day]}
                      </span>
                    </div>
                    <ChevronDown size={20} className="text-black dark:text-white" />
                  </div>
                ))
              )}
          </TabContent>
        )}
      </div>
    </div>
  )
}

export default DayScheduleMonthView

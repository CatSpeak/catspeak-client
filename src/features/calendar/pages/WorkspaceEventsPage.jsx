import React from "react"
import { Link } from "react-router-dom"
import { Calendar, List, Plus } from "lucide-react"

import { useAuth } from "@/features/auth"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useLanguage } from "@/shared/context/LanguageContext"

import useEventsHubUrlState from "../hooks/useEventsHubUrlState"
import MyCalendarView from "../components/my-calendar/MyCalendarView"
import UnifiedEventsManager from "../components/workspace-events/UnifiedEventsManager"

const ACTIVE_PILL_CLASS =
  "rounded-full min-h-[44px] px-5 py-2.5 inline-flex items-center gap-2 font-medium bg-[var(--cath-primary)] text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] focus-visible:ring-offset-2"

const INACTIVE_PILL_CLASS =
  "rounded-full min-h-[44px] px-5 py-2.5 inline-flex items-center gap-2 font-medium bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:border-[var(--cath-red-accessible)] hover:text-[var(--cath-red-accessible)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] focus-visible:ring-offset-2"

const CREATE_CTA_CLASS =
  "rounded-full min-h-[44px] px-5 py-2.5 inline-flex items-center gap-2 font-medium bg-[var(--cath-primary)] text-white shadow-sm hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] focus-visible:ring-offset-2"

/**
 * Dedicated /workspace/events hub. The guest gate and role resolution happen in
 * the route/layout layer; this page owns the hub shell and delegates list and
 * calendar rendering to the shared manager / calendar body.
 */
const WorkspaceEventsPage = () => {
  const { user } = useAuth()
  const { isTeacher } = useRoleOverride()
  const { t } = useLanguage()
  const userId = user?.accountId
  const { view, calMode, date, filter, q, setView, setCalMode, setDate, setFilter, setQuery, updateParams } =
    useEventsHubUrlState({ isTeacher })

  const cal = t?.calendar || {}
  const nav = t?.nav || {}
  const breadcrumbHome = cal.hubBreadcrumbHome || "Nhà của bạn"
  const breadcrumbCurrent =
    nav.myEvents || cal.myEvents || "Sự kiện của tôi"
  const viewListLabel = cal.hubViewList || "Danh sách sự kiện"
  const viewCalendarLabel = cal.hubViewCalendar || "Lịch"
  const createEventLabel = cal.hubCreateEvent || "Tạo sự kiện"
  const switchViewAria =
    cal.hubSwitchViewAria || "Chuyển chế độ xem sự kiện"
  const breadcrumbAria = cal.hubBreadcrumbAria || "Breadcrumb"
  const scopeCopy =
    view === "calendar"
      ? cal.hubScopeCalendar || "Hiển thị cả sự kiện và buổi học của bạn"
      : cal.hubScopeList ||
        "Hiển thị các sự kiện bạn tạo, đã đăng ký hoặc đã lưu"

  return (
    <div className="min-h-full w-full min-w-0 overflow-x-hidden bg-[#F6F6F6] p-4 dark:bg-zinc-950 sm:p-6">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4">
        <nav
          aria-label={breadcrumbAria}
          className="flex flex-wrap items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300"
        >
          <span>{breadcrumbHome}</span>
          <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-500">
            &gt;
          </span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-50">
            {breadcrumbCurrent}
          </span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
          <div className="flex flex-col gap-1.5">
            <div
              role="tablist"
              aria-label={switchViewAria}
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "list"}
                onClick={() => setView("list")}
                className={
                  view === "list" ? ACTIVE_PILL_CLASS : INACTIVE_PILL_CLASS
                }
              >
                <List className="w-4 h-4" aria-hidden="true" />
                <span>{viewListLabel}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "calendar"}
                onClick={() => setView("calendar")}
                className={
                  view === "calendar" ? ACTIVE_PILL_CLASS : INACTIVE_PILL_CLASS
                }
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>{viewCalendarLabel}</span>
              </button>
            </div>
            <p
              data-testid="hub-scope-subtitle"
              className="text-sm text-zinc-600 dark:text-zinc-300"
            >
              {scopeCopy}
            </p>
          </div>

          {isTeacher === true && (
            <Link
              to="/workspace/events/create"
              data-testid="hub-create-event-cta"
              className={CREATE_CTA_CLASS}
            >
              <span>{createEventLabel}</span>
              <Plus className="w-4 h-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        {view === "list" ? (
          <UnifiedEventsManager
            key={userId || "anonymous"}
            userId={userId}
            isTeacher={isTeacher}
            filterRaw={filter}
            queryRaw={q}
            onFilterChange={setFilter}
            onQueryChange={setQuery}
            onClearFilters={() => updateParams({ filter: "", q: "" })}
          />
        ) : (
          <MyCalendarView
            viewType={calMode}
            date={date}
            filterRaw={filter}
            onChangeView={setCalMode}
            onChangeDate={setDate}
            onChangeFilter={setFilter}
          />
        )}
      </div>
    </div>
  )
}

export default WorkspaceEventsPage

import React from "react"
import { Clock } from "lucide-react"

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"

const STATUS_STYLE = {
  draft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  cancelled: "bg-red-50 text-[var(--cath-red-accessible)] dark:bg-red-950/40",
  waitlisted: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  live: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  past: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  saved: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  upcoming: "bg-red-50 text-[var(--cath-red-accessible)] dark:bg-red-950/30",
}

const STATUS_LABEL_KEYS = {
  draft: ["workspaceStatusDraft", "Nháp"],
  cancelled: ["workspaceStatusCancelled", "Đã hủy"],
  live: ["workspaceLive", "Đang diễn ra"],
  past: ["workspaceStatusPast", "Sự kiện đã qua"],
  saved: ["workspaceStatusSavedUnregistered", "Đã lưu (chưa đăng ký)"],
}

const getStatusLabel = (statusKey, waitlistPosition, cal) => {
  if (statusKey === "waitlisted") {
    return waitlistPosition != null
      ? (cal.workspaceWaitlistedBadge || "Danh sách chờ #{{position}}").replace("{{position}}", String(waitlistPosition))
      : cal.workspaceStatWaitlisted || "Danh sách chờ"
  }
  const entry = STATUS_LABEL_KEYS[statusKey]
  return entry ? cal[entry[0]] || entry[1] : cal.workspaceStatusUpcoming || "Sự kiện sắp tới"
}

export const StatusBadge = ({ status, item, cal }) => {
  const statusKey = typeof status === "object" ? status?.key : status
  const waitlistPosition = (typeof status === "object" ? status?.waitlistPosition : null) ?? item?.waitlistPosition
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[statusKey] || STATUS_STYLE.upcoming}`}
    >
      {statusKey === "live" && (
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
      )}
      {getStatusLabel(statusKey, waitlistPosition, cal)}
    </span>
  )
}

export const RegistrationsCell = ({ item, cal }) => {
  const registered = item?.registeredCount ?? item?.currentParticipants ?? 0
  const max = item?.maxParticipants
  if (max != null && max > 0) {
    const pct = Math.min(100, Math.max(0, Math.round((registered / max) * 100)))
    return (
      <div className="min-w-[120px] flex-1 max-w-[180px] lg:min-w-[96px] lg:flex-none lg:max-w-none">
        <div className="text-sm font-medium text-zinc-800 dark:text-zinc-100 mb-1">{registered}/{max}</div>
        <div
          className="h-1.5 w-full lg:w-24 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden"
          role="progressbar"
          aria-valuenow={registered}
          aria-valuemin={0}
          aria-valuemax={max}
        >
          <div className="h-full rounded-full bg-[var(--cath-primary)]" style={{ width: `${pct}%` }} />
        </div>
      </div>
    )
  }
  return (
    <span className="text-xs xl:text-sm text-zinc-600 dark:text-zinc-300">
      {registered} · {cal.workspaceUnlimited || "Không giới hạn"}
    </span>
  )
}

export const OccurrenceActions = ({
  occ,
  parentItem,
  cal,
  onViewRegistrations,
  onCancelOccurrence,
  onOpenDetail,
}) => {
  const occId = occ?.id ?? occ?.occurrenceId
  const occItem = { ...parentItem, ...occ, occurrenceId: occId, isRecurringGroup: false }

  if (parentItem?.source === "owned") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {occId != null && (
          <button
            type="button"
            onClick={() => onViewRegistrations?.(occId, parentItem.title || "")}
            className={`min-h-[44px] lg:min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
          >
            {cal.workspaceViewRegistrations || "Xem danh sách đăng ký"}
          </button>
        )}
        {occId != null && !occ?.isCancelled && (
          <button
            type="button"
            onClick={() => onCancelOccurrence?.(occItem)}
            className={`min-h-[44px] lg:min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap text-[var(--cath-red-accessible)] hover:bg-red-50 dark:hover:bg-red-950/30 ${FOCUS_RING}`}
          >
            {cal.workspaceCancelOccurrence || "Hủy buổi"}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onOpenDetail?.(occItem)}
        className={`min-h-[44px] lg:min-h-[32px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap text-[var(--cath-red-accessible)] hover:bg-red-50 dark:hover:bg-red-950/30 ${FOCUS_RING}`}
      >
        {cal.workspaceViewFull || "Xem đầy đủ"}
      </button>
    </div>
  )
}

export const DesktopSubRow = ({
  occ,
  parentItem,
  occStatus,
  cal,
  formattedDateTime,
  onViewRegistrations,
  onCancelOccurrence,
  onOpenDetail,
}) => (
  <tr className="bg-zinc-50/80 dark:bg-zinc-900/50 text-xs">
    <td colSpan={5} className="px-4 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3 pl-6">
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <div className="flex items-center gap-2 min-w-[180px] text-zinc-700 dark:text-zinc-200">
            <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">{formattedDateTime}</span>
          </div>
          <StatusBadge status={occStatus} item={occ} cal={cal} />
          <div className="min-w-[100px]">
            <RegistrationsCell item={occ} cal={cal} />
          </div>
        </div>
        <OccurrenceActions
          occ={occ}
          parentItem={parentItem}
          cal={cal}
          onViewRegistrations={onViewRegistrations}
          onCancelOccurrence={onCancelOccurrence}
          onOpenDetail={onOpenDetail}
        />
      </div>
    </td>
  </tr>
)

export const MobileSubRow = ({
  occ,
  parentItem,
  occStatus,
  cal,
  formattedDateTime,
  onViewRegistrations,
  onCancelOccurrence,
  onOpenDetail,
}) => (
  <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/60 p-3 space-y-2">
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">{formattedDateTime}</span>
      <StatusBadge status={occStatus} item={occ} cal={cal} />
    </div>
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <RegistrationsCell item={occ} cal={cal} />
      <OccurrenceActions
        occ={occ}
        parentItem={parentItem}
        cal={cal}
        onViewRegistrations={onViewRegistrations}
        onCancelOccurrence={onCancelOccurrence}
        onOpenDetail={onOpenDetail}
      />
    </div>
  </div>
)

import { Bookmark, Check, ChevronLeft, ChevronRight } from "lucide-react";

import { translateKey } from "../utils/discoveryUtils";
import {
  buildMonthGridCells,
  formatMonthYearLabel,
  formatShortDateLabel,
  getWeekdayShortLabels,
  isIsoDateKey,
} from "../utils/discoveryDateUtils";

const SHOW_OPTIONS = [
  { value: "all", labelKey: "calendar.discovery.show.all" },
  { value: "registered", labelKey: "calendar.discovery.show.registered" },
  { value: "saved", labelKey: "calendar.discovery.show.saved" },
];

const FALLBACK_LABELS = {
  "calendar.discovery.dayEventCountOne": "{{count}} event",
  "calendar.discovery.dayEventCountOther": "{{count}} events",
  "calendar.discovery.browseByDate": "Browse by date",
  "calendar.discovery.prevMonth": "Previous month",
  "calendar.discovery.nextMonth": "Next month",
  "calendar.discovery.showHeading": "Show",
  "calendar.discovery.show.all": "All",
  "calendar.discovery.show.registered": "Registered",
  "calendar.discovery.show.saved": "Saved",
  "calendar.discovery.legend.hasEvents": "Has events",
  "calendar.discovery.legend.registered": "Registered",
  "calendar.discovery.legend.waitlisted": "Waitlisted",
  "calendar.discovery.legend.saved": "Saved",
  "calendar.discovery.legend.today": "Today",
  "calendar.discovery.showingDateInResults": "Showing {{date}} in the results",
  "calendar.discovery.clearDate": "Clear date",
  "calendar.discovery.pickDayHint": "Pick a day to filter the results by date.",
};

const interpolateFallback = (template, options) => {
  if (typeof template !== "string") return "";
  if (!options || typeof options !== "object") return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) =>
    options[name] !== undefined && options[name] !== null
      ? String(options[name])
      : "",
  );
};

const translateWithFallback = (t, key, options) => {
  const fallback = interpolateFallback(FALLBACK_LABELS[key] ?? key, options);
  const translated = translateKey(t, key, options, fallback);
  return typeof translated === "string" && translated.trim()
    ? translated
    : fallback;
};

const NAV_BUTTON_CLASS =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white";

const normalizeMonthYear = (monthYear) => {
  if (Array.isArray(monthYear)) {
    return { year: Number(monthYear[0]), monthIndex: Number(monthYear[1]) };
  }
  if (monthYear && typeof monthYear === "object") {
    const rawMonth = monthYear.monthIndex ?? monthYear.month ?? monthYear.m ?? 0;
    return { year: Number(monthYear.year ?? monthYear.y), monthIndex: Number(rawMonth) };
  }
  return { year: NaN, monthIndex: NaN };
};

const DiscoveryMiniCalendar = ({
  monthYear,
  onPrevMonth,
  onNextMonth,
  show = "all",
  onShowChange,
  selectedDateKey = "",
  todayKey,
  dailyCountsMap = {},
  onSelectDate,
  onClearDate,
  isAuthenticated = false,
  lang = "en",
  t,
  className = "",
}) => {
  const tr = (key, options) => translateWithFallback(t, key, options);
  const activeShow = show === "registered" || show === "saved" ? show : "all";
  const { year, monthIndex } = normalizeMonthYear(monthYear);
  const monthLabel = formatMonthYearLabel(year, monthIndex, lang);
  const weekdayLabels = getWeekdayShortLabels(lang);
  const cells = buildMonthGridCells(year, monthIndex, todayKey, selectedDateKey, dailyCountsMap);
  const hasSelectedDate = isIsoDateKey(selectedDateKey);
  const selectedLabel = hasSelectedDate ? formatShortDateLabel(selectedDateKey, lang) : "";
  const countLabel = (count) =>
    tr(
      count === 1 ? "calendar.discovery.dayEventCountOne" : "calendar.discovery.dayEventCountOther",
      { count },
    );

  const buildCellAriaLabel = (cell) => {
    const parts = [formatShortDateLabel(cell.dateKey, lang)];
    if (cell.isToday) parts.push(tr("calendar.discovery.legend.today"));
    if (activeShow === "all") {
      if (cell.totalEvents > 0) parts.push(countLabel(cell.totalEvents));
      if (isAuthenticated && cell.registeredEvents > 0) {
        parts.push(`${tr("calendar.discovery.legend.registered")} (${cell.registeredEvents})`);
      }
      if (isAuthenticated && cell.waitlistedEvents > 0) {
        parts.push(`${tr("calendar.discovery.legend.waitlisted")} (${cell.waitlistedEvents})`);
      }
      if (isAuthenticated && cell.savedEvents > 0) {
        parts.push(`${tr("calendar.discovery.legend.saved")} (${cell.savedEvents})`);
      }
    } else if (activeShow === "registered") {
      if (cell.registeredEvents > 0) {
        parts.push(`${tr("calendar.discovery.legend.registered")} (${cell.registeredEvents})`);
      }
      if (cell.waitlistedEvents > 0) {
        parts.push(`${tr("calendar.discovery.legend.waitlisted")} (${cell.waitlistedEvents})`);
      }
    } else if (activeShow === "saved" && (cell.savedEvents > 0 || cell.totalEvents > 0)) {
      parts.push(tr("calendar.discovery.legend.saved"));
    }
    return parts.filter(Boolean).join(", ");
  };

  const renderIndicators = (cell, isSelected) => {
    const items = [];
    const checkClass = `w-2.5 h-2.5 ${isSelected ? "text-white" : "text-emerald-600 dark:text-emerald-400"}`;
    const amberClass = `w-1.5 h-1.5 rounded-full ${isSelected ? "bg-white" : "bg-amber-500"}`;
    const bookmarkClass = `w-2 h-2 ${isSelected ? "text-white" : "text-amber-600"} fill-current`;
    const addCheck = () =>
      items.push(<Check key="registered" data-marker="registered" aria-hidden="true" strokeWidth={3} className={checkClass} />);
    const addWaitlist = () =>
      items.push(<span key="waitlisted" data-marker="waitlisted" aria-hidden="true" className={amberClass} />);
    const addBookmark = () =>
      items.push(<Bookmark key="saved" data-marker="saved" aria-hidden="true" className={bookmarkClass} />);

    if (activeShow === "all") {
      if (cell.totalEvents > 0) {
        items.push(
          <span
            key="events"
            data-marker="events"
            aria-hidden="true"
            className={`w-1 h-1 rounded-full ${isSelected ? "bg-white" : "bg-[var(--cath-primary)]"}`}
          />,
        );
      }
      if (isAuthenticated && cell.registeredEvents > 0) addCheck();
      if (isAuthenticated && cell.waitlistedEvents > 0) addWaitlist();
      if (isAuthenticated && cell.savedEvents > 0) addBookmark();
    } else if (activeShow === "registered") {
      if (cell.registeredEvents > 0) addCheck();
      if (cell.waitlistedEvents > 0) addWaitlist();
    } else if (activeShow === "saved" && (cell.savedEvents > 0 || cell.totalEvents > 0)) {
      addBookmark();
    }
    return items;
  };

  const getCellToneClass = (cell) => {
    if (cell.isSelected) {
      return "bg-[var(--cath-primary)] text-white font-extrabold rounded-lg shadow-sm";
    }
    if (cell.isToday) {
      return "border-2 border-[var(--cath-primary)] rounded-lg font-extrabold text-neutral-950 dark:border-rose-500 dark:text-white";
    }
    if (!cell.isCurrentMonth) return "font-semibold text-neutral-400 dark:text-neutral-500";
    return "font-bold text-neutral-950 dark:text-neutral-50 hover:bg-neutral-100 dark:hover:bg-neutral-800";
  };

  return (
    <section
      aria-label={tr("calendar.discovery.browseByDate")}
      className={`rounded-2xl bg-white dark:bg-neutral-900 p-4 shadow-sm transition-colors ${
        hasSelectedDate
          ? "border-2 border-[var(--cath-primary)] dark:border-rose-500"
          : "border-[1.5px] border-neutral-200 dark:border-neutral-700"
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-extrabold leading-tight text-neutral-950 dark:text-white">
          {tr("calendar.discovery.browseByDate")}
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={tr("calendar.discovery.prevMonth")}
            onClick={() => onPrevMonth?.()}
            className={NAV_BUTTON_CLASS}
          >
            <ChevronLeft size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
          <span className="min-w-[84px] text-center text-xs font-bold text-neutral-900 dark:text-neutral-100">
            {monthLabel}
          </span>
          <button
            type="button"
            aria-label={tr("calendar.discovery.nextMonth")}
            onClick={() => onNextMonth?.()}
            className={NAV_BUTTON_CLASS}
          >
            <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-3">
        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {tr("calendar.discovery.showHeading")}
        </span>
        <div
          role="group"
          aria-label={tr("calendar.discovery.showHeading")}
          className="grid grid-cols-3 gap-0.5 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800"
        >
          {SHOW_OPTIONS.map((option) => {
            const isActive = activeShow === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onShowChange?.(option.value)}
                className={`inline-flex min-h-[32px] items-center justify-center whitespace-nowrap rounded-lg px-1.5 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] ${
                  isActive
                    ? "bg-white text-neutral-950 shadow-sm dark:bg-neutral-950 dark:text-white"
                    : "bg-transparent text-neutral-600 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white"
                }`}
              >
                {tr(option.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-0.5">
        {weekdayLabels.map((label, index) => (
          <span
            key={`${label}-${index}`}
            className="py-1 text-center text-[10px] font-extrabold uppercase tracking-wide text-neutral-600 dark:text-neutral-300"
          >
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell) => (
          <button
            key={cell.dateKey}
            type="button"
            data-date={cell.dateKey}
            disabled={cell.isPast}
            aria-current={cell.isToday ? "date" : undefined}
            aria-pressed={cell.isSelected}
            aria-label={buildCellAriaLabel(cell)}
            onClick={() => {
              if (!cell.isPast) onSelectDate?.(cell.dateKey);
            }}
            className={`flex h-9 flex-col items-center justify-center rounded-lg text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] ${
              cell.isPast ? "opacity-45 cursor-not-allowed" : ""
            } ${getCellToneClass(cell)}`}
          >
            <span>{cell.dayNumber}</span>
            <span className="h-2.5 flex items-center justify-center gap-0.5">
              {renderIndicators(cell, cell.isSelected)}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-neutral-200/80 pt-2 text-[10px] font-medium text-neutral-600 dark:border-neutral-800 dark:text-neutral-300">
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[var(--cath-primary)]" />
          {tr("calendar.discovery.legend.hasEvents")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="text-emerald-600 dark:text-emerald-400">✓</span>
          {tr("calendar.discovery.legend.registered")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          {tr("calendar.discovery.legend.waitlisted")}
        </span>
        <span className="inline-flex items-center gap-1">
          <Bookmark size={10} aria-hidden="true" className="fill-current text-amber-600" />
          {tr("calendar.discovery.legend.saved")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm border-[1.5px] border-[var(--cath-primary)] dark:border-rose-500" />
          {tr("calendar.discovery.legend.today")}
        </span>
      </div>

      {hasSelectedDate ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/80 pt-2 dark:border-neutral-800">
          <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
            {tr("calendar.discovery.showingDateInResults", { date: selectedLabel })}{" "}
            <span aria-hidden="true">→</span>
          </p>
          <button
            type="button"
            onClick={() => onClearDate?.()}
            className="inline-flex min-h-[32px] items-center rounded-lg px-2 text-xs font-bold text-[var(--cath-primary)] transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] dark:text-rose-400 dark:hover:bg-neutral-800"
          >
            {tr("calendar.discovery.clearDate")}
          </button>
        </div>
      ) : (
        <p className="mt-2 border-t border-neutral-200/80 pt-2 text-xs font-medium text-neutral-600 dark:border-neutral-800 dark:text-neutral-300">
          {tr("calendar.discovery.pickDayHint")}
        </p>
      )}
    </section>
  );
};

export default DiscoveryMiniCalendar;

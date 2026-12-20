import { ChevronLeft, ChevronRight } from "lucide-react";

import { translateKey } from "../utils/discoveryUtils";
import {
  buildWeekStripCells,
  formatShortDateLabel,
  getWeekdayShortLabels,
} from "../utils/discoveryDateUtils";

const FALLBACK_LABELS = {
  "calendar.discovery.prevWeek": "Previous week",
  "calendar.discovery.nextWeek": "Next week",
  "calendar.discovery.allDates": "All dates",
  "calendar.discovery.noneShort": "none",
  "calendar.discovery.dayEventCountOne": "{{count}} event",
  "calendar.discovery.dayEventCountOther": "{{count}} events",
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

const DiscoveryDayStrip = ({
  anchorDateKey,
  selectedDateKey,
  todayKey,
  dailyCountsMap = {},
  onSelectDate,
  onPrevWeek,
  onNextWeek,
  onAllDates,
  lang = "en",
  t,
}) => {
  const tr = (key, options) => translateWithFallback(t, key, options);

  const cells = buildWeekStripCells(
    anchorDateKey,
    todayKey,
    selectedDateKey,
    dailyCountsMap,
  );
  const weekdayLabels = getWeekdayShortLabels(lang);

  const getCountLabel = (count) => {
    if (count <= 0) return tr("calendar.discovery.noneShort");
    return tr(
      count === 1
        ? "calendar.discovery.dayEventCountOne"
        : "calendar.discovery.dayEventCountOther",
      { count },
    );
  };

  return (
    <div className="flex items-center gap-1 overflow-x-auto rounded-xl border-[1.5px] border-neutral-200 bg-white p-1.5 dark:border-neutral-700 dark:bg-neutral-900">
      <button
        type="button"
        aria-label={tr("calendar.discovery.prevWeek")}
        onClick={() => onPrevWeek?.()}
        className="inline-flex h-8 w-8 md:h-8 md:w-7 shrink-0 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] dark:text-neutral-200 dark:hover:bg-neutral-800 dark:hover:text-white"
      >
        <ChevronLeft size={16} strokeWidth={2.5} aria-hidden="true" />
      </button>

      <div className="flex min-w-0 flex-1 items-center gap-0.5 sm:gap-1">
        {cells.map((cell) => {
          const isDisabled = cell.isPast;
          const weekdayLabel =
            weekdayLabels[cell.weekdayIndex] !== undefined
              ? String(weekdayLabels[cell.weekdayIndex]).toUpperCase()
              : "";
          const countLabel = getCountLabel(cell.totalEvents);
          const hasEvents = cell.totalEvents > 0;
          const shortDate = formatShortDateLabel(cell.dateKey, lang);

          return (
            <button
              key={cell.dateKey}
              type="button"
              data-date={cell.dateKey}
              disabled={isDisabled}
              aria-current={cell.isToday ? "date" : undefined}
              aria-pressed={cell.isSelected}
              aria-label={`${shortDate}, ${countLabel}`}
              onClick={() => {
                if (!isDisabled) onSelectDate?.(cell.dateKey);
              }}
              className={`flex min-h-[54px] min-w-[44px] flex-1 flex-col items-center justify-center rounded-lg px-0.5 py-1 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] ${
                isDisabled ? "opacity-40 cursor-not-allowed" : ""
              } ${
                cell.isSelected
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "text-neutral-900 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-800"
              }`}
            >
              <span
                className={`whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wide ${
                  cell.isSelected
                    ? "text-white dark:text-neutral-900"
                    : "text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {weekdayLabel}
              </span>
              <span className="text-[15px] font-extrabold leading-tight">
                {cell.dayNumber}
              </span>
              <span
                className={`whitespace-nowrap text-[10px] leading-tight ${
                  cell.isSelected
                    ? "font-bold text-white dark:text-neutral-900"
                    : hasEvents
                      ? "font-bold text-[var(--cath-primary)]"
                      : "font-medium text-neutral-500 dark:text-neutral-400"
                }`}
              >
                {countLabel}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-label={tr("calendar.discovery.nextWeek")}
        onClick={() => onNextWeek?.()}
        className="inline-flex h-8 w-8 md:h-8 md:w-7 shrink-0 items-center justify-center rounded-lg text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] dark:text-neutral-200 dark:hover:bg-neutral-800 dark:hover:text-white"
      >
        <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
      </button>

      <span
        aria-hidden="true"
        className="mx-0.5 h-6 w-px shrink-0 bg-neutral-200 dark:bg-neutral-700"
      />

      <button
        type="button"
        aria-pressed={!selectedDateKey}
        onClick={() => onAllDates?.()}
        className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] ${
          !selectedDateKey
            ? "bg-[var(--cath-primary)] text-white"
            : "border border-neutral-200 text-neutral-800 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-100 dark:hover:bg-neutral-800"
        }`}
      >
        {tr("calendar.discovery.allDates")}
      </button>
    </div>
  );
};

export default DiscoveryDayStrip;

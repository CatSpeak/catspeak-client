import { CalendarX2 } from "lucide-react";

import { translateKey } from "../utils/discoveryUtils";
import {
  formatFullDateHeading,
  formatShortDateLabel,
} from "../utils/discoveryDateUtils";

const DiscoveryEmptyDay = ({
  selectedDateKey,
  closestDates = { prev: null, next: null },
  onSelectDate,
  onSeeAllDates,
  lang = "en",
  t,
}) => {
  const tr = (key, options) => translateKey(t, key, options);

  const prev = closestDates?.prev || null;
  const next = closestDates?.next || null;
  const dateHeading = formatFullDateHeading(selectedDateKey, lang);

  return (
    <section className="rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center dark:border-neutral-700 dark:bg-neutral-900">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-[var(--cath-primary)] dark:bg-red-950/40 dark:text-rose-400">
        <CalendarX2 size={22} aria-hidden="true" />
      </div>

      <h3 className="mt-4 text-base font-bold text-neutral-900 dark:text-neutral-100">
        {tr("calendar.discovery.emptyDayTitle", { date: dateHeading })}
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-neutral-500 dark:text-neutral-400">
        {tr("calendar.discovery.emptyDaySubtitle")}
      </p>

      {(prev || next) && (
        <div className="mt-5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            {tr("calendar.discovery.closestDatesHeading")}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {prev && (
              <button
                type="button"
                data-date={prev.dateKey}
                onClick={() => onSelectDate?.(prev.dateKey)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-[var(--cath-primary)] hover:text-[var(--cath-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:border-rose-400 dark:hover:text-rose-300"
              >
                <span aria-hidden="true">←</span>
                <span>{formatShortDateLabel(prev.dateKey, lang)}</span>
                <span className="tabular-nums text-neutral-500 dark:text-neutral-400">
                  [{prev.count}]
                </span>
              </button>
            )}
            {next && (
              <button
                type="button"
                data-date={next.dateKey}
                onClick={() => onSelectDate?.(next.dateKey)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-[var(--cath-primary)] hover:text-[var(--cath-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:border-rose-400 dark:hover:text-rose-300"
              >
                <span aria-hidden="true">→</span>
                <span>{formatShortDateLabel(next.dateKey, lang)}</span>
                <span className="tabular-nums text-neutral-500 dark:text-neutral-400">
                  [{next.count}]
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-6">
        <button
          type="button"
          onClick={() => onSeeAllDates?.()}
          className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary)] focus-visible:ring-offset-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:ring-offset-neutral-900"
        >
          {tr("calendar.discovery.seeAllDates")}
        </button>
      </div>
    </section>
  );
};

export default DiscoveryEmptyDay;

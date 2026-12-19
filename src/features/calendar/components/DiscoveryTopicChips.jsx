import { Search, SlidersHorizontal } from "lucide-react";

import { getTopicLabel, getTopicSubtitle } from "../utils/discoveryUtils";
import {
  getAllTopicsFacetCount,
  getTopicFacetCount,
  normalizeSelectedSlugs,
  normalizeTopics,
  TOPIC_DOT_CLASSES,
} from "../utils/discoveryTopicFacets";

const CONTROL_CLASSES =
  "h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 outline-none disabled:cursor-not-allowed disabled:opacity-70 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100";

const CHIP_SELECTED =
  "border-[var(--cath-primary,#990011)] bg-[var(--cath-primary,#990011)] text-white hover:brightness-110 dark:border-red-400 dark:bg-[#990011] dark:hover:brightness-110";
const CHIP_UNSELECTED =
  "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:border-neutral-600 dark:hover:bg-neutral-800";

const DiscoveryTopicChips = ({
  topics,
  topicFacets,
  selectedSlugs = [],
  onToggleSlug,
  onClearTopics,
  onOpenMobileFilters,
  activeFilterCount = 0,
  lang,
  t,
}) => {
  const discovery = t?.calendar?.discovery || {};
  const topicsHeadingLabel = discovery.topicsHeading || "Topics";
  const allTopicsLabel = discovery.allTopics || "All topics";
  const searchPlaceholderLabel =
    discovery.searchPlaceholder || "Search events...";
  const locationLabel = discovery.locationPlaceholder || "Location";
  const dateLabel = discovery.datePlaceholder || "Date";
  const formatLabel = discovery.formatPlaceholder || "Format";
  const formatAll = discovery.format?.all || "All formats";
  const formatOnline = discovery.format?.online || "Online";
  const formatInPerson = discovery.format?.inPerson || "In person";
  const comingSoonLabel =
    discovery.searchComingSoon || "Search and advanced filters are coming soon.";
  const filtersLabel = discovery.filtersButton || "Filters";

  const normalizedTopics = normalizeTopics(topics);
  const selectedSet = normalizeSelectedSlugs(selectedSlugs);
  const isAllSelected = selectedSet.size === 0;
  const allCount = getAllTopicsFacetCount(topicFacets, normalizedTopics);
  const activeCount =
    Number(activeFilterCount) > 0 ? Number(activeFilterCount) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-neutral-800 dark:bg-[#1a1a1a] sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400"
          />
          <input
            type="search"
            disabled
            placeholder={searchPlaceholderLabel}
            aria-label={searchPlaceholderLabel}
            title={comingSoonLabel}
            className={`${CONTROL_CLASSES} pl-9`}
          />
        </div>

        <select
          disabled
          aria-label={locationLabel}
          title={comingSoonLabel}
          defaultValue=""
          className={CONTROL_CLASSES}
        >
          <option value="">{locationLabel}</option>
        </select>

        <select
          disabled
          aria-label={dateLabel}
          title={comingSoonLabel}
          defaultValue=""
          className={CONTROL_CLASSES}
        >
          <option value="">{dateLabel}</option>
        </select>

        <select
          disabled
          aria-label={formatLabel}
          title={comingSoonLabel}
          defaultValue="all"
          className={CONTROL_CLASSES}
        >
          <option value="all">{formatAll}</option>
          <option value="online">{formatOnline}</option>
          <option value="inPerson">{formatInPerson}</option>
        </select>

        <button
          type="button"
          onClick={() => onOpenMobileFilters?.()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] lg:hidden"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>{filtersLabel}</span>
          {activeCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--cath-primary,#990011)] px-1.5 text-xs font-bold tabular-nums text-white dark:bg-[#990011]">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div
        role="group"
        aria-label={topicsHeadingLabel}
        className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-wrap lg:overflow-x-visible"
      >
        <button
          type="button"
          aria-pressed={isAllSelected}
          onClick={() => onClearTopics?.()}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
            isAllSelected ? CHIP_SELECTED : CHIP_UNSELECTED
          }`}
        >
          <span>{allTopicsLabel}</span>
          {allCount !== null && (
            <span
              className={`tabular-nums text-xs font-bold ${
                isAllSelected
                  ? "text-white"
                  : "text-neutral-600 dark:text-neutral-300"
              }`}
            >
              {allCount}
            </span>
          )}
        </button>

        {normalizedTopics.map((topic) => {
          const isSelected = selectedSet.has(topic.slug);
          const label = getTopicLabel(topic.slug, t);
          const subtitle = getTopicSubtitle(topic.slug, lang, t);
          const count = getTopicFacetCount(topicFacets, topic.slug);
          const dotClass =
            TOPIC_DOT_CLASSES[topic.colorToken] || TOPIC_DOT_CLASSES.neutral;

          return (
            <button
              key={topic.slug}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onToggleSlug?.(topic.slug)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
                isSelected ? CHIP_SELECTED : CHIP_UNSELECTED
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${dotClass} ${
                  isSelected ? "ring-2 ring-white/80" : ""
                }`}
              />
              <span>{label}</span>
              {subtitle && (
                <span
                  className={`text-xs font-medium ${
                    isSelected
                      ? "text-white/90"
                      : "text-neutral-600 dark:text-neutral-300"
                  }`}
                >
                  · {subtitle}
                </span>
              )}
              <span
                className={`tabular-nums text-xs font-bold ${
                  isSelected
                    ? "text-white"
                    : "text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default DiscoveryTopicChips;

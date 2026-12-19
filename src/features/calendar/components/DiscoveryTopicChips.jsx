import { useEffect, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";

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

const FORMAT_PILL_ACTIVE =
  "border-[#990011] bg-[#990011] text-white shadow-sm dark:border-red-400 dark:bg-[#990011] dark:text-white";
const FORMAT_PILL_INACTIVE =
  "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-200 dark:hover:border-neutral-600 dark:hover:bg-neutral-800";

const normalizeCities = (cities) => {
  const result = [];
  const seen = new Set();
  for (const city of Array.isArray(cities) ? cities : []) {
    if (!city || typeof city !== "object") continue;
    const value = String(city.cityId ?? city.id ?? "").trim();
    const label = String(city.cityName ?? city.name ?? "").trim();
    if (!value || !label || seen.has(value)) continue;
    seen.add(value);
    result.push({ value, label });
  }
  return result;
};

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
  searchQuery = "",
  onSearchSubmit,
  cityId = "",
  cities = [],
  onCityChange,
  format = "all",
  onFormatChange,
  activeFilterChips = [],
  onRemoveChip,
  onClearAll,
}) => {
  const discovery = t?.calendar?.discovery || {};
  const topicsHeadingLabel = discovery.topicsHeading || "Topics";
  const allTopicsLabel = discovery.allTopics || "All topics";
  const searchPlaceholderLabel =
    discovery.searchPlaceholder || "Search events...";
  const searchSubmitLabel = discovery.searchSubmit || "Search";
  const clearSearchLabel = discovery.clearSearch || "Clear search";
  const locationLabel =
    discovery.inPersonLocation || discovery.locationPlaceholder || "Location";
  const allLocationsLabel = discovery.allLocations || "All locations";
  const dateLabel = discovery.datePlaceholder || "Date";
  const dateComingSoonLabel =
    discovery.dateComingSoon || "Date filter is coming soon.";
  const formatLabel = discovery.formatPlaceholder || "Format";
  const formatAll = discovery.format?.all || "All formats";
  const formatOnline = discovery.format?.online || "Online";
  const formatInPerson = discovery.format?.inPerson || "In person";
  const comingSoonLabel =
    discovery.searchComingSoon || "Search and advanced filters are coming soon.";
  const filtersLabel = discovery.filtersButton || "Filters";
  const activeFiltersLabel = discovery.activeFilters || "Active filters";
  const clearAllLabel = discovery.clearAll || "Clear all";
  const removeFilterTemplate =
    discovery.removeFilter || "Remove filter: {{label}}";

  const normalizedQuery =
    typeof searchQuery === "string" ? searchQuery : "";
  const [draftQuery, setDraftQuery] = useState(normalizedQuery);

  useEffect(() => {
    setDraftQuery(normalizedQuery);
  }, [normalizedQuery]);

  const normalizedTopics = normalizeTopics(topics);
  const selectedSet = normalizeSelectedSlugs(selectedSlugs);
  const isAllSelected = selectedSet.size === 0;
  const allCount = getAllTopicsFacetCount(topicFacets, normalizedTopics);
  const activeCount =
    Number(activeFilterCount) > 0 ? Number(activeFilterCount) : 0;
  const normalizedCities = normalizeCities(cities);
  const selectedCityId =
    cityId === null || cityId === undefined ? "" : String(cityId);
  const activeFormat = format || "all";
  const formatOptions = [
    { value: "all", label: formatAll },
    { value: "online", label: formatOnline },
    { value: "in_person", label: formatInPerson },
  ];
  const filterChips = Array.isArray(activeFilterChips)
    ? activeFilterChips.filter(Boolean)
    : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-neutral-800 dark:bg-[#1a1a1a]">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSearchSubmit?.(draftQuery.trim());
            }}
            className="relative flex flex-1 min-w-0 items-center gap-2"
          >
            <div className="relative flex min-w-0 flex-1">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400"
              />
              <input
                type="search"
                value={draftQuery}
                onChange={(event) => setDraftQuery(event.target.value)}
                placeholder={searchPlaceholderLabel}
                aria-label={searchPlaceholderLabel}
                className={`${CONTROL_CLASSES} flex-1 min-w-0 pl-9 [&::-webkit-search-cancel-button]:appearance-none ${
                  draftQuery ? "pr-10" : ""
                }`}
              />
              {draftQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftQuery("");
                    onSearchSubmit?.("");
                  }}
                  aria-label={clearSearchLabel}
                  className="absolute right-1.5 top-1/2 inline-flex h-11 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              aria-label={searchSubmitLabel}
              className="inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-xl bg-[#990011] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#7a000d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]"
            >
              <Search size={16} aria-hidden="true" />
              <span>{searchSubmitLabel}</span>
            </button>
          </form>

          <select
            aria-label={locationLabel}
            value={selectedCityId}
            onChange={(event) => onCityChange?.(event.target.value)}
            className={`${CONTROL_CLASSES} lg:w-[190px] shrink-0 min-w-0`}
          >
            <option value="">{allLocationsLabel}</option>
            {normalizedCities.map((city) => (
              <option key={city.value} value={city.value}>
                {city.label}
              </option>
            ))}
          </select>

          <div className="relative w-full lg:w-[140px] shrink-0 min-w-0">
            <select
              disabled
              aria-label={dateLabel}
              aria-describedby="discovery-date-hint"
              title={comingSoonLabel}
              defaultValue=""
              className={`${CONTROL_CLASSES} lg:w-[140px] shrink-0 min-w-0`}
            >
              <option value="">{dateLabel}</option>
            </select>
            <span id="discovery-date-hint" className="sr-only">
              {dateComingSoonLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-zinc-800">
          <div
            role="group"
            aria-label={formatLabel}
            className="flex flex-wrap items-center gap-2"
          >
            {formatOptions.map((option) => {
              const isActive = activeFormat === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onFormatChange?.(option.value)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 sm:px-3.5 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
                    isActive ? FORMAT_PILL_ACTIVE : FORMAT_PILL_INACTIVE
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onOpenMobileFilters?.()}
            className="ml-auto inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] lg:hidden"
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

      {filterChips.length > 0 && (
        <div
          role="region"
          aria-label={activeFiltersLabel}
          className="flex flex-wrap items-center gap-2"
        >
          {filterChips.map((chip, index) => {
            const chipLabel =
              typeof chip === "string" ? chip : chip?.label || "";
            const removeLabel = removeFilterTemplate.replace(
              "{{label}}",
              chipLabel,
            );
            const chipKey =
              typeof chip === "string"
                ? `${chipLabel}-${index}`
                : chip?.id ?? chip?.key ?? `${chipLabel}-${index}`;
            return (
              <span
                key={chipKey}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-neutral-200 bg-white pl-3 pr-0.5 text-xs font-semibold text-neutral-800 shadow-sm dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100"
              >
                <span>{chipLabel}</span>
                <button
                  type="button"
                  onClick={() => onRemoveChip?.(chip)}
                  aria-label={removeLabel}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </span>
            );
          })}
          <button
            type="button"
            onClick={() => onClearAll?.()}
            className="inline-flex min-h-[44px] items-center rounded-full px-3 text-xs font-semibold text-[var(--cath-primary,#990011)] transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:text-red-300 dark:hover:bg-neutral-800"
          >
            {clearAllLabel}
          </button>
        </div>
      )}
    </div>
  );
};

export default DiscoveryTopicChips;

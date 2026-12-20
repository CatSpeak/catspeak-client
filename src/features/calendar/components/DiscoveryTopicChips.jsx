import { useEffect, useId, useState } from "react";
import { MapPin, Search, SlidersHorizontal, Video, X } from "lucide-react";

import { formatShortDateLabel, isIsoDateKey } from "../utils/discoveryDateUtils";
import {
  getTopicLabel,
  getTopicSubtitle,
  translateKey,
} from "../utils/discoveryUtils";
import {
  getAllTopicsFacetCount,
  getTopicFacetCount,
  normalizeSelectedSlugs,
  normalizeTopics,
  TOPIC_DOT_CLASSES,
} from "../utils/discoveryTopicFacets";

const CHIP_SELECTED =
  "border-[var(--cath-primary,#990011)] bg-[var(--cath-primary,#990011)] text-white hover:brightness-110 dark:border-red-400 dark:bg-[#990011] dark:hover:brightness-110";
const CHIP_UNSELECTED =
  "border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:border-neutral-600 dark:hover:bg-neutral-800";

const FORMAT_PILL_ACTIVE =
  "bg-[#1a1a1a] text-white shadow-sm dark:bg-white dark:text-neutral-900";
const FORMAT_PILL_INACTIVE =
  "bg-transparent text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800";

const OPTION_CLASSES =
  "bg-white text-neutral-900 dark:bg-[#1a1a1a] dark:text-neutral-100";

const DATE_PRESET_FALLBACK_LABELS = {
  any: "Any date",
  today: "Today",
  tomorrow: "Tomorrow",
  thisWeekend: "This weekend",
  thisWeek: "This week",
  nextWeek: "Next week",
};

export const DiscoveryActiveFilterChips = ({
  chips = [],
  activeFiltersLabel = "Active filters",
  removeFilterTemplate = "Remove filter: {{label}}",
  clearAllLabel = "Clear all",
  onRemoveChip,
  onClearAll,
}) => {
  const filterChips = Array.isArray(chips) ? chips.filter(Boolean) : [];
  if (filterChips.length === 0) return null;

  return (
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
  );
};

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
  dateLang,
  t,
  searchQuery = "",
  onSearchSubmit,
  cityId = "",
  cities = [],
  onCityChange,
  format = "all",
  onFormatChange,
  dateValue = "",
  onDateChange,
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
  const datePresets = discovery.datePresets || {};
  const readDateLabel = (key, fallback) => {
    const fallbackLabel = DATE_PRESET_FALLBACK_LABELS[key] || fallback || key;
    if (datePresets[key]) return datePresets[key];
    const translated = translateKey(
      t,
      `calendar.discovery.datePresets.${key}`,
      undefined,
      fallbackLabel,
    );
    return typeof translated === "string" && translated.trim()
      ? translated
      : fallbackLabel;
  };
  const selectedDateValue = typeof dateValue === "string" ? dateValue : "";
  const dateShortLabel = isIsoDateKey(selectedDateValue) ? formatShortDateLabel(selectedDateValue, dateLang || lang) : "";
  const datePresetOptions = [
    ["", "any"], ["today", "today"], ["tomorrow", "tomorrow"],
    ["this_weekend", "thisWeekend"], ["this_week", "thisWeek"], ["next_week", "nextWeek"],
  ].map(([value, key]) => ({ value, label: readDateLabel(key, key) }));
  if (dateShortLabel) {
    const dateFromCalendarFallback = `${dateShortLabel} (from calendar)`;
    const rawDateFromCalendarLabel = datePresets.fromCalendar ||
      translateKey(
        t,
        "calendar.discovery.datePresets.fromCalendar",
        { date: dateShortLabel },
        dateFromCalendarFallback,
      );
    const dateFromCalendarLabel =
      typeof rawDateFromCalendarLabel === "string" && rawDateFromCalendarLabel.trim()
        ? rawDateFromCalendarLabel.replace(/\{\{date\}\}/g, dateShortLabel)
        : dateFromCalendarFallback;
    datePresetOptions.push({ value: selectedDateValue, label: dateFromCalendarLabel });
  }
  const formatLabel = discovery.formatPlaceholder || "Format";
  const formatAll = discovery.format?.all || "All formats";
  const formatOnline = discovery.format?.online || "Online";
  const formatInPerson = discovery.format?.inPerson || "In person";
  const filtersLabel = discovery.filtersButton || "Filters";
  const activeFiltersLabel = discovery.activeFilters || "Active filters";
  const clearAllLabel = discovery.clearAll || "Clear all";
  const removeFilterTemplate =
    discovery.removeFilter || "Remove filter: {{label}}";

  const searchFormId = useId();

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
    { value: "all", label: formatAll, Icon: null },
    { value: "online", label: formatOnline, Icon: Video },
    { value: "in_person", label: formatInPerson, Icon: MapPin },
  ];
  const filterChips = Array.isArray(activeFilterChips)
    ? activeFilterChips.filter(Boolean)
    : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-[#1a1a1a] lg:flex-row lg:items-stretch">
        <form
          id={searchFormId}
          onSubmit={(event) => {
            event.preventDefault();
            onSearchSubmit?.(draftQuery.trim());
          }}
          className="relative flex min-w-0 flex-1 items-center rounded-t-2xl border-b border-neutral-200 px-3.5 transition-shadow focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--cath-primary,#990011)] dark:border-neutral-800 dark:focus-within:ring-red-400 lg:rounded-l-2xl lg:rounded-tr-none lg:border-b-0"
        >
          <Search
            size={16}
            aria-hidden="true"
            className="shrink-0 text-neutral-500 dark:text-neutral-400"
          />
          <input
            type="search"
            value={draftQuery}
            onChange={(event) => setDraftQuery(event.target.value)}
            placeholder={searchPlaceholderLabel}
            aria-label={searchPlaceholderLabel}
            className="h-11 w-full min-w-0 flex-1 bg-transparent pl-2.5 pr-2 text-sm text-neutral-900 placeholder:text-neutral-500 outline-none focus:outline-none focus-visible:outline-none dark:text-neutral-100 dark:placeholder:text-neutral-400 lg:h-full [&::-webkit-search-cancel-button]:appearance-none"
          />
          {draftQuery && (
            <button
              type="button"
              onClick={() => {
                setDraftQuery("");
                onSearchSubmit?.("");
              }}
              aria-label={clearSearchLabel}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </form>

        <div className="order-last border-t border-neutral-200 p-2 dark:border-neutral-800 lg:flex lg:items-center lg:border-t-0 lg:p-1.5">
          <button
            type="submit"
            form={searchFormId}
            aria-label={searchSubmitLabel}
            className="inline-flex h-11 min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#990011] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#7a000d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] lg:w-auto"
          >
            <Search size={16} aria-hidden="true" />
            <span>{searchSubmitLabel}</span>
          </button>
        </div>

        <div className="flex min-h-[52px] shrink-0 flex-col justify-center gap-0.5 rounded-none px-4 py-2.5 transition-shadow focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--cath-primary,#990011)] dark:focus-within:ring-red-400 lg:w-[180px] lg:border-l lg:border-neutral-200 dark:lg:border-neutral-800">
          <span
            aria-hidden="true"
            className="text-[10px] font-bold uppercase leading-none tracking-wider text-neutral-500 dark:text-neutral-400"
          >
            {locationLabel}
          </span>
          <select
            aria-label={locationLabel}
            value={selectedCityId}
            onChange={(event) => onCityChange?.(event.target.value)}
            className="h-7 w-full bg-transparent py-0 pr-6 text-sm font-semibold leading-normal text-neutral-900 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 dark:text-neutral-100"
          >
            <option value="" className={OPTION_CLASSES}>
              {allLocationsLabel}
            </option>
            {normalizedCities.map((city) => (
              <option
                key={city.value}
                value={city.value}
                className={OPTION_CLASSES}
              >
                {city.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex min-h-[52px] shrink-0 flex-col justify-center gap-0.5 rounded-none border-t border-neutral-200 px-4 py-2.5 transition-shadow focus-within:ring-2 focus-within:ring-inset focus-within:ring-[var(--cath-primary,#990011)] dark:border-neutral-800 dark:focus-within:ring-red-400 lg:w-[225px] lg:border-t-0 lg:border-l">
          <span
            aria-hidden="true"
            className="text-[10px] font-bold uppercase leading-none tracking-wider text-neutral-500 dark:text-neutral-400"
          >
            {dateLabel}
          </span>
          <select
            aria-label={dateLabel}
            value={selectedDateValue}
            onChange={(event) => onDateChange?.(event.target.value)}
            className="min-h-[30px] w-full truncate whitespace-nowrap bg-transparent py-0 pr-6 text-sm font-semibold leading-tight text-neutral-900 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 dark:text-neutral-100"
          >
            {datePresetOptions.map((option) => <option key={option.value} value={option.value} className={OPTION_CLASSES}>{option.label}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 lg:contents">
          <div
            role="group"
            aria-label={formatLabel}
            className="inline-flex shrink-0 items-center rounded-full border border-neutral-200 bg-white p-1 dark:border-neutral-700 dark:bg-[#1a1a1a]"
          >
            {formatOptions.map((option) => {
              const isActive = activeFormat === option.value;
              const Icon = option.Icon;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onFormatChange?.(option.value)}
                  className={`inline-flex min-h-[36px] max-lg:min-h-[40px] lg:min-h-[34px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 sm:px-3 sm:text-sm dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
                    isActive ? FORMAT_PILL_ACTIVE : FORMAT_PILL_INACTIVE
                  }`}
                >
                  {Icon && <Icon size={14} aria-hidden="true" />}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onOpenMobileFilters?.()}
            className="ml-auto inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-900 transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 sm:px-4 sm:text-sm dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] lg:hidden"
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
          aria-hidden="true"
          className="mx-0.5 hidden h-6 w-px shrink-0 bg-neutral-200 dark:bg-neutral-700 lg:block"
        />

        <div
          role="group"
          aria-label={topicsHeadingLabel}
          className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:contents"
        >
          <button
            type="button"
            aria-pressed={isAllSelected}
            onClick={() => onClearTopics?.()}
            className={`inline-flex min-h-[36px] max-lg:min-h-[40px] lg:min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 sm:text-sm dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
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
                className={`inline-flex min-h-[36px] max-lg:min-h-[40px] lg:min-h-[34px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 sm:text-sm dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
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

      <DiscoveryActiveFilterChips
        chips={filterChips}
        activeFiltersLabel={activeFiltersLabel}
        removeFilterTemplate={removeFilterTemplate}
        clearAllLabel={clearAllLabel}
        onRemoveChip={onRemoveChip}
        onClearAll={onClearAll}
      />
    </div>
  );
};

export default DiscoveryTopicChips;

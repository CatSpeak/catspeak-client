import { useEffect, useId, useMemo, useState } from "react";
import {
  Calendar,
  ChevronUp,
  MapPin,
  Search,
  SlidersHorizontal,
  Video,
  X,
} from "lucide-react";

import DiscoverySelect from "./DiscoverySelect";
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

const PILL_ACTIVE =
  "bg-[#1a1a1a] text-white shadow-sm dark:bg-white dark:text-neutral-900";
const PILL_INACTIVE =
  "bg-transparent text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800";

const DATE_PRESET_FALLBACK_LABELS = {
  any: "Any date",
  today: "Today",
  tomorrow: "Tomorrow",
  thisWeekend: "This weekend",
  thisWeek: "This week",
  nextWeek: "Next week",
};

const QUICK_DATE_PRESETS = [
  ["", "any"],
  ["today", "today"],
  ["tomorrow", "tomorrow"],
  ["this_weekend", "thisWeekend"],
  ["this_week", "thisWeek"],
  ["next_week", "nextWeek"],
];
const QUICK_DATE_VALUES = new Set(QUICK_DATE_PRESETS.map(([value]) => value));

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

/**
 * Shared advanced filter controls (Format pills, Price pills, Date & Location selects)
 * rendered inside the desktop inline panel and the mobile filter drawer.
 */
export const DiscoveryAdvancedFields = ({
  t,
  format = "all",
  onFormatChange,
  price = "all",
  onPriceChange,
  cityId = "",
  cities = [],
  onCityChange,
  dateValue = "",
  onDateChange,
  layout = "grid",
}) => {
  const discovery = t?.calendar?.discovery || {};
  const formatLabel = discovery.formatPlaceholder || "Format";
  const formatAll = discovery.format?.all || "All formats";
  const formatOnline = discovery.format?.online || "Online";
  const formatInPerson = discovery.format?.inPerson || "In person";

  const priceHeadingLabel = discovery.priceHeading || "Price";
  const priceAny = discovery.price?.any || "Any price";
  const priceFree = discovery.price?.free || "Free";
  const pricePaid = discovery.price?.paid || "Paid";

  const locationLabel =
    discovery.inPersonLocation || discovery.locationPlaceholder || "Location";
  const allLocationsLabel = discovery.allLocations || "All locations";
  const dateLabel = discovery.datePlaceholder || "Date";

  const datePresetOptions = useMemo(() => {
    const datePresets = t?.calendar?.discovery?.datePresets || {};
    return QUICK_DATE_PRESETS.map(([value, key]) => {
      const fallbackLabel = DATE_PRESET_FALLBACK_LABELS[key] || key;
      let label = datePresets[key];
      if (!label) {
        const translated = translateKey(
          t,
          `calendar.discovery.datePresets.${key}`,
          undefined,
          fallbackLabel,
        );
        label =
          typeof translated === "string" && translated.trim()
            ? translated
            : fallbackLabel;
      }
      return { value, label };
    });
  }, [t]);

  const rawDateValue = typeof dateValue === "string" ? dateValue : "";
  const selectedDateValue = QUICK_DATE_VALUES.has(rawDateValue)
    ? rawDateValue
    : "";

  const normalizedCities = useMemo(() => normalizeCities(cities), [cities]);
  const locationOptions = useMemo(
    () => [{ value: "", label: allLocationsLabel }, ...normalizedCities],
    [allLocationsLabel, normalizedCities],
  );
  const selectedCityId =
    cityId === null || cityId === undefined ? "" : String(cityId);

  const activeFormat = format || "all";
  const activePrice = price || "all";

  const formatOptions = [
    { value: "all", label: formatAll, Icon: null },
    { value: "online", label: formatOnline, Icon: Video },
    { value: "in_person", label: formatInPerson, Icon: MapPin },
  ];

  const priceOptions = [
    { value: "all", label: priceAny },
    { value: "free", label: priceFree },
    { value: "paid", label: pricePaid },
  ];

  const isStack = layout === "stack";

  return (
    <div
      className={
        isStack
          ? "flex flex-col gap-4"
          : "grid grid-cols-1 gap-4 xl:grid-cols-2"
      }
    >
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {formatLabel}
        </span>
        <div
          role="group"
          aria-label={formatLabel}
          className="grid w-full grid-cols-3 items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-50 p-1 dark:border-neutral-700 dark:bg-[#141414]"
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
                className={`inline-flex min-h-[36px] min-w-0 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 sm:px-3 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:focus-visible:ring-red-400 ${
                  isActive ? PILL_ACTIVE : PILL_INACTIVE
                }`}
              >
                {Icon && (
                  <Icon size={14} aria-hidden="true" className="shrink-0" />
                )}
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {priceHeadingLabel}
        </span>
        <div
          role="group"
          aria-label={priceHeadingLabel}
          className="grid w-full grid-cols-3 items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-50 p-1 dark:border-neutral-700 dark:bg-[#141414]"
        >
          {priceOptions.map((option) => {
            const isActive = activePrice === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onPriceChange?.(option.value)}
                className={`inline-flex min-h-[36px] min-w-0 w-full items-center justify-center whitespace-nowrap rounded-lg px-2 sm:px-3 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:focus-visible:ring-red-400 ${
                  isActive ? PILL_ACTIVE : PILL_INACTIVE
                }`}
              >
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          {dateLabel}
        </span>
        <DiscoverySelect
          value={selectedDateValue}
          options={datePresetOptions}
          onChange={(val) => onDateChange?.(val)}
          ariaLabel={dateLabel}
          icon={Calendar}
        />
      </div>

      {activeFormat !== "online" && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            {locationLabel}
          </span>
          <DiscoverySelect
            value={selectedCityId}
            options={locationOptions}
            onChange={(val) => onCityChange?.(val)}
            ariaLabel={locationLabel}
            icon={MapPin}
          />
        </div>
      )}
    </div>
  );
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
  price = "all",
  onPriceChange,
  dateValue = "",
  onDateChange,
  activeFilterChips = [],
  onRemoveChip,
  onClearAll,
  onClearAdvanced,
}) => {
  const discovery = t?.calendar?.discovery || {};
  const topicsHeadingLabel = discovery.topicsHeading || "Topics";
  const allTopicsLabel = discovery.allTopics || "All topics";
  const searchPlaceholderLabel =
    discovery.searchPlaceholder || "Search events...";
  const searchSubmitLabel = discovery.searchSubmit || "Search";
  const clearSearchLabel = discovery.clearSearch || "Clear search";
  const filtersLabel = discovery.filtersButton || "Filters";
  const activeFiltersLabel = discovery.activeFilters || "Active filters";
  const clearAllLabel = discovery.clearAll || "Clear all";
  const removeFilterTemplate =
    discovery.removeFilter || "Remove filter: {{label}}";
  const isVi =
    filtersLabel === "Bộ lọc" || clearAllLabel === "Xóa tất cả";
  const clearAdvancedLabel =
    discovery.clearAdvancedFilters ||
    (isVi ? "Xóa bộ lọc nâng cao" : "Clear advanced filters");
  const collapseLabel =
    discovery.collapseFilters ||
    t?.calendar?.workspaceCollapseOccurrences ||
    (isVi ? "Thu gọn" : "Collapse");

  const searchFormId = useId();
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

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
  const activeFormat = format || "all";
  const activePrice = price || "all";
  const selectedCityId =
    cityId === null || cityId === undefined ? "" : String(cityId);
  const rawDateValue = typeof dateValue === "string" ? dateValue : "";

  const advancedFilterCount = [
    activeFormat !== "all",
    activePrice !== "all",
    Boolean(selectedCityId),
    Boolean(rawDateValue),
  ].filter(Boolean).length;

  const filterChips = Array.isArray(activeFilterChips)
    ? activeFilterChips.filter(Boolean)
    : [];

  const handleClearAdvancedFilters = () => {
    if (typeof onClearAdvanced === "function") {
      onClearAdvanced();
      return;
    }
    onClearAll?.();
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1: Single Unified Search Bar */}
      <div className="flex items-center gap-1.5 sm:gap-2 rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-sm transition-colors dark:border-neutral-800 dark:bg-[#1a1a1a]">
        <form
          id={searchFormId}
          onSubmit={(event) => {
            event.preventDefault();
            onSearchSubmit?.(draftQuery.trim());
          }}
          className="flex min-w-0 flex-1 items-center gap-2 pl-2.5"
        >
          <Search
            size={18}
            aria-hidden="true"
            className="shrink-0 text-neutral-400"
          />
          <input
            type="search"
            value={draftQuery}
            onChange={(event) => setDraftQuery(event.target.value)}
            placeholder={searchPlaceholderLabel}
            aria-label={searchPlaceholderLabel}
            className="h-[40px] w-full min-w-0 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus-visible:outline-none focus:ring-0 dark:text-white dark:placeholder:text-neutral-400 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {draftQuery && (
            <button
              type="button"
              onClick={() => {
                setDraftQuery("");
                onSearchSubmit?.("");
              }}
              aria-label={clearSearchLabel}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </form>

        {/* Desktop inline Advanced Filters toggle */}
        <button
          type="button"
          data-testid="desktop-advanced-filters-toggle"
          onClick={() => setIsAdvancedOpen((prev) => !prev)}
          aria-expanded={isAdvancedOpen}
          aria-controls="discovery-advanced-filters"
          className={`hidden lg:inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:focus-visible:ring-red-400 ${
            isAdvancedOpen || advancedFilterCount > 0
              ? "border-[var(--cath-primary,#990011)]/40 bg-rose-50/70 text-[var(--cath-primary,#990011)] dark:border-red-400/40 dark:bg-rose-950/30 dark:text-red-300"
              : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-200 dark:hover:bg-neutral-800"
          }`}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{filtersLabel}</span>
          {advancedFilterCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--cath-primary,#990011)] px-1.5 text-xs font-bold tabular-nums text-white">
              {advancedFilterCount}
            </span>
          )}
        </button>

        {/* Mobile/Tablet Drawer trigger */}
        <button
          type="button"
          data-testid="mobile-filters-trigger"
          onClick={() => onOpenMobileFilters?.()}
          className={`inline-flex lg:hidden min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:focus-visible:ring-red-400 ${
            activeCount > 0
              ? "border-[var(--cath-primary,#990011)]/40 bg-rose-50/70 text-[var(--cath-primary,#990011)] dark:border-red-400/40 dark:bg-rose-950/30 dark:text-red-300"
              : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-200 dark:hover:bg-neutral-800"
          }`}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{filtersLabel}</span>
          {activeCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--cath-primary,#990011)] px-1.5 text-xs font-bold tabular-nums text-white">
              {activeCount}
            </span>
          )}
        </button>

        {/* Search Submit Button */}
        <button
          type="submit"
          form={searchFormId}
          aria-label={searchSubmitLabel}
          className="inline-flex h-[40px] sm:h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--cath-primary,#990011)] px-3 sm:px-5 text-sm font-semibold text-white transition-colors hover:bg-[#7d000e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]"
        >
          <Search size={16} aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">{searchSubmitLabel}</span>
        </button>
      </div>

      {/* Row 2: Desktop Inline Expandable Advanced Search Panel */}
      {isAdvancedOpen && (
        <div
          id="discovery-advanced-filters"
          data-testid="discovery-advanced-panel"
          className="hidden lg:block rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-[#1a1a1a]"
        >
          <DiscoveryAdvancedFields
            t={t}
            format={activeFormat}
            onFormatChange={onFormatChange}
            price={activePrice}
            onPriceChange={onPriceChange}
            cityId={selectedCityId}
            cities={cities}
            onCityChange={onCityChange}
            dateValue={rawDateValue}
            onDateChange={onDateChange}
            layout="grid"
          />

          <div className="mt-4 flex items-center justify-end gap-3 border-t border-neutral-200/80 pt-3 dark:border-neutral-800">
            {advancedFilterCount > 0 && (
              <button
                type="button"
                onClick={handleClearAdvancedFilters}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[var(--cath-primary,#990011)] transition-colors hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:text-red-300 dark:hover:bg-rose-950/30"
              >
                {clearAdvancedLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsAdvancedOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-neutral-100 px-3.5 py-1.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-neutral-400 hover:bg-neutral-200/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:border-neutral-500 dark:hover:bg-neutral-700 dark:focus-visible:ring-red-400"
            >
              <ChevronUp size={14} aria-hidden="true" />
              <span>{collapseLabel}</span>
            </button>
          </div>
        </div>
      )}

      {/* Row 3: Topic Chips Strip */}
      <div
        role="group"
        aria-label={topicsHeadingLabel}
        className="flex items-center gap-2 overflow-x-auto pb-1 pr-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_82%,transparent)] lg:flex-wrap lg:overflow-visible lg:pb-0 lg:pr-0 lg:[mask-image:none]"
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
              <span className="inline-flex items-center gap-1">
                <span>{label}</span>
                {subtitle && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      isSelected
                        ? "text-white/90"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    <span aria-hidden="true">·</span>
                    <span>{subtitle}</span>
                  </span>
                )}
              </span>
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

      {/* Row 4: Active Filter Chips */}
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

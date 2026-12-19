import { useId } from "react";
import { Check } from "lucide-react";

import { getTopicLabel, getTopicSubtitle } from "../utils/discoveryUtils";
import {
  getAllTopicsFacetCount,
  getTopicFacetCount,
  normalizeSelectedSlugs,
  normalizeTopics,
  TOPIC_DOT_CLASSES,
} from "../utils/discoveryTopicFacets";

const ROW_ACTIVE =
  "border-[var(--cath-primary,#990011)] bg-neutral-50 dark:border-red-400 dark:bg-neutral-800";
const ROW_INACTIVE =
  "border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:hover:border-neutral-600 dark:hover:bg-neutral-800";

const SEGMENT_ACTIVE =
  "border-[var(--cath-primary,#990011)] bg-[var(--cath-primary,#990011)] text-white dark:border-red-400 dark:bg-[#990011] dark:text-white";
const SEGMENT_INACTIVE =
  "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-200 dark:hover:border-neutral-600 dark:hover:bg-neutral-800";

const DiscoveryFilterPanel = ({
  topics,
  topicFacets,
  selectedSlugs = [],
  onToggleSlug,
  onClearTopics,
  lang,
  t,
  className = "",
  show = "all",
  onShowChange,
  price = "all",
  onPriceChange,
  onClearAll,
}) => {
  const reactId = useId();
  const registeredHintId = `${reactId}-registered-coming-soon`;
  const priceGroupName = `${reactId}-price`;

  const discovery = t?.calendar?.discovery || {};
  const topicsHeadingLabel = discovery.topicsHeading || "Topics";
  const allTopicsLabel = discovery.allTopics || "All topics";
  const clearLabel = discovery.clearTopics || "Clear";
  const showHeadingLabel = discovery.showHeading || "Show";
  const showAllLabel = discovery.show?.all || "All";
  const showSavedLabel = discovery.show?.saved || "Saved";
  const showRegisteredLabel = discovery.show?.registered || "Registered";
  const registeredComingSoonLabel =
    discovery.registeredComingSoon || "Registered filter is coming soon.";
  const priceHeadingLabel = discovery.priceHeading || "Price";
  const priceAnyLabel = discovery.price?.any || "Any price";
  const priceFreeLabel = discovery.price?.free || "Free";
  const pricePaidLabel = discovery.price?.paid || "Paid";
  const clearAllLabel = discovery.clearAll || "Clear all";

  const normalizedTopics = normalizeTopics(topics);
  const selectedSet = normalizeSelectedSlugs(selectedSlugs);
  const isAllSelected = selectedSet.size === 0;
  const allCount = getAllTopicsFacetCount(topicFacets, normalizedTopics);
  const activeShow = show || "all";
  const activePrice = price || "all";
  const hasActiveFilters =
    selectedSet.size > 0 || activeShow !== "all" || activePrice !== "all";

  const showOptions = [
    {
      value: "all",
      label: showAllLabel,
      disabled: false,
    },
    {
      value: "saved",
      label: showSavedLabel,
      disabled: false,
    },
    {
      value: "registered",
      label: showRegisteredLabel,
      disabled: true,
    },
  ];

  const priceOptions = [
    { value: "all", label: priceAnyLabel },
    { value: "free", label: priceFreeLabel },
    { value: "paid", label: pricePaidLabel },
  ];

  return (
    <div
      role="group"
      aria-label={topicsHeadingLabel}
      className={`rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#1a1a1a] ${className}`}
    >
      <div className="mb-4">
        <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-neutral-900 dark:text-neutral-100">
          {showHeadingLabel}
        </h3>
        <div
          role="group"
          aria-label={showHeadingLabel}
          className="flex flex-wrap gap-1.5"
        >
          {showOptions.map((option) => {
            const isActive = activeShow === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                disabled={option.disabled}
                aria-describedby={
                  option.disabled ? registeredHintId : undefined
                }
                onClick={() => {
                  if (!option.disabled) onShowChange?.(option.value);
                }}
                className={`inline-flex min-h-[44px] lg:min-h-[38px] flex-1 items-center justify-center whitespace-nowrap rounded-xl border px-2.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
                  isActive ? SEGMENT_ACTIVE : SEGMENT_INACTIVE
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <span id={registeredHintId} className="sr-only">
          {registeredComingSoonLabel}
        </span>
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-neutral-900 dark:text-neutral-100">
          {topicsHeadingLabel}
        </h3>
        {selectedSet.size > 0 && (
          <button
            type="button"
            onClick={() => onClearTopics?.()}
            className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-[var(--cath-primary,#990011)] transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:text-red-300 dark:hover:bg-neutral-800 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]"
          >
            {clearLabel}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          aria-pressed={isAllSelected}
          onClick={() => onClearTopics?.()}
          className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
            isAllSelected ? ROW_ACTIVE : ROW_INACTIVE
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
              isAllSelected
                ? "border-[var(--cath-primary,#990011)] dark:border-red-400"
                : "border-neutral-400 dark:border-neutral-500"
            }`}
          >
            {isAllSelected && (
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--cath-primary,#990011)] dark:bg-red-400" />
            )}
          </span>
          <span className="min-w-0 flex-1 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {allTopicsLabel}
          </span>
          {allCount !== null && (
            <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-neutral-600 dark:text-neutral-300">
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
            <label
              key={topic.slug}
              className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-[var(--cath-primary,#990011)] focus-within:ring-offset-2 dark:focus-within:ring-red-400 dark:focus-within:ring-offset-[#1a1a1a] ${
                isSelected ? ROW_ACTIVE : ROW_INACTIVE
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={isSelected}
                onChange={() => onToggleSlug?.(topic.slug)}
              />
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  isSelected
                    ? "border-[var(--cath-primary,#990011)] bg-[var(--cath-primary,#990011)] text-white dark:border-red-400 dark:bg-[#990011]"
                    : "border-neutral-400 bg-white text-transparent dark:border-neutral-500 dark:bg-neutral-900"
                }`}
              >
                {isSelected && (
                  <Check size={14} strokeWidth={3} aria-hidden="true" />
                )}
              </span>
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`}
              />
              <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {label}
                </span>
                {subtitle && (
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                    {subtitle}
                  </span>
                )}
              </span>
              <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-neutral-600 dark:text-neutral-300">
                {count}
              </span>
            </label>
          );
        })}
      </div>

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-neutral-900 dark:text-neutral-100">
          {priceHeadingLabel}
        </legend>
        <div className="flex flex-col gap-1.5">
          {priceOptions.map((option) => {
            const isChecked = activePrice === option.value;
            return (
              <label
                key={option.value}
                className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-[var(--cath-primary,#990011)] focus-within:ring-offset-2 dark:focus-within:ring-red-400 dark:focus-within:ring-offset-[#1a1a1a] ${
                  isChecked ? ROW_ACTIVE : ROW_INACTIVE
                }`}
              >
                <input
                  type="radio"
                  name={priceGroupName}
                  value={option.value}
                  checked={isChecked}
                  onChange={() => onPriceChange?.(option.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    isChecked
                      ? "border-[var(--cath-primary,#990011)] dark:border-red-400"
                      : "border-neutral-400 dark:border-neutral-500"
                  }`}
                >
                  {isChecked && (
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--cath-primary,#990011)] dark:bg-red-400" />
                  )}
                </span>
                <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {option.label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {typeof onClearAll === "function" && hasActiveFilters && (
        <button
          type="button"
          onClick={() => onClearAll?.()}
          className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]"
        >
          {clearAllLabel}
        </button>
      )}
    </div>
  );
};

export default DiscoveryFilterPanel;

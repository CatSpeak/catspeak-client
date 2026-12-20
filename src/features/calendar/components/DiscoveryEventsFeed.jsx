import { Fragment } from "react";
import { Bookmark, CalendarDays, Ticket } from "lucide-react";

import { PillButton } from "@/shared/components/ui/buttons";
import DiscoveryDayStrip from "./DiscoveryDayStrip";
import DiscoveryEmptyDay from "./DiscoveryEmptyDay";
import DiscoveryEventCard from "./DiscoveryEventCard";
import { eventIdentity } from "../utils/discoveryResponse";

const WEEK_FALLBACK_LABELS = {
  thisWeek: "This week",
  nextWeek: "Next week",
  later: "Later",
};
const EMPTY_WEEK_KEYS = ["thisWeek", "nextWeek", "later"];

const DiscoveryEventsFeed = ({
  discovery = {},
  items = [],
  weekGroups = [],
  weekGroupLabels = {},
  title,
  // eslint-disable-next-line no-unused-vars
  showingLabel,
  hasMore = false,
  isLoadingMore = false,
  loadingMoreLabel,
  loadMoreLabel,
  showInitialLoading = false,
  showError = false,
  showEmpty = false,
  showEmptyWeekSections = false,
  isFiltered = false,
  onRetry,
  onLoadMore,
  onClearTopics,
  onSelectEvent,
  sort = "soonest",
  onSortChange,
  sortLabel,
  sortOptions,
  endedItems = [],
  endedGroupLabel,
  showSavedSignInPrompt = false,
  savedSignInTitle,
  savedSignInSubtitle,
  showRegisteredSignInPrompt = false,
  registeredSignInTitle,
  registeredSignInSubtitle,
  signInButtonLabel,
  onSignInClick,
  onClearAll,
  clearAllLabel,
  emptyTitle,
  emptySubtitle,
  isDayView = false,
  dayViewEyebrow,
  dayTitle,
  dayStripProps = null,
  activeChipsNode = null,
  emptyDayProps = null,
  mapPromoNode = null,
  onSeeOnMap,
  getIsSaved,
  isBookmarkPending,
  onToggleBookmark,
}) => {
  const endedList = Array.isArray(endedItems) ? endedItems : [];
  const activeSort = sort || "soonest";
  const sortAriaLabel = sortLabel || discovery.sortLabel || "Sort by";
  const defaultSortOptions = [
    { value: "soonest", label: discovery.sort?.soonest || "Soonest first" },
    { value: "newest", label: discovery.sort?.newest || "Newest" },
  ];

  let normalizedSortOptions = defaultSortOptions;
  if (Array.isArray(sortOptions) && sortOptions.length > 0) {
    const parsed = sortOptions
      .map((option) => {
        if (!option) return null;
        if (typeof option === "string") {
          const match = defaultSortOptions.find(
            (item) => item.value === option,
          );
          return { value: option, label: match?.label || option };
        }
        const value = option.value ?? option.key;
        if (!value) return null;
        return {
          value: String(value),
          label: String(option.label ?? value),
        };
      })
      .filter(Boolean);
    if (parsed.length > 0) normalizedSortOptions = parsed;
  } else if (
    sortOptions &&
    typeof sortOptions === "object" &&
    !Array.isArray(sortOptions)
  ) {
    const entries = Object.entries(sortOptions)
      .filter(([value]) => Boolean(value))
      .map(([value, label]) => ({
        value,
        label: String(label ?? value),
      }));
    if (entries.length > 0) normalizedSortOptions = entries;
  }

  const endedLabel = endedGroupLabel || discovery.endedGroup || "Ended";
  const resolvedEmptyTitle =
    emptyTitle || discovery.emptyTitle || "No events yet";
  const resolvedEmptySubtitle =
    emptySubtitle ||
    discovery.emptySubtitle ||
    "Try another topic or check back later.";
  const resolvedClearAllLabel =
    clearAllLabel || discovery.clearAll || "Clear all";
  const savedTitle =
    savedSignInTitle ||
    discovery.savedSignInTitle ||
    "Sign in to see saved events";
  const savedSubtitle =
    savedSignInSubtitle ||
    discovery.savedSignInSubtitle ||
    "Save upcoming events to revisit them anytime.";
  const registeredTitle =
    registeredSignInTitle ||
    discovery.registeredSignInTitle ||
    "Sign in to see your registered events";
  const registeredSubtitle =
    registeredSignInSubtitle ||
    discovery.registeredSignInSubtitle ||
    "Your confirmed and waitlisted registrations will appear here once you sign in.";
  const signInLabel =
    signInButtonLabel || discovery.signInButton || "Sign in";
  const showSignInPrompt = showSavedSignInPrompt || showRegisteredSignInPrompt;
  const resolvedDayEyebrow =
    dayViewEyebrow || discovery.browsingByDate || "Browsing by date";
  const resolvedDayHeading = dayTitle || title;

  const showSortControl =
    typeof onSortChange === "function" && !showSignInPrompt;
  const hasMultiWeekPromoSlot =
    !showInitialLoading &&
    !showError &&
    !isDayView &&
    weekGroups.length > 1;

  const renderWeekHeader = (groupKey, count) => {
    const groupLabel =
      weekGroupLabels[groupKey] || WEEK_FALLBACK_LABELS[groupKey] || "Later";
    return (
      <div className="flex items-center gap-2">
        <h2
          id={`discovery-week-${groupKey}`}
          className="text-lg font-bold text-neutral-900 dark:text-white"
        >
          {groupLabel}
        </h2>
        <span className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center rounded-full bg-neutral-200 px-2 text-xs font-bold tabular-nums text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100">
          {count}
        </span>
      </div>
    );
  };

  const renderEventCard = (event, key) => (
    <DiscoveryEventCard
      key={key}
      event={event}
      onSelect={onSelectEvent}
      onSeeOnMap={onSeeOnMap}
      isSaved={
        typeof getIsSaved === "function"
          ? Boolean(getIsSaved(event))
          : Boolean(event?.isSaved)
      }
      isBookmarkPending={
        typeof isBookmarkPending === "function"
          ? Boolean(isBookmarkPending(event?.eventId ?? event?.id))
          : false
      }
      onToggleBookmark={onToggleBookmark}
    />
  );

  return (
    <>
      {showSignInPrompt ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-neutral-800 dark:bg-[#1a1a1a]">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#990011]/10 text-[#990011] dark:bg-red-400/10 dark:text-[#ff8a8a]">
            {showRegisteredSignInPrompt ? (
              <Ticket size={22} aria-hidden="true" />
            ) : (
              <Bookmark size={22} aria-hidden="true" />
            )}
          </span>
          <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
            {showRegisteredSignInPrompt ? registeredTitle : savedTitle}
          </h2>
          <p className="max-w-md text-sm text-neutral-600 dark:text-neutral-300">
            {showRegisteredSignInPrompt ? registeredSubtitle : savedSubtitle}
          </p>
          <PillButton onClick={() => onSignInClick?.()}>
            {signInLabel}
          </PillButton>
        </div>
      ) : (
        <>
          {isDayView && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cath-primary,#990011)] dark:text-rose-400">
                  {resolvedDayEyebrow}
                </span>
                {resolvedDayHeading && (
                  <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white sm:text-2xl">
                    {resolvedDayHeading}
                  </h2>
                )}
              </div>
              {dayStripProps && <DiscoveryDayStrip {...dayStripProps} />}
              {activeChipsNode}
            </div>
          )}

          {showInitialLoading && (
            <div
              role="status"
              aria-busy="true"
              aria-label={title}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[320px] animate-pulse rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#1a1a1a]"
                />
              ))}
            </div>
          )}

          {showError && (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-neutral-800 dark:bg-[#1a1a1a]"
            >
              <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                {discovery.errorTitle || "Couldn't load events"}
              </h2>
              <PillButton onClick={() => onRetry?.()} variant="secondary">
                {discovery.retry || "Retry"}
              </PillButton>
            </div>
          )}

          {showEmpty &&
            (isDayView && emptyDayProps ? (
              <DiscoveryEmptyDay {...emptyDayProps} />
            ) : showEmptyWeekSections && !isDayView ? (
              EMPTY_WEEK_KEYS.map((key) => (
                <section
                  key={key}
                  aria-labelledby={`discovery-week-${key}`}
                  className="flex flex-col gap-3"
                >
                  {renderWeekHeader(key, 0)}
                  <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-neutral-200/80 bg-white/80 px-5 py-6 text-center dark:border-neutral-800 dark:bg-[#1a1a1a]">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                      <CalendarDays size={18} aria-hidden="true" />
                    </span>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                      {resolvedEmptyTitle}
                    </p>
                    {key === "thisWeek" && resolvedEmptySubtitle && (
                      <p className="max-w-md text-xs text-neutral-600 dark:text-neutral-300">
                        {resolvedEmptySubtitle}
                      </p>
                    )}
                  </div>
                </section>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-neutral-800 dark:bg-[#1a1a1a]">
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  {resolvedEmptyTitle}
                </h2>
                <p className="max-w-md text-sm text-neutral-600 dark:text-neutral-300">
                  {resolvedEmptySubtitle}
                </p>
                {isFiltered && (
                  <PillButton
                    onClick={() => {
                      if (typeof onClearAll === "function") {
                        onClearAll();
                      } else {
                        onClearTopics?.();
                      }
                    }}
                    variant="secondary"
                  >
                    {typeof onClearAll === "function"
                      ? resolvedClearAllLabel
                      : discovery.clearTopics || "Clear topics"}
                  </PillButton>
                )}
              </div>
            ))}

          {!showInitialLoading &&
            !showError &&
            !showEmpty &&
            isDayView &&
            items.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((event, index) =>
                  renderEventCard(event, `${eventIdentity(event)}-${index}`),
                )}
              </div>
            )}

          {!showInitialLoading &&
            !showError &&
            !isDayView &&
            weekGroups.map((group, groupIndex) => (
              <Fragment key={group.key}>
                <section
                  aria-labelledby={`discovery-week-${group.key}`}
                  className="flex flex-col gap-3"
                >
                  {renderWeekHeader(group.key, group.items.length)}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {group.items.map((event, index) =>
                      renderEventCard(
                        event,
                        `${eventIdentity(event)}-${index}`,
                      ),
                    )}
                  </div>
                </section>
                {hasMultiWeekPromoSlot && groupIndex === 0 && mapPromoNode}
              </Fragment>
            ))}

          {!showInitialLoading &&
            !showError &&
            !hasMultiWeekPromoSlot &&
            mapPromoNode}

          {!showInitialLoading &&
            !showError &&
            items.length > 0 &&
            (showSortControl || hasMore) && (
              <div className="flex flex-col items-center gap-3 pt-2">
                {showSortControl && (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <select
                      aria-label={sortAriaLabel}
                      value={activeSort}
                      onChange={(event) => onSortChange?.(event.target.value)}
                      className="min-h-[44px] rounded-xl border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-900 outline-none transition-colors focus:border-[var(--cath-primary,#990011)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:focus-visible:ring-red-400"
                    >
                      {normalizedSortOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {hasMore && (
                  <PillButton
                    onClick={onLoadMore}
                    disabled={isLoadingMore}
                    loading={isLoadingMore}
                    loadingText={loadingMoreLabel}
                    variant="secondary"
                  >
                    {loadMoreLabel}
                  </PillButton>
                )}
              </div>
            )}

          {!showInitialLoading && !showError && !isDayView && endedList.length > 0 && (
            <section
              aria-label={endedLabel}
              className="flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
                  {endedLabel}
                </h2>
                <span className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center rounded-full bg-neutral-200 px-2 text-xs font-bold tabular-nums text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100">
                  {endedList.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {endedList.map((event, index) =>
                  renderEventCard(
                    event,
                    `ended-${eventIdentity(event)}-${index}`,
                  ),
                )}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
};

export default DiscoveryEventsFeed;

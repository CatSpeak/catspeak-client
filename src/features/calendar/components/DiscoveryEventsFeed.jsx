import { PillButton } from "@/shared/components/ui/buttons";
import DiscoveryEventCard from "./DiscoveryEventCard";
import { eventIdentity } from "../utils/discoveryResponse";

const WEEK_FALLBACK_LABELS = {
  thisWeek: "This week",
  nextWeek: "Next week",
  later: "Later",
};

const DiscoveryEventsFeed = ({
  discovery = {},
  items = [],
  weekGroups = [],
  weekGroupLabels = {},
  title,
  showingLabel,
  hasMore = false,
  isLoadingMore = false,
  loadingMoreLabel,
  loadMoreLabel,
  showInitialLoading = false,
  showError = false,
  showEmpty = false,
  isFiltered = false,
  onRetry,
  onLoadMore,
  onClearTopics,
  onSelectEvent,
}) => {
  return (
    <>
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

      {showEmpty && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center dark:border-neutral-800 dark:bg-[#1a1a1a]">
          <h2 className="text-lg font-bold text-neutral-900 dark:text-white">
            {discovery.emptyTitle || "No events yet"}
          </h2>
          <p className="max-w-md text-sm text-neutral-600 dark:text-neutral-300">
            {discovery.emptySubtitle || "Try another topic or check back later."}
          </p>
          {isFiltered && (
            <PillButton onClick={() => onClearTopics?.()} variant="secondary">
              {discovery.clearTopics || "Clear topics"}
            </PillButton>
          )}
        </div>
      )}

      {!showInitialLoading &&
        !showError &&
        weekGroups.map((group) => {
          const groupLabel =
            weekGroupLabels[group.key] ||
            WEEK_FALLBACK_LABELS[group.key] ||
            "Later";
          return (
            <section
              key={group.key}
              aria-labelledby={`discovery-week-${group.key}`}
              className="flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <h2
                  id={`discovery-week-${group.key}`}
                  className="text-lg font-bold text-neutral-900 dark:text-white"
                >
                  {groupLabel}
                </h2>
                <span className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center rounded-full bg-neutral-200 px-2 text-xs font-bold tabular-nums text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100">
                  {group.items.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {group.items.map((event, index) => (
                  <DiscoveryEventCard
                    key={`${eventIdentity(event)}-${index}`}
                    event={event}
                    onSelect={onSelectEvent}
                  />
                ))}
              </div>
            </section>
          );
        })}

      {!showInitialLoading && !showError && items.length > 0 && (
        <div className="flex flex-col items-center gap-3 pt-2">
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            {showingLabel}
          </p>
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
    </>
  );
};

export default DiscoveryEventsFeed;

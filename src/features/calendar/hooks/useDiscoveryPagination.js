import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import {
  useDiscoverEventsQuery,
  useLazyDiscoverEventsQuery,
} from "@/store/api/eventsApi";
import {
  dedupeEvents,
  extractEvents,
  extractHasMoreFlag,
  extractTotal,
} from "../utils/discoveryResponse";

const PAGE_SIZE = 24;
const EMPTY_LIST = [];

export const useDiscoveryPagination = ({
  community,
  filters,
  dateFilterParams,
  isGuestRestrictedShow,
  discovery,
}) => {
  const [extraPages, setExtraPages] = useState({
    key: "",
    items: [],
    page: 1,
    hasMore: null,
  });
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const discoverRequest = useMemo(
    () => ({
      community,
      q: filters.q || undefined,
      format: filters.format !== "all" ? filters.format : undefined,
      cityId: filters.cityId ? Number(filters.cityId) : undefined,
      topicSlugs: filters.topicSlugs.length ? filters.topicSlugs : undefined,
      price: filters.price !== "all" ? filters.price : undefined,
      ...dateFilterParams,
      show: filters.show !== "all" ? filters.show : undefined,
      view: filters.view !== "list" ? filters.view : undefined,
      sort: filters.sort || "soonest",
      page: 1,
      pageSize: PAGE_SIZE,
    }),
    [community, dateFilterParams, filters],
  );

  const {
    currentData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useDiscoverEventsQuery(discoverRequest, {
    skip: isGuestRestrictedShow,
  });
  const isUnauthorizedError = Boolean(
    isError && (error?.status === 401 || error?.originalStatus === 401),
  );
  const [triggerDiscoverEvents] = useLazyDiscoverEventsQuery();

  const queryKey = [
    community,
    filters.q,
    filters.format,
    filters.cityId,
    filters.topicSlugs.join(","),
    filters.price,
    filters.date,
    filters.show,
    filters.view,
    filters.sort,
  ].join("|");
  const activeQueryKeyRef = useRef(queryKey);
  activeQueryKeyRef.current = queryKey;

  useEffect(() => {
    setExtraPages((prev) =>
      prev.key === "" && prev.items.length === 0 && prev.page === 1
        ? prev
        : { key: "", items: [], page: 1, hasMore: null },
    );
    setIsLoadingMore(false);
  }, [queryKey]);

  const baseEvents = useMemo(() => extractEvents(currentData), [currentData]);
  const activeExtra = extraPages.key === queryKey ? extraPages : null;
  const extraItems = activeExtra?.items || EMPTY_LIST;
  const allItems = useMemo(
    () => dedupeEvents([...baseEvents, ...extraItems]),
    [baseEvents, extraItems],
  );

  const baseHasMore = useMemo(() => {
    const flag = extractHasMoreFlag(currentData);
    if (flag !== null) return flag;
    const baseTotal = extractTotal(currentData);
    if (baseTotal !== null) return baseEvents.length < baseTotal;
    return baseEvents.length >= PAGE_SIZE;
  }, [baseEvents.length, currentData]);

  const hasMore =
    activeExtra?.hasMore === null || activeExtra?.hasMore === undefined
      ? baseHasMore
      : Boolean(activeExtra.hasMore);

  const responseTotal = extractTotal(currentData);
  const total = responseTotal ?? allItems.length;

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    const requestKey = queryKey;
    const nextPage = (activeExtra?.page ?? 1) + 1;
    const loadedBefore = baseEvents.length + (activeExtra?.items?.length ?? 0);
    setIsLoadingMore(true);
    try {
      const response = await triggerDiscoverEvents({
        community,
        q: filters.q || undefined,
        format: filters.format !== "all" ? filters.format : undefined,
        cityId: filters.cityId ? Number(filters.cityId) : undefined,
        topicSlugs: filters.topicSlugs,
        price: filters.price !== "all" ? filters.price : undefined,
        ...dateFilterParams,
        show: filters.show !== "all" ? filters.show : undefined,
        view: filters.view !== "list" ? filters.view : undefined,
        sort: filters.sort || "soonest",
        page: nextPage,
        pageSize: PAGE_SIZE,
      }).unwrap();
      if (activeQueryKeyRef.current !== requestKey) return;
      const pageItems = extractEvents(response);
      const flag = extractHasMoreFlag(response);
      const pageTotal = extractTotal(response);
      const loadedAfter = loadedBefore + pageItems.length;
      const resolvedHasMore =
        flag !== null
          ? flag
          : pageTotal !== null
            ? loadedAfter < pageTotal
            : pageItems.length >= PAGE_SIZE;
      setExtraPages((prev) => {
        const base =
          prev.key === requestKey
            ? prev
            : { key: requestKey, items: [], page: 1, hasMore: null };
        return {
          key: requestKey,
          items: [...base.items, ...pageItems],
          page: nextPage,
          hasMore: resolvedHasMore,
        };
      });
    } catch (error) {
      if (activeQueryKeyRef.current !== requestKey) return;
      if (import.meta.env.DEV) {
        console.error("Failed to load more events", error);
      }
      toast.error(discovery.errorTitle || "Couldn't load events");
    } finally {
      if (activeQueryKeyRef.current === requestKey) {
        setIsLoadingMore(false);
      }
    }
  };

  return {
    currentData,
    allItems,
    total,
    hasMore,
    isLoading,
    isFetching,
    isError,
    isUnauthorizedError,
    isLoadingMore,
    refetch,
    handleLoadMore,
  };
};

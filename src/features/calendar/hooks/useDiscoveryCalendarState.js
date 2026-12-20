import { useCallback, useMemo, useState } from "react";
import { useGetEventCountsQuery } from "@/store/api/eventsApi";
import { getDateKeyInTz } from "@/shared/utils/dateUtils";
import {
  buildDailyCountsMap,
  findClosestEventDates,
  getCalendarQueryWindow,
  isDatePreset,
  isIsoDateKey,
  resolveDatePresetRange,
  shiftDateKey,
} from "../utils/discoveryDateUtils";

const getMonthYearFromDateKey = (dateKey) => {
  if (!isIsoDateKey(dateKey)) return null;
  return {
    year: Number(dateKey.slice(0, 4)),
    monthIndex: Number(dateKey.slice(5, 7)) - 1,
  };
};

export const useDiscoveryCalendarState = ({
  filters,
  community,
  displayLang,
  timeZone,
  isAuthenticated,
  setFilter,
  t,
}) => {
  const dateLocale = displayLang || community;
  const todayKey = useMemo(
    () => getDateKeyInTz(new Date(), timeZone),
    [timeZone],
  );
  const selectedDateKey = isIsoDateKey(filters.date) ? filters.date : "";

  const [monthOverride, setMonthOverride] = useState(null);
  const calendarMonth = useMemo(() => {
    if (monthOverride && monthOverride.forDate === selectedDateKey) {
      return monthOverride.value;
    }
    const fromSelected = getMonthYearFromDateKey(selectedDateKey);
    if (fromSelected) return fromSelected;
    if (monthOverride?.value) return monthOverride.value;
    return (
      getMonthYearFromDateKey(todayKey) || {
        year: new Date().getUTCFullYear(),
        monthIndex: new Date().getUTCMonth(),
      }
    );
  }, [monthOverride, selectedDateKey, todayKey]);

  const [stripOverride, setStripOverride] = useState(null);
  const stripAnchorDateKey =
    stripOverride && stripOverride.forDate === selectedDateKey
      ? stripOverride.anchor
      : selectedDateKey || todayKey;

  const dateQueryWindow = useMemo(
    () =>
      getCalendarQueryWindow(calendarMonth.year, calendarMonth.monthIndex),
    [calendarMonth.monthIndex, calendarMonth.year],
  );

  const isSavedFeed = filters.show === "saved";
  const isRegisteredFeed = filters.show === "registered" && isAuthenticated;
  const showSavedSignInPrompt = filters.show === "saved" && !isAuthenticated;
  const showRegisteredSignInPrompt =
    filters.show === "registered" && !isAuthenticated;
  const isGuestRestrictedShow =
    showSavedSignInPrompt || showRegisteredSignInPrompt;
  const isConcreteDayView = Boolean(selectedDateKey) && !isGuestRestrictedShow;

  const dailyCountsRequest = useMemo(
    () => ({
      startDate: dateQueryWindow.startDate,
      endDate: dateQueryWindow.endDate,
      community,
      q: filters.q || undefined,
      format: filters.format !== "all" ? filters.format : undefined,
      cityId: filters.cityId ? Number(filters.cityId) : undefined,
      topicSlugs: filters.topicSlugs.length ? filters.topicSlugs : undefined,
      price: filters.price !== "all" ? filters.price : undefined,
      show: filters.show !== "all" ? filters.show : undefined,
      timezone: timeZone,
    }),
    [
      community,
      dateQueryWindow.endDate,
      dateQueryWindow.startDate,
      filters.cityId,
      filters.format,
      filters.price,
      filters.q,
      filters.show,
      filters.topicSlugs,
      timeZone,
    ],
  );

  const { data: dailyCountsData } = useGetEventCountsQuery(dailyCountsRequest, {
    skip:
      isGuestRestrictedShow ||
      !dateQueryWindow.startDate ||
      !dateQueryWindow.endDate,
  });

  const dailyCountsMap = useMemo(
    () => buildDailyCountsMap(dailyCountsData),
    [dailyCountsData],
  );

  const dateFilterParams = useMemo(() => {
    if (isIsoDateKey(filters.date)) {
      return { date: filters.date };
    }
    if (isDatePreset(filters.date)) {
      const { dateFrom, dateTo } = resolveDatePresetRange(
        filters.date,
        new Date(),
        timeZone,
      );
      return {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      };
    }
    return {};
  }, [filters.date, timeZone]);

  const handlePrevMonth = useCallback(() => {
    const nextValue =
      calendarMonth.monthIndex === 0
        ? { year: calendarMonth.year - 1, monthIndex: 11 }
        : { year: calendarMonth.year, monthIndex: calendarMonth.monthIndex - 1 };
    setMonthOverride({ forDate: selectedDateKey, value: nextValue });
  }, [calendarMonth.monthIndex, calendarMonth.year, selectedDateKey]);

  const handleNextMonth = useCallback(() => {
    const nextValue =
      calendarMonth.monthIndex === 11
        ? { year: calendarMonth.year + 1, monthIndex: 0 }
        : { year: calendarMonth.year, monthIndex: calendarMonth.monthIndex + 1 };
    setMonthOverride({ forDate: selectedDateKey, value: nextValue });
  }, [calendarMonth.monthIndex, calendarMonth.year, selectedDateKey]);

  const shiftStripWeek = useCallback(
    (deltaDays) => {
      const base = isIsoDateKey(stripAnchorDateKey)
        ? stripAnchorDateKey
        : selectedDateKey || todayKey;
      const shifted = shiftDateKey(base, deltaDays) || base;
      setStripOverride({ forDate: selectedDateKey, anchor: shifted });
      if (
        shifted &&
        ((dateQueryWindow.startDate && shifted < dateQueryWindow.startDate) ||
          (dateQueryWindow.endDate && shifted > dateQueryWindow.endDate))
      ) {
        const nextMonth = getMonthYearFromDateKey(shifted);
        if (nextMonth) {
          setMonthOverride({ forDate: selectedDateKey, value: nextMonth });
        }
      }
    },
    [
      dateQueryWindow.endDate,
      dateQueryWindow.startDate,
      selectedDateKey,
      stripAnchorDateKey,
      todayKey,
    ],
  );

  const handlePrevWeek = useCallback(() => shiftStripWeek(-7), [shiftStripWeek]);
  const handleNextWeek = useCallback(() => shiftStripWeek(7), [shiftStripWeek]);

  const handleSelectDate = useCallback(
    (dateKey) => {
      if (!isIsoDateKey(dateKey)) return;
      setFilter("date", dateKey);
    },
    [setFilter],
  );

  const handleClearDate = useCallback(() => setFilter("date", ""), [setFilter]);
  const handleDateChange = useCallback(
    (value) => setFilter("date", value),
    [setFilter],
  );

  const closestDates = useMemo(
    () =>
      isConcreteDayView
        ? findClosestEventDates(selectedDateKey, todayKey, dailyCountsMap)
        : { prev: null, next: null },
    [dailyCountsMap, isConcreteDayView, selectedDateKey, todayKey],
  );

  const miniCalendarProps = useMemo(
    () => ({
      monthYear: calendarMonth,
      onPrevMonth: handlePrevMonth,
      onNextMonth: handleNextMonth,
      selectedDateKey,
      todayKey,
      dailyCountsMap,
      onSelectDate: handleSelectDate,
      onClearDate: handleClearDate,
      isAuthenticated,
      lang: dateLocale,
    }),
    [
      calendarMonth,
      dailyCountsMap,
      dateLocale,
      handleClearDate,
      handleNextMonth,
      handlePrevMonth,
      handleSelectDate,
      isAuthenticated,
      selectedDateKey,
      todayKey,
    ],
  );

  const dayStripProps = useMemo(
    () =>
      isConcreteDayView
        ? {
            anchorDateKey: stripAnchorDateKey || selectedDateKey,
            selectedDateKey,
            todayKey,
            dailyCountsMap,
            onSelectDate: handleSelectDate,
            onPrevWeek: handlePrevWeek,
            onNextWeek: handleNextWeek,
            onAllDates: handleClearDate,
            lang: dateLocale,
            t,
          }
        : null,
    [
      dailyCountsMap,
      dateLocale,
      handleClearDate,
      handleNextWeek,
      handlePrevWeek,
      handleSelectDate,
      isConcreteDayView,
      selectedDateKey,
      stripAnchorDateKey,
      t,
      todayKey,
    ],
  );

  const emptyDayProps = useMemo(
    () =>
      isConcreteDayView
        ? {
            selectedDateKey,
            closestDates,
            onSelectDate: handleSelectDate,
            onSeeAllDates: handleClearDate,
            lang: dateLocale,
            t,
          }
        : null,
    [
      closestDates,
      dateLocale,
      handleClearDate,
      handleSelectDate,
      isConcreteDayView,
      selectedDateKey,
      t,
    ],
  );

  return {
    selectedDateKey,
    isSavedFeed,
    isRegisteredFeed,
    showSavedSignInPrompt,
    showRegisteredSignInPrompt,
    isGuestRestrictedShow,
    isConcreteDayView,
    dateFilterParams,
    handleDateChange,
    miniCalendarProps,
    dayStripProps,
    emptyDayProps,
  };
};

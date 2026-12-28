import React, { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import LoadingSpinner from "@/shared/components/ui/indicators/LoadingSpinner";
import Modal from "@/shared/components/ui/Modal";
import {
  useGetEventByIdQuery,
  useGetEventOccurrenceByIdQuery,
  useGetSharedEventQuery,
} from "@/store/api/eventsApi";
import EventDetailHeader from "./EventDetailHeader";
import EventDetailBody from "./EventDetailBody";
import EventDetailFooter from "./EventDetailFooter";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useNavigate } from "react-router-dom";
import { useEventBookmarks } from "../../hooks/useEventBookmarks";

const EventDetailModalContent = ({
  ev,
  currentEvent,
  occurrenceId,
  isLoading,
  onClose,
  onBack,
  onSelectOccurrence,
  onEdit,
  resolvedEventId,
  bookmarkController,
  source,
  hideShare,
}) => {
  const canBookmark = ev?.isDraft !== true && Boolean(resolvedEventId);
  const isSaved = canBookmark
    ? bookmarkController.getIsSaved(ev)
    : Boolean(ev?.isSaved);
  const isBookmarkPending = canBookmark
    ? bookmarkController.isBookmarkPending(resolvedEventId)
    : false;
  const onToggleBookmark = canBookmark
    ? bookmarkController.toggleBookmark
    : undefined;

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-white dark:bg-[#1A1A1A]">
      <EventDetailHeader
        ev={ev}
        onClose={onClose}
        onBack={onBack}
        isSaved={isSaved}
        isBookmarkPending={isBookmarkPending}
        onToggleBookmark={onToggleBookmark}
      />

      <EventDetailBody
        ev={ev}
        event={currentEvent}
        isLoading={isLoading}
        onSelectOccurrence={onSelectOccurrence}
      />

      {!(!occurrenceId && ev?.isRecurringGroup) && (
        <EventDetailFooter
          eventId={resolvedEventId}
          event={ev}
          hideShare={hideShare}
          bookmarkController={bookmarkController}
          source={source}
          isSaved={isSaved}
          onClose={onClose}
          onEdit={onEdit}
        />
      )}
    </div>
  );
};

const EventDetailModalContentWithLocalBookmarks = ({ t, ...props }) => {
  const bookmarks = useEventBookmarks({ t });
  return <EventDetailModalContent {...props} bookmarkController={bookmarks} />;
};

const EventDetailModal = ({
  event,
  onClose,
  onEventReady,
  bookmarkController,
  source = "discovery",
  isSaved: isSavedProp,
  registrationStatus: registrationStatusProp,
  hideShare: hideShareProp = false,
}) => {
  const { t } = useLanguage();
  const cal = t.calendar || {};
  const navigate = useNavigate();
  const readyKeyRef = useRef(null);

  const baseEventKey = `${event?.eventId ?? event?.id ?? ""}|${event?.occurrenceId ?? ""}|${event?.token ?? ""}`;
  const [overrideState, setOverrideState] = useState({
    baseKey: null,
    value: null,
  });
  // Derive instead of resetting in an effect: when the base event changes the
  // stale occurrence override no longer applies.
  const overrideEvent =
    overrideState.baseKey === baseEventKey ? overrideState.value : null;
  const setOverrideEvent = (value) =>
    setOverrideState({ baseKey: baseEventKey, value });

  const currentEvent = overrideEvent || event;

  const eventId = currentEvent?.eventId ?? currentEvent?.id;
  const occurrenceId = currentEvent?.occurrenceId;
  const token = currentEvent?.token;

  const {
    data: sharedData,
    isLoading: isLoadingShared,
    isFetching: isFetchingShared,
  } = useGetSharedEventQuery(token, {
    skip: !token,
  });

  const {
    data: occurrenceDetail,
    isLoading: isLoadingOccurrence,
    isFetching: isFetchingOccurrence,
  } = useGetEventOccurrenceByIdQuery(occurrenceId, {
    skip: !occurrenceId,
  });

  // Prevent 404 GET errors if eventId is accidentally an occurrenceId (e.g. from an old shared link)
  let actualEventId = eventId;
  if (occurrenceDetail?.eventId) {
    actualEventId = occurrenceDetail.eventId;
  } else if (occurrenceId && eventId === occurrenceId) {
    // Wait for occurrenceDetail to give us the real eventId
    actualEventId = null;
  }

  const {
    data: detail,
    isLoading: isLoadingEvent,
    isFetching: isFetchingEvent,
  } = useGetEventByIdQuery(actualEventId, {
    skip: !actualEventId,
  });

  const needsShared = Boolean(token);
  const needsOccurrence = Boolean(occurrenceId);
  const needsEvent = Boolean(actualEventId);

  const hasLoadedDetailData =
    (!needsShared || Boolean(sharedData)) &&
    (!needsOccurrence || Boolean(occurrenceDetail)) &&
    (!needsEvent || Boolean(detail)) &&
    (needsShared || needsOccurrence || needsEvent
      ? Boolean(detail || occurrenceDetail || sharedData)
      : true);

  const isAnyLoading =
    isLoadingEvent ||
    isLoadingOccurrence ||
    isLoadingShared ||
    isFetchingEvent ||
    isFetchingOccurrence ||
    isFetchingShared;

  const isInitialLoading = isAnyLoading && !hasLoadedDetailData;
  const isWorkspaceSource =
    source === "workspace" || currentEvent?.source === "workspace";

  let ev;
  if (occurrenceId) {
    ev = {
      ...currentEvent,
      ...detail,
      ...occurrenceDetail,
      // Retain the recurrence context from the parent so users know this is part of a series
      isRecurring:
        occurrenceDetail?.isRecurring ||
        detail?.isRecurring ||
        event?.isRecurring,
      recurrenceRule:
        occurrenceDetail?.recurrenceRule ||
        detail?.recurrenceRule ||
        event?.recurrenceRule,
      timezone:
        occurrenceDetail?.timezone || detail?.timezone || event?.timezone,
      isRecurringGroup: false,
      subOccurrences: undefined,
    };
  } else {
    ev = {
      ...currentEvent,
      ...detail,
    };
  }

  if (sharedData?.shareLink) {
    ev.shareLink = sharedData.shareLink;
  }

  // Merge fallback saved/registration state without overriding confirmed server state.
  const serverSaved =
    occurrenceDetail?.isSaved !== undefined && occurrenceDetail?.isSaved !== null
      ? Boolean(occurrenceDetail.isSaved)
      : detail?.isSaved !== undefined && detail?.isSaved !== null
        ? Boolean(detail.isSaved)
        : undefined;

  if (serverSaved !== undefined) {
    ev.isSaved = serverSaved;
  } else if (isSavedProp !== undefined) {
    ev.isSaved = Boolean(isSavedProp);
  } else if (
    (isWorkspaceSource || currentEvent?.isSaved !== undefined) &&
    currentEvent?.isSaved !== undefined
  ) {
    ev.isSaved = Boolean(currentEvent.isSaved);
  }

  const hasServerRegState =
    (occurrenceDetail != null &&
      ("isRegistered" in occurrenceDetail ||
        "registrationStatus" in occurrenceDetail)) ||
    (detail != null &&
      ("isRegistered" in detail || "registrationStatus" in detail));

  if (hasServerRegState) {
    const serverIsRegistered =
      occurrenceDetail?.isRegistered ?? detail?.isRegistered;
    const serverRegStatus =
      occurrenceDetail?.registrationStatus ?? detail?.registrationStatus;
    if (serverRegStatus) {
      ev.registrationStatus = serverRegStatus;
      ev.isRegistered =
        serverIsRegistered !== undefined
          ? Boolean(serverIsRegistered)
          : serverRegStatus === "CONFIRMED" || serverRegStatus === "WAITLISTED";
    } else {
      ev.isRegistered = Boolean(serverIsRegistered);
      ev.registrationStatus = ev.isRegistered ? "CONFIRMED" : null;
    }
  } else if (
    isWorkspaceSource ||
    registrationStatusProp !== undefined ||
    currentEvent?.registrationStatus !== undefined ||
    currentEvent?.isRegistered !== undefined
  ) {
    const fallbackRegStatus =
      registrationStatusProp !== undefined
        ? registrationStatusProp
        : (currentEvent?.registrationStatus ?? null);
    const fallbackIsRegistered =
      currentEvent?.isRegistered !== undefined
        ? Boolean(currentEvent.isRegistered)
        : fallbackRegStatus === "CONFIRMED" ||
          fallbackRegStatus === "WAITLISTED";
    ev.registrationStatus = fallbackRegStatus;
    ev.isRegistered = fallbackIsRegistered;
  }

  useEffect(() => {
    if (!event || isInitialLoading || !ev) return;
    const key = ev.occurrenceId ?? ev.eventId ?? ev.id;
    if (key == null || readyKeyRef.current === key) return;
    readyKeyRef.current = key;
    onEventReady?.(ev);
  }, [event, isInitialLoading, ev, onEventReady]);

  if (!event) return null;

  const resolvedEventId = actualEventId || eventId;
  const contentProps = {
    ev,
    currentEvent,
    occurrenceId,
    isLoading: isInitialLoading,
    onClose,
    onBack: overrideEvent ? () => setOverrideEvent(null) : undefined,
    onSelectOccurrence: (sub) => {
      setOverrideEvent({
        eventId: actualEventId || eventId,
        occurrenceId: sub.id,
        ...sub,
      });
    },
    onEdit: () => {
      navigate(`/workspace/events/create`, {
        state: { editEvent: ev },
      });
      onClose();
    },
    resolvedEventId,
    source: isWorkspaceSource ? "workspace" : source,
    hideShare: hideShareProp,
  };

  return (
    <Modal
      key={eventId}
      open={!!event}
      onClose={onClose}
      showCloseButton={false}
      className="max-w-4xl w-full p-0 overflow-hidden h-[92vh] sm:h-auto sm:max-h-[88vh] flex flex-col bg-white dark:bg-[#1A1A1A] rounded-none md:rounded-2xl md:border md:border-gray-200 dark:md:border-zinc-800"
      bodyClassName="flex-1 flex flex-col min-h-0 overflow-hidden p-0 m-0"
    >
      {isInitialLoading ? (
        <div className="relative flex-1 flex flex-col items-center justify-center p-10 min-h-[320px] bg-white dark:bg-[#1A1A1A]">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common?.closeDialog || cal.close || "Đóng"}
            className="absolute top-4 right-4 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-neutral-200 rounded-full min-w-[40px] min-h-[40px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <LoadingSpinner
            className="flex flex-col items-center justify-center"
            text={cal.loadingDetails || "Đang tải chi tiết..."}
          />
        </div>
      ) : bookmarkController ? (
        <EventDetailModalContent
          {...contentProps}
          bookmarkController={bookmarkController}
        />
      ) : (
        <EventDetailModalContentWithLocalBookmarks {...contentProps} t={t} />
      )}
    </Modal>
  );
};

export default EventDetailModal;

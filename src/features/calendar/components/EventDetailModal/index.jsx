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

const EventDetailHeaderWithLocalBookmarks = ({
  ev,
  onClose,
  onBack,
  t,
  resolvedEventId,
}) => {
  const bookmarks = useEventBookmarks({ t });
  const canBookmark = ev?.isDraft !== true && Boolean(resolvedEventId);
  return (
    <EventDetailHeader
      ev={ev}
      onClose={onClose}
      onBack={onBack}
      isSaved={canBookmark ? bookmarks.getIsSaved(ev) : false}
      isBookmarkPending={
        canBookmark ? bookmarks.isBookmarkPending(resolvedEventId) : false
      }
      onToggleBookmark={
        canBookmark ? bookmarks.toggleBookmark : undefined
      }
    />
  );
};

const EventDetailHeaderSlot = ({
  ev,
  onClose,
  onBack,
  t,
  resolvedEventId,
  bookmarkController,
}) => {
  if (!bookmarkController) {
    return (
      <EventDetailHeaderWithLocalBookmarks
        ev={ev}
        onClose={onClose}
        onBack={onBack}
        t={t}
        resolvedEventId={resolvedEventId}
      />
    );
  }
  const canBookmark = ev?.isDraft !== true && Boolean(resolvedEventId);
  return (
    <EventDetailHeader
      ev={ev}
      onClose={onClose}
      onBack={onBack}
      isSaved={
        canBookmark ? bookmarkController.getIsSaved(ev) : false
      }
      isBookmarkPending={
        canBookmark
          ? bookmarkController.isBookmarkPending(resolvedEventId)
          : false
      }
      onToggleBookmark={
        canBookmark ? bookmarkController.toggleBookmark : undefined
      }
    />
  );
};

const EventDetailModal = ({ event, onClose, onEventReady, bookmarkController }) => {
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

  const isLoading =
    isLoadingEvent ||
    isLoadingOccurrence ||
    isLoadingShared ||
    isFetchingEvent ||
    isFetchingOccurrence ||
    isFetchingShared;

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

  useEffect(() => {
    if (!event || isLoading || !ev) return;
    const key = ev.occurrenceId ?? ev.eventId ?? ev.id;
    if (key == null || readyKeyRef.current === key) return;
    readyKeyRef.current = key;
    onEventReady?.(ev);
  }, [event, isLoading, ev, onEventReady]);

  if (!event) return null;

  const resolvedEventId = actualEventId || eventId;

  return (
    <Modal
      key={eventId}
      open={!!event}
      onClose={onClose}
      showCloseButton={false}
      className="max-w-4xl w-full p-0 overflow-hidden h-[92vh] sm:h-auto sm:max-h-[88vh] flex flex-col bg-white dark:bg-[#1A1A1A] rounded-none md:rounded-2xl md:border md:border-gray-200 dark:md:border-zinc-800"
      bodyClassName="flex-1 flex flex-col min-h-0 overflow-hidden p-0 m-0"
    >
      {isLoading ? (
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
            text={cal.loadingDetails || "Loading details..."}
          />
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col bg-white dark:bg-[#1A1A1A]">
          <EventDetailHeaderSlot
            ev={ev}
            onClose={onClose}
            onBack={
              overrideEvent ? () => setOverrideEvent(null) : undefined
            }
            t={t}
            resolvedEventId={resolvedEventId}
            bookmarkController={bookmarkController}
          />

          <EventDetailBody
            ev={ev}
            event={currentEvent}
            isLoading={isLoading}
            onSelectOccurrence={(sub) => {
              setOverrideEvent({
                eventId: actualEventId || eventId,
                occurrenceId: sub.id,
                ...sub,
              });
            }}
          />

          {!(!occurrenceId && ev?.isRecurringGroup) && (
            <EventDetailFooter
              eventId={actualEventId || eventId}
              event={ev}
              hideShare={true}
              onClose={onClose}
              onEdit={() => {
                navigate(`/workspace/events/create`, {
                  state: { editEvent: ev },
                });
                onClose();
              }}
            />
          )}
        </div>
      )}
    </Modal>
  );
};

export default EventDetailModal;

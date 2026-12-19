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
  // const headerColor = ev.color || "#B91264"


  return (
    <Modal
      key={eventId}
      open={!!event}
      onClose={onClose}
      showCloseButton={false}
      className="flex flex-col p-0 !max-w-[700px] w-full bg-primaryBg dark:bg-[#0F0F0F] rounded-none min-[426px]:rounded-[24px] overflow-visible max-[425px]:h-full"
      bodyClassName="flex-1 flex flex-col min-h-0"
    >
      <div className="relative flex flex-col w-full bg-white dark:bg-[#1A1A1A] rounded-none min-[426px]:rounded-[24px] flex-1 min-h-0 min-[426px]:max-h-[90vh]">
        {/* Floating close button */}
        <button
          onClick={onClose}
          className="hidden min-[426px]:block absolute -top-5 -right-5 bg-[#B81919] text-white p-2 rounded-full shadow-[0_4px_10px_rgba(0,0,0,0.3)] z-50 hover:bg-red-800 transition-colors border-[4px] border-white dark:border-[#1A1A1A]"
        >
          <X size={26} strokeWidth={4} />
        </button>

        {isLoading ? (
          <LoadingSpinner
            className="flex-1 flex flex-col items-center justify-center p-10 min-h-[300px]"
            text={cal.loadingDetails || "Loading details..."}
          />
        ) : (
          <div className="flex flex-1 min-h-0 flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              <div
                className={
                  !occurrenceId && ev?.isRecurringGroup
                    ? "min-[426px]:rounded-b-[24px]"
                    : ""
                }
              >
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
              </div>
            </div>

            {!(!occurrenceId && ev?.isRecurringGroup) && (
              <div className="shrink-0 bg-white dark:bg-[#1A1A1A] min-[426px]:rounded-b-[24px]">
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
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default EventDetailModal;

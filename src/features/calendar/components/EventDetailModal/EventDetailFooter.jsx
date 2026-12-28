import React, { useState } from "react";
import { Trash2, Pencil, Users, Bookmark } from "lucide-react";
import dayjs from "dayjs";
import SharePopover from "./SharePopover";
import useEventDelete from "../../hooks/useEventDelete";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  useRegisterForEventMutation,
  useCancelRegistrationMutation,
} from "@/store/api/eventsApi";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthModal } from "@/shared/context/AuthModalContext";
import RegistrationsModal from "../workspace-events/RegistrationsModal";
import PillButton from "@/shared/components/ui/buttons/PillButton";
import { getIsCreator } from "../../utils/eventPermissions";

const EventDetailFooter = ({
  eventId,
  event,
  onClose,
  onEdit,
  onActionComplete,
  hideAdminControls = false,
  hideShare = false,
  isCreatorOverride,
  bookmarkController,
  source = "discovery",
  isSaved: isSavedProp,
}) => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { openAuthModal } = useAuthModal();
  const { t } = useLanguage();
  const cal = t.calendar || {};
  const discovery = cal.discovery || {};
  const [showParticipants, setShowParticipants] = useState(false);

  const isCreator = getIsCreator(user, event, isCreatorOverride);

  const rawRegStatus = event?.registrationStatus;
  const isRegistered =
    event?.isRegistered !== undefined
      ? Boolean(event.isRegistered)
      : rawRegStatus === "CONFIRMED" || rawRegStatus === "WAITLISTED";
  const registrationStatus =
    rawRegStatus ?? (isRegistered ? "CONFIRMED" : null);
  const isWaitlisted = registrationStatus === "WAITLISTED";
  const waitlistPosition = event?.waitlistPosition;

  const resolvedEventId = eventId ?? event?.eventId ?? event?.id;
  const resolvedIsSaved = bookmarkController?.getIsSaved
    ? Boolean(bookmarkController.getIsSaved(event, isSavedProp))
    : typeof isSavedProp === "boolean"
      ? isSavedProp
      : Boolean(event?.isSaved);
  const isBookmarkPending =
    bookmarkController?.isBookmarkPending && resolvedEventId
      ? Boolean(bookmarkController.isBookmarkPending(resolvedEventId))
      : false;
  const showBookmarkToggle =
    !isCreator &&
    typeof bookmarkController?.toggleBookmark === "function" &&
    event?.isDraft !== true &&
    Boolean(resolvedEventId);
  const showSavedUnregisteredBadge =
    !isCreator && resolvedIsSaved && !isRegistered && event?.isDraft !== true;
  const bookmarkLabel = resolvedIsSaved
    ? discovery.unsaveEvent || cal.workspaceBookmarkRemove || "Bỏ lưu sự kiện"
    : discovery.saveEvent || cal.workspaceBookmarkAdd || "Lưu sự kiện";
  const isPast = event?.endTime
    ? dayjs(event.endTime).isBefore(dayjs())
    : event?.startTime
      ? dayjs(event.startTime).isBefore(dayjs())
      : false;

  const { confirmDelete, setConfirmDelete, isDeleting, handleDelete } =
    useEventDelete(eventId, event?.occurrenceId, onClose, onActionComplete);

  const [registerForEvent, { isLoading: isRegistering }] =
    useRegisterForEventMutation();
  const [cancelRegistration, { isLoading: isCancelling }] =
    useCancelRegistrationMutation();

  const isProcessing = isRegistering || isCancelling;

  const handleRegister = async () => {
    if (!user || !user.accountId) {
      if (location.pathname.includes("/events/shared/")) {
        navigate("/", {
          replace: true,
          state: {
            requireLogin: true,
            redirectTo: location.pathname + location.search,
          },
        });
      } else {
        openAuthModal("login", location.pathname + location.search);
      }
      return;
    }

    if (isRegistered) {
      try {
        const body = {
          eventId,
          cancellationReason: "User cancelled",
          ...(event?.occurrenceId
            ? { occurrenceId: event.occurrenceId }
            : {}),
          ...(event?.isRecurring &&
          event?.originalStartTime &&
          !event?.occurrenceId
            ? { registrationDate: event.originalStartTime }
            : {}),
        };
        await cancelRegistration(body).unwrap();
        if (onActionComplete) onActionComplete("cancel", "success");
      } catch (err) {
        console.error("Cancel registration failed:", err);
        if (onActionComplete) onActionComplete("cancel", "error");
      }
      return;
    }

    try {
      const occurrenceId = event?.occurrenceId;

      let body = { eventId };
      if (occurrenceId) {
        body = { eventId, occurrenceId, registrationType: "SINGLE_OCCURRENCE" };
      } else if (event?.isRecurring) {
        body = { eventId, registrationType: "ENTIRE_SERIES" };
      }

      if (event?.token) {
        body.sharedLinkToken = event.token;
      }

      await registerForEvent(body).unwrap();
      if (onActionComplete) onActionComplete("register", "success");
    } catch (err) {
      console.error("Registration failed:", err);
      if (onActionComplete) onActionComplete("register", "error");
    }
  };

  const resolvedOccurrenceId =
    event?.occurrenceId ?? event?.subOccurrences?.[0]?.id;

  return (
    <>
      <div
        data-source={source}
        className="shrink-0 border-t border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1A1A1A] px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
      >
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2 w-full">
            {event?.isRecurring && event?.occurrenceId ? (
              <>
                <PillButton
                  onClick={() => handleDelete("occurrence")}
                  loading={isDeleting}
                  loadingText={cal.deleting || "Đang xóa..."}
                  bgColor="#dc2626"
                  className="flex-1 min-w-[max-content] min-h-[44px] sm:min-h-[40px]"
                >
                  {cal.deleteThisOccurrence || "Chỉ xóa buổi này"}
                </PillButton>
                <PillButton
                  onClick={() => handleDelete("series")}
                  loading={isDeleting}
                  loadingText={cal.deleting || "Đang xóa..."}
                  bgColor="#991b1b"
                  className="flex-1 min-w-[max-content] min-h-[44px] sm:min-h-[40px]"
                >
                  {cal.deleteEntireSeries || "Xóa toàn bộ chuỗi"}
                </PillButton>
              </>
            ) : (
              <PillButton
                onClick={() => handleDelete("series")}
                loading={isDeleting}
                loadingText={cal.deleting || "Đang xóa..."}
                bgColor="#dc2626"
                className="flex-1 min-h-[44px] sm:min-h-[40px]"
              >
                {cal.confirm || "Xác nhận?"}
              </PillButton>
            )}
            <PillButton
              onClick={() => setConfirmDelete(false)}
              variant="secondary"
              className="flex-1 min-w-[80px] min-h-[44px] sm:min-h-[40px]"
            >
              {cal.cancel || "Hủy"}
            </PillButton>
          </div>
        ) : (
          <>
            {isCreator ? (
              !hideAdminControls && (
                <PillButton
                  onClick={() => setShowParticipants(true)}
                  startIcon={<Users size={18} aria-hidden="true" />}
                  bgColor="var(--cath-primary)"
                  className="w-full sm:flex-1 min-h-[44px] sm:min-h-[40px]"
                >
                  {cal.viewParticipants || "Xem danh sách người đăng ký"}
                </PillButton>
              )
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:flex-1 min-w-0">
                {showSavedUnregisteredBadge && (
                  <span
                    data-testid="saved-unregistered-badge"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 shrink-0 self-start sm:self-center whitespace-nowrap"
                  >
                    <Bookmark size={14} className="fill-current shrink-0" aria-hidden="true" />
                    <span>{cal.workspaceStatusSavedUnregistered || "Đã lưu (chưa đăng ký)"}</span>
                  </span>
                )}
                <PillButton
                  onClick={handleRegister}
                  disabled={isPast}
                  loading={isProcessing}
                  loadingText={cal.processing || "Đang xử lý..."}
                  bgColor={
                    isPast ? "#d1d5db" : isRegistered ? undefined : "#06AA3B"
                  }
                  className={`w-full sm:flex-1 min-h-[44px] sm:min-h-[40px] ${
                    !isPast && isRegistered ? "bg-cath-red-700 rounded-full" : ""
                  } ${isPast ? "cursor-not-allowed opacity-80" : ""}`}
                >
                  {isPast
                    ? isRegistered
                      ? cal.attended || "Đã tham gia"
                      : cal.ended || "Đã kết thúc"
                    : isWaitlisted
                      ? (cal.waitlisted || "Danh sách chờ (#{position})").replace(
                          "{position}",
                          waitlistPosition ?? "",
                        )
                      : isRegistered
                        ? cal.registered || "Đã đăng ký"
                        : cal.register || "Đăng ký"}
                </PillButton>
              </div>
            )}

            {((isCreator && !hideAdminControls) || showBookmarkToggle || !hideShare) && (
              <div className="flex items-center justify-end gap-2 shrink-0">
                {isCreator && !hideAdminControls && (
                  <>
                    <button
                      type="button"
                      onClick={onEdit}
                      disabled={isPast}
                      aria-label={cal.workspaceEditEvent || "Chỉnh sửa sự kiện"}
                      title={
                        isPast
                          ? "Không thể sửa sự kiện đã qua"
                          : cal.workspaceEditEvent || "Chỉnh sửa"
                      }
                      className={`transition-colors shrink-0 flex items-center justify-center rounded-full min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] ${
                        isPast
                          ? "bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-600 cursor-not-allowed"
                          : "bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-800 dark:text-neutral-200"
                      }`}
                    >
                      <Pencil size={18} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      aria-label={cal.workspaceDeleteEvent || "Xóa sự kiện"}
                      title={cal.workspaceDeleteEvent || "Xóa"}
                      className="bg-gray-100 hover:bg-red-50 hover:text-[var(--cath-red-accessible)] dark:bg-zinc-800 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors shrink-0 flex items-center justify-center rounded-full min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] text-gray-800 dark:text-neutral-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)]"
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </>
                )}

                {showBookmarkToggle && (
                  <button
                    type="button"
                    onClick={() => bookmarkController.toggleBookmark(event, resolvedIsSaved)}
                    disabled={isBookmarkPending}
                    aria-pressed={resolvedIsSaved}
                    aria-label={bookmarkLabel}
                    title={bookmarkLabel}
                    className={`transition-colors shrink-0 flex items-center justify-center rounded-full min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-red-accessible)] disabled:cursor-wait disabled:opacity-60 ${
                      resolvedIsSaved
                        ? "bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/60"
                        : "bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-800 dark:text-neutral-200"
                    }`}
                  >
                    <Bookmark
                      size={18}
                      aria-hidden="true"
                      fill={resolvedIsSaved ? "currentColor" : "none"}
                    />
                  </button>
                )}

                {!hideShare && (
                  <SharePopover
                    eventId={eventId}
                    occurrenceId={event?.occurrenceId}
                    visibilityScope={event?.visibilityScope}
                    isCreator={isCreator}
                    languageCommunity={event?.languageCommunity}
                  />
                )}
              </div>
            )}
          </>
        )}
      </div>

      {showParticipants && (
        <RegistrationsModal
          occurrenceId={resolvedOccurrenceId}
          eventTitle={event?.title}
          onClose={() => setShowParticipants(false)}
          cal={cal}
        />
      )}
    </>
  );
};

export default EventDetailFooter;

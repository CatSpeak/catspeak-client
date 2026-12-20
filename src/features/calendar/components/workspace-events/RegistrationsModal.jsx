import React, { memo, useState } from "react";
import { Users } from "lucide-react";
import Modal from "@/shared/components/ui/Modal";
import { useGetOccurrenceRegistrationsQuery } from "@/store/api/eventsApi";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import { useLanguage } from "@/shared/context/LanguageContext";

const RegistrationsModal = memo(function RegistrationsModal({
  occurrenceId,
  eventTitle,
  onClose,
  cal,
}) {
  const { t } = useLanguage();
  const resolvedCal = cal || t?.calendar || {};
  const [failedAvatarUrls, setFailedAvatarUrls] = useState(() => new Set());
  const { data, isLoading, isFetching } = useGetOccurrenceRegistrationsQuery(
    occurrenceId,
    {
      skip: !occurrenceId,
    },
  );

  const registrants = data?.registers || [];
  const totalCount = data?.totalCount ?? registrants.length;
  const countLabel =
    totalCount === 1
      ? (resolvedCal.workspaceRegistrant || "Người đăng ký").toLowerCase()
      : resolvedCal.workspaceRegistrants || "người đăng ký";

  return (
    <Modal
      open={!!occurrenceId}
      onClose={onClose}
      className="w-[92vw] sm:w-full max-w-md rounded-2xl bg-white dark:bg-[#1A1A1A] shadow-xl border border-gray-200 dark:border-zinc-800 flex flex-col overflow-hidden h-[82vh] sm:h-auto sm:max-h-[82vh]"
      headerClassName="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-zinc-800 shrink-0"
      bodyClassName="overflow-y-auto flex-1 p-5 min-h-[200px]"
      title={
        <div className="min-w-0 space-y-1.5">
          <div className="text-base font-bold text-gray-900 dark:text-white leading-snug break-words">
            <span>
              {resolvedCal.workspaceRegistrationsModal || "Danh sách đăng ký cho"}
            </span>
            {eventTitle ? (
              <>
                {" "}
                <span className="text-[var(--cath-red-accessible)] dark:text-red-400">
                  {eventTitle}
                </span>
              </>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--cath-primary)]/10 dark:bg-red-950/40 text-[var(--cath-red-accessible)] dark:text-red-400 border border-[var(--cath-primary)]/15 dark:border-red-900/40">
              <Users size={12} aria-hidden="true" />
              {totalCount} {countLabel}
            </span>
          </div>
        </div>
      }
    >
      {isLoading || (isFetching && registrants.length === 0) ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 animate-pulse py-1.5">
              <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-[#272727] shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 bg-gray-200 dark:bg-[#272727] rounded w-36" />
                <div className="h-2.5 bg-gray-100 dark:bg-[#242424] rounded w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : registrants.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <Users
            size={36}
            className="text-gray-300 dark:text-neutral-600 mb-2"
            aria-hidden="true"
          />
          <p className="text-sm text-gray-500 dark:text-neutral-400">
            {resolvedCal.workspaceNoRegistrations ||
              resolvedCal.noParticipants ||
              "Chưa có người đăng ký"}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {registrants.map((r, idx) => {
            const safeAvatarUrl = getSafeMediaUrl(r.avatarImageUrl || r.avatarUrl);
            const hasAvatarError =
              Boolean(safeAvatarUrl) && failedAvatarUrls.has(safeAvatarUrl);
            const displayName =
              r.fullName ||
              r.username ||
              resolvedCal.unknownUser ||
              "Người dùng ẩn danh";
            const initial = (r.fullName || r.username || "?")[0].toUpperCase();

            return (
              <li
                key={r.accountId || idx}
                className="flex items-center gap-3 py-2 px-3 rounded-xl hover:bg-gray-50 dark:hover:bg-[#272727] transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-[var(--cath-primary)]/10 dark:bg-red-950/40 flex items-center justify-center shrink-0 overflow-hidden">
                  {safeAvatarUrl && !hasAvatarError ? (
                    <img
                      src={safeAvatarUrl}
                      alt={displayName}
                      onError={() =>
                        setFailedAvatarUrls((prev) => {
                          if (prev.has(safeAvatarUrl)) return prev;
                          const next = new Set(prev);
                          next.add(safeAvatarUrl);
                          return next;
                        })
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-sm font-bold text-[var(--cath-red-accessible)] dark:text-red-400">
                      {initial}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                    {displayName}
                  </p>
                  {r.username && (
                    <p className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                      @{r.username}
                    </p>
                  )}
                  {r.email && (
                    <p className="text-xs text-gray-400 dark:text-neutral-500 truncate">
                      {r.email}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
});

export default RegistrationsModal;

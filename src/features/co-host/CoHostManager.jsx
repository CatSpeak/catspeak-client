import React from "react"
import { Crown, UserPlus } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Avatar from "@/shared/components/ui/Avatar"
import { useCoHostManager } from "./useCoHostManager"
import CoHostModals from "./CoHostModals"

/**
 * Reusable co-host manager (ticket 01).
 */
const CoHostManager = ({
  roomId,
  roomName = "",
  roomType = "room",
  variant = "default",
  coHost,
  candidates = [],
  enableFriendSearch = false,
  excludeAccountIds = [],
  isTeacher = false,
  onAssign,
  onUpdate,
  onRevoke,
  isSaving = false,
  isRevoking = false,
  serverError = "",
}) => {
  const { t } = useLanguage()
  const coHostState = useCoHostManager({
    roomId,
    roomType,
    coHost,
    candidates,
    enableFriendSearch,
    excludeAccountIds,
    onAssign,
    onUpdate,
    onRevoke,
  })

  if (!isTeacher) return null

  const {
    hasCoHost,
    isPending,
    assignedName,
    assignedAvatar,
    assignedInitials,
    setModalOpen,
    setConfirmOpen,
  } = coHostState

  const buttonLabel = hasCoHost
    ? t.rooms?.coHost?.manage || "Manage co-host"
    : t.rooms?.coHost?.add || "Add co-host"
  const emptyLabel =
    roomType === "class"
      ? t.rooms?.coHost?.emptyClass || "No co-host assigned to this class yet"
      : t.rooms?.coHost?.emptyRoom || "No co-host assigned to this room yet"

  const modals = (
    <CoHostModals
      roomName={roomName}
      roomType={roomType}
      enableFriendSearch={enableFriendSearch}
      isSaving={isSaving}
      isRevoking={isRevoking}
      serverError={serverError}
      coHostState={coHostState}
    />
  )

  if (variant === "card") {
    return (
      <>
        <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-4">
            {hasCoHost ? (
              <>
                <Avatar
                  size={40}
                  src={assignedAvatar}
                  alt={assignedName || "Co-host"}
                  name={assignedName}
                  fallback={assignedInitials || <Crown aria-hidden="true" />}
                />
                <div className="min-w-0 leading-tight">
                  <p
                    className="truncate text-base font-bold text-gray-800 dark:text-neutral-100"
                    title={assignedName || undefined}
                  >
                    {assignedName ||
                      t.rooms?.assignedCoHost ||
                      "Co-host assigned"}
                  </p>
                  {assignedName && (
                    <p
                      className={`text-sm ${
                        isPending
                          ? "font-semibold text-amber-600 dark:text-amber-400"
                          : "font-medium text-secondary dark:text-[#AAAAAA]"
                      }`}
                    >
                      {isPending
                        ? t.courses?.createClass?.coHostPendingStatus ||
                          "Pending enrollment"
                        : "Co-host"}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-300 bg-gray-50 text-gray-500 dark:border-neutral-700 dark:bg-neutral-800/60 dark:text-neutral-400">
                  <UserPlus aria-hidden="true" />
                </span>
                <p className="truncate text-base font-medium text-gray-500 dark:text-neutral-400">
                  {t.rooms?.coHost?.emptyShort || emptyLabel}
                </p>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <PillButton variant="secondary" onClick={() => setModalOpen(true)}>
              {hasCoHost
                ? t.rooms?.coHost?.manageShort ||
                  t.rooms?.coHost?.manage ||
                  "Manage"
                : t.rooms?.coHost?.add || "Add co-host"}
            </PillButton>
            {hasCoHost && (
              <PillButton variant="ghost" onClick={() => setConfirmOpen(true)}>
                {t.rooms?.coHost?.remove || "Gỡ"}
              </PillButton>
            )}
          </div>
        </div>
        {modals}
      </>
    )
  }

  return (
    <>
      <div className="flex w-full flex-col gap-2">
        {isPending && (
          <p className="text-xs text-cath-red-700 dark:text-red-400">
            {t.courses?.createClass?.coHostPendingNotice ||
              "Co-host permissions activate after this person enrolls."}
          </p>
        )}
        {!hasCoHost && (
          <div className="w-full rounded-lg border border-dashed border-gray-300 dark:border-darkBorder bg-gray-50 dark:bg-neutral-800 px-3 py-2 text-xs font-medium text-gray-500 dark:text-neutral-400">
            {emptyLabel}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <PillButton
            variant="secondary"
            startIcon={hasCoHost ? <Crown size={16} /> : <UserPlus size={16} />}
            onClick={() => setModalOpen(true)}
          >
            {buttonLabel}
          </PillButton>
          {hasCoHost && (
            <PillButton variant="ghost" onClick={() => setConfirmOpen(true)}>
              {t.rooms?.coHost?.remove || "Gỡ"}
            </PillButton>
          )}
        </div>
      </div>
      {modals}
    </>
  )
}

export default CoHostManager

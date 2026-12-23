import React, { useMemo, useState, useEffect, useRef } from "react"
import {
  Crown,
  Search,
  X,
  ChevronDown,
  Users,
  ShieldCheck,
  Check,
  Sparkles,
  RefreshCw,
  Info,
  Mic,
  Video,
  VideoOff,
  MicOff,
  Volume2,
  VolumeX,
  UserX,
  UserCheck,
  Lock,
  Power,
  MonitorUp,
  MonitorOff,
  Sliders,
  Disc,
  CircleDot,
  Hand,
  Gavel,
  MessageSquareOff,
  AlertTriangle,
  Loader2,
  Bot,
} from "lucide-react"
import Modal from "@/shared/components/ui/Modal"
import Label from "@/shared/components/ui/Label"
import Popover from "@/shared/components/ui/Popover"
import MenuList from "@/shared/components/ui/MenuList"
import MenuItem from "@/shared/components/ui/MenuItem"
import TextInput from "@/shared/components/ui/inputs/TextInput"
import Checkbox from "@/shared/components/ui/inputs/Checkbox"
import Radio from "@/shared/components/ui/inputs/Radio"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  CO_HOST_GROUPS,
  CO_HOST_PERMISSION_LABELS,
  CO_HOST_PERMISSION_META,
  CO_HOST_PERMISSIONS,
  CO_HOST_ALL,
  CO_HOST_PRESETS,
  CO_HOST_PERMISSION_LABELS_ROOM,
  CO_HOST_PERMISSION_HELPERS_ROOM,
  CO_HOST_GROUP_TITLES_ROOM,
  CO_HOST_PRESET_ASSISTANT_LABEL_ROOM,
  CO_HOST_HEADER_SUBTITLE_ROOM,
  CO_HOST_NOTE_DESC_ROOM,
  isPermissionAllowedForRoomType,
} from "./constants"

/**
 * Icon mapping cho từng quyền hạn Co-host
 */
const PERMISSION_ICONS = {
  mic_toggle: Mic,
  camera_toggle: Video,
  mute_all: MicOff,
  allow_self_unmute: Volume2,
  allow_self_camera: Video,
  remove_student: UserX,
  admit_waiting: UserCheck,
  camera_off_all: VideoOff,
  block_all_mics: VolumeX,
  lower_all_hands: Hand,
  restrict_chat: MessageSquareOff,
  restrict_voice: MicOff,
  stop_member_share: MonitorOff,
  lock_class: Lock,
  end_class: Power,
  share_screen: MonitorUp,
  manage_student_share: Sliders,
  allow_member_recording: CircleDot,
  record: Disc,
  [CO_HOST_PERMISSIONS.AI_SUMMARY]: Bot,
}

/** Icon theo nhóm quyền */
const GROUP_ICONS = {
  student_management: Users,
  member_moderation: Gavel,
  room_security: ShieldCheck,
}

/** Key i18n tiêu đề nhóm cho phòng Custom (roomType="room") */
const GROUP_ROOM_TITLE_KEYS = {
  student_management: "groupStudentManagementRoom",
  member_moderation: "groupMemberModerationRoom",
  room_security: "groupRoomSecurity",
}

/**
 * Co-host Assignment Modal — Cải tiến chuẩn UI/UX Pro Max:
 * - Header nhận diện Co-host sang trọng kèm badge ngữ cảnh phòng học.
 * - Bước 1: Chọn người dùng tối ưu (Search tức thì, Empty state rõ ràng, Selected User Card).
 * - Bước 2: Bảng cấu hình quyền hạn trực quan với 1-Click Presets, Toggle nhóm và Icon ngữ nghĩa.
 * - Checkbox tùy biến chuẩn Accessibility (Touch target >= 44px, Focus indicator).
 * - Scope notice banner thích ứng tên phòng và đếm tổng quyền hạn.
 */

const getCandidateDisplayName = (c) => {
  if (!c || typeof c !== "object") return ""
  const name = typeof c.name === "string" ? c.name.trim() : ""
  if (name) return name
  const email = typeof c.email === "string" ? c.email.trim() : ""
  if (email) return email
  if (c.accountId != null && String(c.accountId).trim() !== "")
    return `Account ${String(c.accountId).trim()}`
  return ""
}

const getCandidateInitials = (c) => {
  const display = getCandidateDisplayName(c)
  if (!display) return "?"
  // Email không tên: lấy phần trước @ để làm initials cho dễ nhận diện.
  const base = display.includes("@") ? display.split("@")[0] : display
  return base.slice(0, 2).toUpperCase() || "?"
}

const CoHostModal = ({
  open,
  onClose,
  title,
  roomName = "",
  roomType = "room", // "room" | "class"
  candidates = [],
  isSearchingCandidates = false,
  allowOutOfRoom = false,
  initialAccountId = null,
  initialPermissions = [],
  confirmLabel,
  isSaving = false,
  serverError = "",
  onSubmit,
}) => {
  const { t } = useLanguage()
  const allowedGroups = useMemo(
    () =>
      CO_HOST_GROUPS.map((g) => {
        const allowedPermissions = g.permissions.filter((p) =>
          isPermissionAllowedForRoomType(p, roomType),
        )
        return {
          ...g,
          permissions: allowedPermissions,
          total: allowedPermissions.length,
        }
      }),
    [roomType],
  )
  const allowedPermissionCodes = useMemo(
    () => allowedGroups.flatMap((g) => g.permissions),
    [allowedGroups],
  )
  const defaultTitle = t.rooms?.coHost?.assignCoHost || "Phân công Co-host"
  const defaultConfirm = t.rooms?.coHost?.assignCoHost || "Phân công Co-host"
  const modalTitle = title || defaultTitle
  const submitLabel = confirmLabel || defaultConfirm

  const [query, setQuery] = useState("")
  const [listOpen, setListOpen] = useState(false)
  const [selectedId, setSelectedId] = useState(initialAccountId)
  const [permissions, setPermissions] = useState(initialPermissions || [])
  const searchInputRef = useRef(null)

  // Reset form mỗi lần mở modal (render-time adjustment thay vì effect,
  // để trạng thái luôn đồng bộ với co-host hiện tại khi mở lại).
  const [prevOpenKey, setPrevOpenKey] = useState(null)
  const openKey = open
    ? `${initialAccountId ?? "none"}:${[...(initialPermissions || [])].sort((a, b) => String(a).localeCompare(String(b))).join(",")}`
    : null
  if (open && prevOpenKey !== openKey) {
    setPrevOpenKey(openKey)
    setQuery("")
    setListOpen(false)
    setSelectedId(initialAccountId)
    setPermissions(
      (initialPermissions || []).filter((p) =>
        isPermissionAllowedForRoomType(p, roomType),
      ),
    )
  }
  if (!open && prevOpenKey !== null) {
    setPrevOpenKey(null)
  }
  // Strip permissions that are not allowed for the current room type
  // (e.g. `ai_summary` is custom-room only and must never apply to classes).
  const hasDisallowedPermission = permissions.some(
    (p) => !isPermissionAllowedForRoomType(p, roomType),
  )
  if (open && hasDisallowedPermission) {
    setPermissions((prev) =>
      prev.filter((p) => isPermissionAllowedForRoomType(p, roomType)),
    )
  }

  // Tự động focus vào ô tìm kiếm khi mở danh sách mà chưa chọn ai
  useEffect(() => {
    if (open && !selectedId && listOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [open, selectedId, listOpen])

  const selectedUser = useMemo(
    () => candidates.find((c) => String(c.accountId) === String(selectedId)),
    [candidates, selectedId],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return candidates
    return candidates.filter((c) =>
      `${getCandidateDisplayName(c)} ${c.email || ""} ${c.accountId ?? ""}`
        .toLowerCase()
        .includes(q),
    )
  }, [candidates, query])

  const togglePerm = (code) => {
    if (!isPermissionAllowedForRoomType(code, roomType)) return
    setPermissions((prev) =>
      prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code],
    )
  }

  const baselineKey = useMemo(
    () =>
      JSON.stringify({
        id: initialAccountId,
        perms: [...(initialPermissions || [])]
          .filter((p) => isPermissionAllowedForRoomType(p, roomType))
          .sort((a, b) => String(a).localeCompare(String(b))),
      }),
    [initialAccountId, initialPermissions, roomType],
  )
  const currentKey = useMemo(
    () =>
      JSON.stringify({
        id: selectedId,
        perms: [...permissions].sort((a, b) =>
          String(a).localeCompare(String(b)),
        ),
      }),
    [selectedId, permissions],
  )
  const isDirty = baselineKey !== currentKey
  const canSubmit =
    selectedId != null && permissions.length > 0 && isDirty && !isSaving

  const counts = useMemo(() => {
    const selected = new Set(permissions)
    const out = {}
    for (const group of allowedGroups) {
      out[group.id] = group.permissions.filter((p) => selected.has(p)).length
    }
    return out
  }, [allowedGroups, permissions])

  // Ticket 02: dynamic "x/20" — the denominator follows the allowed catalog size.
  const permissionCountLabel = (
    t.rooms?.coHost?.permissionsCount || "{count}/{total} quyền"
  )
    .replace("{count}", String(permissions.length))
    .replace("{total}", String(allowedPermissionCodes.length))

  // Smart Presets
  const applyPreset = (presetKey) => {
    const presetList = CO_HOST_PRESETS[presetKey] || []
    setPermissions(
      presetList.filter((p) => isPermissionAllowedForRoomType(p, roomType)),
    )
  }

  const allowedAssistantPreset = useMemo(
    () =>
      CO_HOST_PRESETS.ASSISTANT.filter((p) =>
        isPermissionAllowedForRoomType(p, roomType),
      ),
    [roomType],
  )

  const isAssistantPreset = useMemo(() => {
    const assistantSet = new Set(allowedAssistantPreset)
    return (
      permissions.length === allowedAssistantPreset.length &&
      permissions.every((p) => assistantSet.has(p))
    )
  }, [permissions, allowedAssistantPreset])

  const isAllPreset =
    permissions.length === allowedPermissionCodes.length &&
    allowedPermissionCodes.every((p) => permissions.includes(p))

  // Toggle toàn bộ quyền theo từng nhóm
  const handleToggleGroup = (group) => {
    const groupPerms = group.permissions
    const allSelectedInGroup = groupPerms.every((p) => permissions.includes(p))

    if (allSelectedInGroup) {
      setPermissions((prev) => prev.filter((p) => !groupPerms.includes(p)))
    } else {
      setPermissions((prev) => Array.from(new Set([...prev, ...groupPerms])))
    }
  }

  const handleSelect = (id) => {
    setSelectedId(id)
    setListOpen(false)
    setQuery("")
  }

  const handleClearUser = () => {
    setSelectedId(null)
    setQuery("")
    setListOpen(true)
  }

  // Helper giải thích lý do khi nút bị disable
  const validationHint = useMemo(() => {
    if (isSaving) return ""
    if (selectedId == null) {
      return (
        t.rooms?.coHost?.hintNoUser ||
        "Vui lòng chọn người dùng được phân công Co-host."
      )
    }
    if (permissions.length === 0) {
      return (
        t.rooms?.coHost?.hintNoPerms ||
        "Vui lòng chọn ít nhất 1 quyền hạn cho Co-host."
      )
    }
    if (!isDirty) {
      return (
        t.rooms?.coHost?.hintNoChange ||
        "Chưa có thay đổi nào so với quyền hạn hiện tại."
      )
    }
    return ""
  }, [selectedId, permissions.length, isDirty, isSaving, t])

  const permissionRowClassName =
    "min-h-14 w-full flex items-center gap-1 px-1 rounded first:rounded-t-xl last:rounded-b-xl bg-[#F5F5F7] hover:bg-[#F2F2F2] dark:bg-[#272727] dark:hover:bg-[#3D3D3D] text-left text-base text-gray-800 dark:text-neutral-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cath-red-700/40"

  return (
    <Modal
      open={open}
      onClose={onClose}
      showCloseButton={false}
      className="md:max-w-xl"
      headerClassName="shrink-0 p-4"
      title={
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white truncate">
          {modalTitle}
        </h2>
      }
      bodyClassName="px-4 flex min-h-0 flex-col gap-4 flex-1 overflow-y-auto md:max-h-[75vh]"
      footerClassName="grid shrink-0 grid-cols-2 gap-2 p-4 md:flex md:justify-end"
      footer={
        <>
          <PillButton variant="secondary" onClick={onClose} disabled={isSaving}>
            {t.rooms?.coHost?.cancel || "Hủy"}
          </PillButton>
          <PillButton
            onClick={() =>
              onSubmit?.({ coHostAccountId: selectedId, permissions })
            }
            disabled={!canSubmit}
            title={validationHint || undefined}
            loading={isSaving}
            loadingText={t.rooms?.coHost?.saving || "Đang lưu..."}
            innerClassName="max-md:whitespace-normal"
          >
            {submitLabel}
          </PillButton>
        </>
      }
    >
      {roomName && <p className="text-sm text-secondary">{roomName}</p>}

      {/* ──────────────── NGƯỜI DÙNG ĐẢM NHIỆM ──────────────── */}
      <div className="flex flex-col gap-1">
        <Label as="p" required>
          {t.rooms?.coHost?.userSectionTitle || "Người dùng đảm nhiệm"}
        </Label>

        <Popover
          isOpen={candidates.length > 0 && listOpen}
          onOpenChange={(next) => {
            if (candidates.length > 0) setListOpen(next)
          }}
          placement="bottom-left"
          triggerClassName="w-full"
          className="w-full"
          matchTriggerWidth
          offset={6}
          trigger={
            <TextInput
              ref={searchInputRef}
              disabled={candidates.length === 0}
              value={
                listOpen || !selectedUser
                  ? query
                  : getCandidateDisplayName(selectedUser)
              }
              onChange={(e) => {
                setQuery(e.target.value)
                if (!listOpen) setListOpen(true)
              }}
              leftContent={
                <span
                  className="w-12 h-12 flex items-center justify-center shrink-0 text-gray-600 dark:text-gray-300"
                  aria-hidden="true"
                >
                  <Search />
                </span>
              }
              variant="rounded"
              placeholder={
                candidates.length === 0
                  ? allowOutOfRoom
                    ? t.rooms?.coHost?.noCandidatesRoomTitle ||
                      "Chưa có ai để chọn"
                    : t.rooms?.coHost?.noCandidatesTitle ||
                      "Chưa có thành viên khả dụng trong phòng"
                  : selectedUser
                    ? getCandidateDisplayName(selectedUser)
                    : t.rooms?.coHost?.searchPlaceholder ||
                      "Tìm kiếm theo tên hoặc email thành viên..."
              }
              rightContent={
                <div className="flex items-center shrink-0">
                  {(query || selectedUser) && (
                    <IconButton
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleClearUser()
                      }}
                      aria-label={
                        t.rooms?.coHost?.removeUser || "Gỡ người dùng này"
                      }
                    >
                      <X />
                    </IconButton>
                  )}
                  <span
                    className="w-12 h-12 flex items-center justify-center shrink-0 text-gray-600 dark:text-gray-300"
                    aria-hidden="true"
                  >
                    <ChevronDown
                      className={`transition-transform duration-200 ${listOpen ? "rotate-180" : ""}`}
                    />
                  </span>
                </div>
              }
            />
          }
          content={
            <MenuList className="!w-full !max-w-none max-h-56 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200">
              {isSearchingCandidates ? (
                <div className="px-4 py-4 flex items-center justify-center gap-2 text-xs text-gray-400">
                  <Loader2
                    className="animate-spin shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t.common?.loading || "Đang tìm kiếm..."}</span>
                </div>
              ) : filtered.length === 0 ? (
                <div className="px-4 py-4 text-xs text-gray-400 text-center">
                  {t.rooms?.coHost?.noUserFound ||
                    "Không tìm thấy thành viên nào phù hợp."}
                </div>
              ) : (
                filtered.map((c, idx) => (
                  <MenuItem
                    key={c.accountId}
                    isFirst={idx === 0}
                    isLast={idx === filtered.length - 1}
                    isSelected={String(c.accountId) === String(selectedId)}
                    onClick={() => handleSelect(c.accountId)}
                    label={
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-10 w-10 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-[#272727] dark:to-[#3D3D3D] text-gray-700 dark:text-neutral-200 text-xs font-bold flex items-center justify-center shrink-0 border border-gray-200 dark:border-[#3F3F3F]">
                          {getCandidateInitials(c)}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-base font-medium dark:text-white">
                            {getCandidateDisplayName(c)}
                          </span>
                          {c.email && (
                            <span className="block truncate text-sm text-secondary">
                              {c.email}
                            </span>
                          )}
                        </div>
                      </div>
                    }
                    rightContent={
                      c.badge ? (
                        <span className="text-xs text-secondary shrink-0">
                          {c.badge}
                        </span>
                      ) : null
                    }
                  />
                ))
              )}
            </MenuList>
          }
        />
      </div>

      {/* ──────────────── THIẾT LẬP QUYỀN HẠN ──────────────── */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Label as="p" required>
            {t.rooms?.coHost?.permissionSectionTitle || "Thiết lập quyền hạn"}{" "}
            <span className="text-secondary font-normal">
              ({permissionCountLabel})
            </span>
          </Label>

          <div className="flex flex-col gap-1">
            <button
              type="button"
              aria-pressed={isAssistantPreset}
              onClick={() => applyPreset("ASSISTANT")}
              className={permissionRowClassName}
            >
              <Radio
                withWrapper
                checked={isAssistantPreset}
                aria-hidden="true"
                className="pointer-events-none"
              />
              <span>
                {roomType === "class"
                  ? t.rooms?.coHost?.presetAssistant || "Gói Trợ giảng"
                  : t.rooms?.coHost?.presetAssistantRoom ||
                    t.rooms?.coHost?.presetAssistant ||
                    CO_HOST_PRESET_ASSISTANT_LABEL_ROOM}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={isAllPreset}
              onClick={() => applyPreset("ALL")}
              className={permissionRowClassName}
            >
              <Radio
                withWrapper
                checked={isAllPreset}
                aria-hidden="true"
                className="pointer-events-none"
              />
              <span>{t.rooms?.coHost?.selectAll || "Chọn tất cả"}</span>
            </button>
          </div>

          <PillButton
            type="button"
            variant="ghost"
            size="sm"
            className="self-start"
            disabled={permissions.length === 0}
            onClick={() => applyPreset("CLEAR")}
          >
            {t.rooms?.coHost?.deselectAll || "Bỏ chọn"}
          </PillButton>
        </div>

        <div className="flex flex-col gap-4">
          {allowedGroups.map((g) => {
            const groupCount = counts[g.id] ?? 0
            const isFullGroup = groupCount === g.total
            // Room (Custom) uses member/room copy, Class keeps student/class copy.
            const groupTitle =
              (roomType === "room"
                ? t.rooms?.coHost?.[GROUP_ROOM_TITLE_KEYS[g.id]] ||
                  CO_HOST_GROUP_TITLES_ROOM[g.id]
                : null) ||
              t.rooms?.coHost?.groups?.[g.id] ||
              g.title

            return (
              <div key={g.id} className="flex flex-col gap-1">
                <Label as="p" id={`cohost-permissions-${g.id}`}>
                  {groupTitle}{" "}
                  <span className="text-secondary font-normal">
                    ({groupCount}/{g.total})
                  </span>
                </Label>

                <div
                  role="group"
                  aria-labelledby={`cohost-permissions-${g.id}`}
                  className="flex flex-col gap-1"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isFullGroup}
                    onClick={() => handleToggleGroup(g)}
                    className={permissionRowClassName}
                  >
                    <Checkbox
                      checked={isFullGroup}
                      withWrapper
                      as="div"
                      aria-hidden="true"
                      tabIndex={-1}
                      className="pointer-events-none"
                    />
                    {t.rooms?.coHost?.selectAll || "Chọn tất cả"}
                  </button>
                  {g.permissions.map((code) => {
                    const isChecked = permissions.includes(code)
                    const clarifiesUnmuting =
                      code === CO_HOST_PERMISSIONS.BLOCK_ALL_MICS ||
                      code === CO_HOST_PERMISSIONS.RESTRICT_VOICE
                    const helperText =
                      clarifiesUnmuting &&
                      (roomType === "room"
                        ? t.rooms?.coHost?.permissionHelpersRoom?.[code] ||
                          CO_HOST_PERMISSION_HELPERS_ROOM[code] ||
                          t.rooms?.coHost?.permissionHelpers?.[code] ||
                          CO_HOST_PERMISSION_META[code]?.helper
                        : t.rooms?.coHost?.permissionHelpers?.[code] ||
                          CO_HOST_PERMISSION_META[code]?.helper)

                    return (
                      <button
                        key={code}
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        onClick={() => togglePerm(code)}
                        className={permissionRowClassName}
                      >
                        <Checkbox
                          checked={isChecked}
                          withWrapper
                          as="div"
                          aria-hidden="true"
                          tabIndex={-1}
                          className="pointer-events-none"
                        />

                        <span className="min-w-0 py-1">
                          <span className="block">
                            {roomType === "room"
                              ? t.rooms?.coHost?.permissionsRoom?.[code] ||
                                CO_HOST_PERMISSION_LABELS_ROOM[code] ||
                                t.rooms?.coHost?.permissions?.[code] ||
                                CO_HOST_PERMISSION_LABELS[code]
                              : t.rooms?.coHost?.permissions?.[code] ||
                                CO_HOST_PERMISSION_LABELS[code]}
                          </span>
                          {helperText && (
                            <span className="block text-sm text-secondary leading-tight">
                              {helperText}
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {serverError && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2"
          >
            <AlertTriangle size={15} className="shrink-0 text-red-600" />
            <span>{serverError}</span>
          </div>
        )}
      </div>

      {/* Scope notice */}
      <p className="text-sm text-secondary">
        <span className="font-semibold text-gray-900 dark:text-white">
          {t.rooms?.coHost?.note || "Lưu ý:"}
        </span>{" "}
        {roomName
          ? (roomType === "class"
              ? t.rooms?.coHost?.scopeNoticeClass ||
                'Quyền của Co-host chỉ có hiệu lực trong lớp học "{name}".'
              : t.rooms?.coHost?.scopeNoticeRoom ||
                'Quyền của Co-host chỉ có hiệu lực trong phòng "{name}".'
            ).replace("{name}", roomName)
          : roomType === "class"
            ? t.rooms?.coHost?.noteDesc ||
              "Quyền của co-host chỉ áp dụng cho mỗi lớp học."
            : t.rooms?.coHost?.noteDescRoom ||
              CO_HOST_NOTE_DESC_ROOM ||
              "Quyền của co-host chỉ áp dụng cho mỗi phòng."}
      </p>
    </Modal>
  )
}

export default CoHostModal

import { useGetVouchersQuery } from "@/features/vouchers/api/vouchersApi"
import Dropdown from "@/shared/components/ui/Dropdown"
import InvititeDropdown from "@/shared/components/ui/InvititeDropdown"
import { useLanguage } from "@/shared/context/LanguageContext"
import { CO_HOST_PRESETS } from "@/features/co-host/constants"

const VOUCHER_STATUS_STYLES = {
  Active:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/40",
  PendingApproval:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-800/40",
  PendingDeposit:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/40",
  Draft:
    "bg-gray-100 text-gray-700 border-gray-200 dark:bg-[#272727] dark:text-neutral-300 dark:border-[#3F3F3F]",
}

const getVoucherStatusMeta = (status, cc = {}) => {
  const key = String(status || "").trim()
  const map = {
    Active: { label: cc.voucherStatusActive || "Đang hoạt động", tone: "Active" },
    PendingApproval: {
      label: cc.voucherStatusPendingApproval || "Chờ duyệt",
      tone: "PendingApproval",
    },
    PendingDeposit: {
      label: cc.voucherStatusPendingDeposit || "Chờ đặt cọc",
      tone: "PendingDeposit",
    },
    Draft: { label: cc.voucherStatusDraft || "Nháp", tone: "Draft" },
  }
  const meta = map[key] || {
    label: key || (cc.voucherStatusUnknown || "Không xác định"),
    tone: "Draft",
  }
  return {
    ...meta,
    needsDeposit: key === "Draft" || key === "PendingDeposit",
    className: VOUCHER_STATUS_STYLES[meta.tone] || VOUCHER_STATUS_STYLES.Draft,
  }
}

const buildVoucherOptions = (vouchers = [], cc = {}) => [
  { value: "", label: cc.noVoucher || "No voucher" },
  ...vouchers.map((voucher) => {
    const status = getVoucherStatusMeta(voucher.status, cc)
    return {
      value: voucher.id,
      label: `${voucher.code} — ${voucher.title} · ${status.label}`,
    }
  }),
]

export default function ClassCreationOptions({ state, setField }) {
  const { t } = useLanguage()
  const cc = t.courses?.createClass || {}
  const { currentData: data, isLoading, error, refetch } = useGetVouchersQuery(
    { page: 1, pageSize: 100, forClassCreation: true },
    { refetchOnMountOrArgChange: true },
  )
  // Show every teacher voucher the API returns (Active, PendingApproval,
  // PendingDeposit, Draft) — filtering to Draft hid usable vouchers.
  const vouchers = Array.isArray(data?.data) ? data.data : []
  const selectedVoucher = vouchers.find(
    (v) => String(v.id) === String(state.voucherId),
  )
  const selectedStatus = selectedVoucher
    ? getVoucherStatusMeta(selectedVoucher.status, cc)
    : null
  const labelStyle = "text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider"
  return (
    <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl p-4 border border-border dark:border-[#3F3F3F] flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className={labelStyle}>{cc.voucher || "Class voucher"}</label>
        <Dropdown value={state.voucherId} onChange={value => setField("voucherId", value)} loading={isLoading} dropdownClassName="w-full"
          options={buildVoucherOptions(vouchers, cc)} />
        {selectedVoucher && selectedStatus && (
          <div className="flex flex-col gap-1.5">
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${selectedStatus.className}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              {selectedStatus.label}
            </span>
            {selectedStatus.needsDeposit && (
              <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
                {cc.voucherDepositReminder ||
                  "Voucher này chưa hiển thị với học viên cho đến khi bạn hoàn tất đặt cọc và được duyệt."}
              </p>
            )}
          </div>
        )}
        {error && <button type="button" onClick={refetch} className="text-xs text-[#990011] dark:text-[#FF6B6B] text-left">{cc.retryVouchers || "Vouchers could not be loaded. Try again."}</button>}
      </div>
      <div className="flex flex-col gap-2">
        <label className={labelStyle}>{cc.creationInviteStudents || "Invite students"}</label>
        <InvititeDropdown mode="all" selectionMode="multiple" value={state.invitedAccountIds} onChange={value => setField("invitedAccountIds", value)} placeholder={cc.selectStudents || "Select students"} />
        {/* <p className="text-xs text-gray-500">{cc.creationInvitationNotice || "Invitations are sent after the class is created. Students still need to enroll."}</p> */}
      </div>
      <div className="flex flex-col gap-2">
        <label className={labelStyle}>{cc.coHost || "Co-host"}</label>
        <InvititeDropdown mode="all" selectionMode="single" value={state.coHostAccountId} onChange={value => setField("coHostAccountId", value)} placeholder={cc.selectCoHost || "Select one co-host"} />
        {/* <p className="text-xs text-gray-500">{cc.creationCoHostNotice || "Your co-host is invited now and gains the selected permissions after enrolling."}</p> */}
        {state.coHostAccountId && <>
          <label className={labelStyle}>{cc.creationCoHostPermissions || "Co-host permissions"}</label>
          <Dropdown value={state.coHostPermissions?.length === CO_HOST_PRESETS.ALL.length ? "all" : state.coHostPermissions?.length === CO_HOST_PRESETS.ASSISTANT.length ? "assistant" : "share"}
            dropdownClassName="w-full"
            onChange={value => setField("coHostPermissions", value === "all" ? [...CO_HOST_PRESETS.ALL] : value === "assistant" ? [...CO_HOST_PRESETS.ASSISTANT] : ["share_screen"])}
            options={[{ value: "share", label: cc.coHostShareScreen || "Screen sharing" }, { value: "assistant", label: cc.coHostAssistant || "Teaching assistant" }, { value: "all", label: cc.coHostFullPermissions || "All co-host permissions" }]} />
        </>}
        {state.coHostAccountId && <button type="button" className="text-xs text-[#990011] dark:text-[#FF6B6B] text-left" onClick={() => setField("coHostAccountId", "")}>{cc.clearCoHost || "Clear co-host"}</button>}
      </div>
    </div>
  )
}

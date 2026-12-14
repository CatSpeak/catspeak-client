import React, { useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { useLanguage } from "@/shared/context/LanguageContext"
import { Tabs, TabContent } from "@/shared/components/ui/navigation"
import PageTitle from "@/shared/components/ui/PageTitle"
import PaymentHistoryTab from "../components/PaymentHistoryTab"
import RefundHistoryTab from "../components/RefundHistoryTab"
import BillingRefundTriageBar from "../components/BillingRefundTriageBar"
import PayoutsTab from "../components/PayoutsTab"
import WalletTab from "../components/WalletTab"
import PlanUsageTab from "./PlanUsageTab"
import { Coins, Gauge, Receipt, RotateCcw, Wallet } from "lucide-react"
import useRoleOverride from "@/features/courses/components/RoleSwitcher"

const BASE_TABS = ["usage", "wallet", "payments", "refunds"]

const BillingPage = () => {
  const { t } = useLanguage()
  const hist = t.billing?.history || {}
  const refundT = t.billing?.refunds || {}
  const legacyRefundT = t.refunds || {}
  const refundTitle = refundT.tabTitle || legacyRefundT.title || ""
  const refundSubtitle =
    refundT.pageSubtitle || refundT.tabSubtitle || legacyRefundT.subtitle || ""
  const pu = t?.planUsage || {}
  const payoutsT = t.billing?.payouts || {}
  const walletT = t.billing?.wallet || {}
  const { isTeacher } = useRoleOverride()

  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get("tab")

  // ISS-61: payouts is teacher-only. A Student opening /billing?tab=payouts
  // falls back to "usage" and never mounts PayoutsTab (no history request).
  const validTabs = useMemo(
    () => (isTeacher ? [...BASE_TABS, "payouts"] : BASE_TABS),
    [isTeacher],
  )
  const activeTab = validTabs.includes(tabParam) ? tabParam : "usage"

  const handleTabChange = (nextTab) => {
    if (!validTabs.includes(nextTab)) return
    setSearchParams({ tab: nextTab })
  }

  const navTabs = useMemo(
    () => [
      {
        id: "usage",
        label: pu.tabUsage || "Hạn Ngạch & Sử Dụng",
        icon: Gauge,
      },
      {
        id: "wallet",
        label: walletT.tabTitle || "Ví tín dụng",
        icon: Coins,
      },
      {
        id: "payments",
        label: hist.title || "Lịch sử thanh toán",
        icon: Receipt,
      },
      {
        id: "refunds",
        label: refundTitle,
        icon: RotateCcw,
      },
      ...(isTeacher
        ? [
            {
              id: "payouts",
              label: payoutsT.tabTitle || "Doanh thu & Rút tiền",
              icon: Wallet,
            },
          ]
        : []),
    ],
    [hist.title, isTeacher, payoutsT.tabTitle, pu.tabUsage, refundTitle, walletT.tabTitle],
  )

  const getPageTitle = () => {
    switch (activeTab) {
      case "wallet":
        return walletT.pageTitle || "Ví tín dụng"
      case "payments":
        return hist.title || "Lịch sử thanh toán"
      case "refunds":
        return refundTitle
      case "payouts":
        return payoutsT.pageTitle || "Doanh thu & Rút tiền"
      case "usage":
      default:
        return pu.pageTitle || "Quản Lý Gói Dịch Vụ & Hạn Ngạch"
    }
  }

  const getPageSubtitle = () => {
    switch (activeTab) {
      case "wallet":
        return (
          walletT.pageSubtitle ||
          "Theo dõi số dư tín dụng trả trước, khuyến mãi và nạp ví bằng PayOS."
        )
      case "payments":
        return (
          hist.subtitle ||
          "Xem lại lịch sử các giao dịch và hóa đơn thanh toán của bạn."
        )
      case "refunds":
        return refundSubtitle
      case "payouts":
        return (
          payoutsT.pageSubtitle ||
          "Theo dõi lịch sử rút tiền và quản lý tài khoản ngân hàng nhận chi trả."
        )
      case "usage":
      default:
        return (
          pu.pageSubtitle ||
          "Theo dõi hạn ngạch sử dụng thực tế và quản lý gói dịch vụ của bạn."
        )
    }
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col gap-1 p-4">
        <PageTitle>{getPageTitle()}</PageTitle>
        <p className="text-gray-500 dark:text-neutral-400 text-sm">
          {getPageSubtitle()}
        </p>
      </div>

      {/* Refund destination / bank-correction triage */}
      <div className="px-4">
        <BillingRefundTriageBar />
      </div>

      {/* Tabs */}
      <Tabs
        tabs={navTabs}
        activeTab={activeTab}
        onChange={handleTabChange}
        fullWidth={false}
      />

      {/* Active Tab Content */}
      <div className="p-4 pb-24">
        <TabContent
          activeTab={activeTab}
          tabOrder={validTabs}
          className="w-full"
        >
          {activeTab === "usage" && <PlanUsageTab />}
          {activeTab === "wallet" && <WalletTab />}
          {activeTab === "payments" && <PaymentHistoryTab />}
          {activeTab === "refunds" && <RefundHistoryTab />}
          {activeTab === "payouts" && isTeacher && <PayoutsTab />}
        </TabContent>
      </div>
    </div>
  )
}

export default BillingPage

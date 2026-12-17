import React, { useState } from "react"
import { FileText, ShieldCheck, Wallet } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import useRoleOverride from "@/features/courses/components/RoleSwitcher"
import {
  useGetInstructorPayoutOverviewQuery,
  useGetInstructorPayoutItemsQuery,
} from "../api/payoutsApi"
import TeacherReadinessStrip from "./TeacherReadinessStrip"
import TeacherSettlementOverview from "./TeacherSettlementOverview"
import TeacherTaxProfilePanel from "./TeacherTaxProfilePanel"
import TeacherPitCertificatesPanel from "./TeacherPitCertificatesPanel"
import TeacherB2BInvoicesPanel from "./TeacherB2BInvoicesPanel"
import PayoutStatementDrawer from "./PayoutStatementDrawer"

const PayoutsTab = () => {
  const { t } = useLanguage()
  const { isTeacher } = useRoleOverride()
  const pt = t.billing?.payouts || {}
  const [activeTab, setActiveTab] = useState("payouts")
  const [itemsPage, setItemsPage] = useState(1)
  const [selectedStatementItemId, setSelectedStatementItemId] = useState(null)
  const tabs = [
    { id: "payouts", label: pt.subTabs?.payouts || "", Icon: Wallet },
    { id: "tax", label: pt.subTabs?.tax || "", Icon: ShieldCheck },
    { id: "b2b", label: pt.subTabs?.b2b || "", Icon: FileText },
  ]

  const handleTabKeyDown = (event, index) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
    event.preventDefault()
    const offset = event.key === "ArrowRight" ? 1 : -1
    const nextTab = tabs[(index + offset + tabs.length) % tabs.length]
    setActiveTab(nextTab.id)
    document.getElementById(`payouts-tab-${nextTab.id}`)?.focus()
  }

  const focusHolds = () => {
    const target = document.getElementById("teacher-settlement-holds")
    target?.scrollIntoView?.({ behavior: "smooth", block: "start" })
    target?.focus?.()
  }
  const handleFocusHolds = () => {
    if (activeTab !== "payouts") {
      setActiveTab("payouts")
      window.setTimeout(focusHolds, 0)
      return
    }
    focusHolds()
  }

  const overviewQuery = useGetInstructorPayoutOverviewQuery(undefined, { skip: !isTeacher })
  const itemsQuery = useGetInstructorPayoutItemsQuery({ page: itemsPage, pageSize: 10 }, { skip: !isTeacher })

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {isTeacher && (
        <TeacherReadinessStrip
          overview={overviewQuery.data}
          onSelectSubTab={setActiveTab}
          onFocusHolds={handleFocusHolds}
        />
      )}

      <div role="tablist" aria-label={pt.subTabsLabel || ""} className="flex flex-wrap gap-2">
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id
          const Icon = tab.Icon
          return (
            <button key={tab.id} id={`payouts-tab-${tab.id}`} type="button" role="tab"
              aria-selected={isActive} aria-controls={`payouts-panel-${tab.id}`} tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                isActive
                  ? "border-[#990011] bg-[#990011] text-white dark:border-[#FF6B6B] dark:bg-[#FF6B6B] dark:text-[#1A1A1A]"
                  : "border-[#DEE0E5] bg-white text-[#14171F] hover:bg-[#F7F7F8] dark:border-[#3F3F3F] dark:bg-[#202020] dark:text-white dark:hover:bg-[#2A2A2A]"
              }`}>
              <Icon className="h-4 w-4" />{tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === "payouts" && (
        <div role="tabpanel" id="payouts-panel-payouts" aria-labelledby="payouts-tab-payouts" className="space-y-4">
          {isTeacher && (
            <TeacherSettlementOverview
              overview={overviewQuery.data}
              itemsPage={itemsQuery.data}
              itemsLoading={itemsQuery.isLoading || itemsQuery.isFetching}
              itemsError={itemsQuery.isError}
              onRetryItems={() => itemsQuery.refetch?.()}
              onPageChange={setItemsPage}
              onViewStatement={setSelectedStatementItemId}
            />
          )}
        </div>
      )}

      {activeTab === "tax" && (
        <div
          role="tabpanel"
          id="payouts-panel-tax"
          aria-labelledby="payouts-tab-tax"
          className="space-y-4"
        >
          <TeacherTaxProfilePanel />
          <TeacherPitCertificatesPanel />
        </div>
      )}
      {activeTab === "b2b" && (
        <div role="tabpanel" id="payouts-panel-b2b" aria-labelledby="payouts-tab-b2b">
          <TeacherB2BInvoicesPanel />
        </div>
      )}
      <PayoutStatementDrawer
        payoutItemId={selectedStatementItemId}
        isTeacher={isTeacher}
        onClose={() => setSelectedStatementItemId(null)}
      />
    </div>
  )
}

export default PayoutsTab

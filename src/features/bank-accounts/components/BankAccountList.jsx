import React, { useState } from "react"
import { Plus, CreditCard, UserCheck } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Banner from "@/shared/components/ui/Banner"
import { EmptyState } from "@/shared/components/ui/indicators"
import {
  SETTINGS_ACTION_BUTTON_CLASS,
  SETTINGS_CARD_CLASS,
} from "@/shared/constants/settingsTokens"
import BankAccountCard from "./BankAccountCard"
import BankAccountCardSkeleton from "./BankAccountCardSkeleton"
import BankAccountDrawer from "@/features/user/components/instructor/approved/BankAccountDrawer"
import { useGetInstructorBankAccountsQuery } from "../api/instructorBankAccountsApi"

export default function BankAccountList({ currentEmail }) {
  const { t } = useLanguage()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [drawerSession, setDrawerSession] = useState(0)

  const {
    data: accounts = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useGetInstructorBankAccountsQuery()

  const defaultBank =
    accounts.find((account) => account.isDefault) || accounts[0] || null

  const openDrawer = () => {
    setDrawerSession((session) => session + 1)
    setIsDrawerOpen(true)
  }

  return (
    <section className={`${SETTINGS_CARD_CLASS} p-5 sm:p-6`}>
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-base sm:text-lg font-semibold text-[#101828] dark:text-white">
          {t?.bankAccounts?.title || "Tài khoản ngân hàng nhận thanh toán"}
        </h2>

        <button
          type="button"
          onClick={openDrawer}
          className={SETTINGS_ACTION_BUTTON_CLASS}
        >
          <Plus size={15} aria-hidden="true" className="shrink-0" />
          <span>{t?.bankAccounts?.addButton || "Thêm tài khoản"}</span>
        </button>
      </div>

      {/* Content State */}
      {isLoading ? (
        <BankAccountCardSkeleton />
      ) : isError ? (
        error?.status === 422 &&
        error?.data?.message === "TEACHER_PROFILE_REQUIRED" ? (
          <EmptyState
            icon={UserCheck}
            title={
              t?.bankAccounts?.instructorProfileRequiredTitle ||
              "Yêu cầu Hồ sơ Giáo viên"
            }
            description={
              t?.bankAccounts?.instructorProfileRequiredDesc ||
              "Bạn cần có hồ sơ Giáo viên được phê duyệt để liên kết tài khoản ngân hàng và nhận thù lao giảng dạy."
            }
            action={
              <a href="/setting/instructor" className="mt-4">
                <PillButton variant="primary">
                  {t?.bankAccounts?.registerInstructorBtn ||
                    "Đăng ký Giáo viên ngay"}
                </PillButton>
              </a>
            }
          />
        ) : (
          <Banner
            variant="danger"
            title={
              t?.bankAccounts?.errorLoadList ||
              "Không thể tải danh sách tài khoản ngân hàng"
            }
            action={{
              label: t?.bankAccounts?.retryBtn || "Thử lại",
              onClick: () => refetch(),
            }}
          >
            {error?.data?.message ||
              (error?.status ? `HTTP Status: ${error.status}` : null)}
          </Banner>
        )
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title={
            t?.bankAccounts?.emptyTitle || "Chưa có tài khoản ngân hàng nào"
          }
          description={
            t?.bankAccounts?.emptyDescription ||
            "Thêm tài khoản ngân hàng để nhận thanh toán và hoàn tiền từ hệ thống."
          }
        />
      ) : (
        /* Stable Grid Layout (Stripe/Wise Industry Standard: No Position Shift) */
        <div className="grid gap-3 sm:grid-cols-2">
          {accounts.map((acc) => (
            <BankAccountCard key={acc.id} account={acc} />
          ))}
        </div>
      )}

      {/* Unified Add / Change Bank Account Drawer */}
      <BankAccountDrawer
        key={`member-bank-${drawerSession}`}
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentBank={defaultBank}
        currentEmail={currentEmail}
        showDefaultOption={accounts.length > 0}
        initialIsDefault={accounts.length === 0}
        t={t}
      />
    </section>
  )
}

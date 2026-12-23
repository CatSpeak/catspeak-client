import React, { useEffect, useRef } from "react"
import { useLocation } from "react-router-dom"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useGetUserProfileQuery } from "@/store/api/userApi"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import { useProfileState } from "@/features/settings/hooks/useProfileState"
import { useProfileMutations } from "@/features/settings/hooks/useProfileMutations"
import { SETTINGS_PAGE_SINGLE_COL } from "@/shared/constants/settingsTokens"

import AccountAvatarSection from "@/features/settings/components/AccountAvatarSection"
import AccountCredentialsForm from "@/features/settings/components/AccountCredentialsForm"
import AccountPersonalInfoSection from "@/features/settings/components/AccountPersonalInfoSection"
import AccountSecuritySection from "@/features/settings/components/AccountSecuritySection"
import ChangePasswordSection from "@/features/settings/components/ChangePasswordSection"
import ProfileOtpModal from "@/features/settings/components/ProfileOtpModal"
import PageTitle from "@/shared/components/ui/PageTitle"
import { BankAccountList } from "@/features/bank-accounts"

const AccountInfoPage = () => {
  const { t } = useLanguage()
  const { user } = useAuth()
  const location = useLocation()
  const { isTeacher } = useRoleOverride()
  const isTeacherAccount = isTeacher === true

  // Fetch private profile
  const { data: privateProfileData, isLoading } = useGetUserProfileQuery()
  const profile = privateProfileData?.data ?? privateProfileData ?? null

  const stateHooks = useProfileState(profile)
  const mutationHooks = useProfileMutations(t, profile, stateHooks)

  const {
    formData,
    editingField,
    errors,
    isOtpModalOpen,
    setIsOtpModalOpen,
    handleEdit,
    handleCancel,
    handleChange,
    isSectionDirty,
  } = stateHooks

  const {
    isUpdating,
    isSendingOtp,
    isSavingSecurity,
    handleSave,
    handleOtpVerify,
    handleOtpResend,
    handleCountryChange,
  } = mutationHooks

  // "Thêm bio cá nhân của bạn" deep-link: /setting/account#bio opens the
  // personal-info editor and focuses the bio textarea exactly once.
  const bioOpenedRef = useRef(false)
  const pendingBioFocusRef = useRef(false)

  useEffect(() => {
    if (location.hash !== "#bio") {
      bioOpenedRef.current = false
      pendingBioFocusRef.current = false
      return
    }
    if (isTeacherAccount || bioOpenedRef.current || isLoading || !profile) {
      return
    }

    bioOpenedRef.current = true
    pendingBioFocusRef.current = true
    handleEdit("personalInfo")
  }, [isTeacherAccount, location.hash, isLoading, profile, handleEdit])

  useEffect(() => {
    if (
      editingField !== "personalInfo" ||
      isTeacherAccount ||
      !pendingBioFocusRef.current
    ) {
      return
    }
    pendingBioFocusRef.current = false

    const timer = window.setTimeout(() => {
      const el = document.querySelector('textarea[name="bio"]')
      if (el) {
        el.scrollIntoView?.({ behavior: "smooth", block: "center" })
        el.focus?.({ preventScroll: true })
      }
    }, 60)

    return () => window.clearTimeout(timer)
  }, [editingField, isTeacherAccount])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-3 border-cath-red-700 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div
      className={`flex flex-col gap-4 w-full ${SETTINGS_PAGE_SINGLE_COL} pb-8`}
    >
      <PageTitle>{t.nav?.accountInfo || "Thông tin tài khoản"}</PageTitle>

      <AccountAvatarSection profile={profile} user={user} t={t} />

      <div id="account-info-sections" className="w-full flex flex-col gap-4">
        {isTeacherAccount ? (
          <AccountPersonalInfoSection
            profileData={profile}
            isTeacherAccount={true}
            t={t}
          />
        ) : (
          <AccountPersonalInfoSection
            formData={formData}
            editingField={editingField}
            isUpdating={isUpdating}
            onEdit={handleEdit}
            onCancel={handleCancel}
            onSave={handleSave}
            onChange={handleChange}
            onCountryChange={handleCountryChange}
            errors={errors}
            t={t}
            profileData={profile}
            isDirty={isSectionDirty("personalInfo")}
            isTeacherAccount={false}
          />
        )}

        <AccountCredentialsForm
          formData={formData}
          profileData={profile}
          editingField={editingField}
          isUpdating={isUpdating}
          isDirty={isSectionDirty("credentials")}
          onEdit={handleEdit}
          onCancel={handleCancel}
          onSave={handleSave}
          onChange={handleChange}
          errors={errors}
          t={t}
          isTeacher={isTeacherAccount}
        />

        {!isTeacherAccount && (
          <AccountSecuritySection
            formData={formData}
            profileData={profile}
            editingField={editingField}
            isUpdating={isUpdating}
            isDirty={isSectionDirty("securityInfo")}
            onEdit={handleEdit}
            onCancel={handleCancel}
            onSave={handleSave}
            onChange={handleChange}
            errors={errors}
            t={t}
            isTeacherAccount={false}
          />
        )}

        <ChangePasswordSection t={t} />

        {/* Bank Accounts Section — teacher accounts manage this on
            /setting/instructor (see BankAccountDrawer). */}
        {!isTeacherAccount && (
          <BankAccountList currentEmail={profile?.email} />
        )}
      </div>

      <ProfileOtpModal
        open={isOtpModalOpen}
        onClose={() => setIsOtpModalOpen(false)}
        email={profile?.email}
        title={
          t.profile?.personalInfo?.verifyChangesTitle || "Xác minh thay đổi"
        }
        onVerify={handleOtpVerify}
        isVerifying={isSavingSecurity}
        onResend={handleOtpResend}
        isResending={isSendingOtp}
        t={t}
      />
    </div>
  )
}

export default AccountInfoPage

import React from "react"
import AccountPersonalInfoSection from "./AccountPersonalInfoSection"
import AccountSecuritySection from "./AccountSecuritySection"

const AccountSettingsForm = ({
  isPersonalDirty,
  isSecurityDirty,
  isDirty,
  ...props
}) => {
  const personalDirty = isPersonalDirty ?? isDirty ?? false
  const securityDirty = isSecurityDirty ?? isDirty ?? false

  return (
    <div className="grid grid-cols-1 gap-4 w-full">
      <AccountPersonalInfoSection {...props} isDirty={personalDirty} />
      <AccountSecuritySection {...props} isDirty={securityDirty} />
    </div>
  )
}

export default AccountSettingsForm

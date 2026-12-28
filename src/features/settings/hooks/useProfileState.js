import { useState, useEffect } from "react"
import { parsePhoneData } from "@/shared/constants/countriesOptions"
import { isProfileSectionDirty } from "../utils/profileValidation"

export const useProfileState = (profileData) => {
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    email: "",
    accountType: "Student",
    level: "HSK3",
    address: "",
    phoneNumber: "",
    phonePrefix: "+84",
    country: "",
    timeZone: "Asia/Ho_Chi_Minh",
    dateOfBirth: "",
    avatarImageUrl: "",
    bio: "",
    currentPassword: "",
  })

  const [editingField, setEditingField] = useState(null)
  const [errors, setErrors] = useState({})
  const [isOtpModalOpen, setIsOtpModalOpen] = useState(false)

  const isSectionDirty = (section, idFiles) =>
    isProfileSectionDirty(section, formData, profileData, parsePhoneData, idFiles)
  const isDirty = editingField
    ? isProfileSectionDirty(editingField, formData, profileData, parsePhoneData)
    : false

  useEffect(() => {
    if (profileData) {
      const { phonePrefix, phoneNumber } = parsePhoneData(profileData.phoneNumber)
      setFormData({
        fullName: profileData.fullName || "",
        username: profileData.username || "",
        email: profileData.email || "",
        accountType: profileData.roleName || "Student",
        level: profileData.level || "HSK3",
        address: profileData.address || "",
        phoneNumber: phoneNumber,
        phonePrefix: phonePrefix,
        country: profileData.country || "",
        timeZone: profileData.timeZone || "Asia/Ho_Chi_Minh",
        dateOfBirth: profileData.dateOfBirth ? profileData.dateOfBirth.split("T")[0] : "",
        avatarImageUrl: profileData.avatarImageUrl || "",
        bio: profileData.bio || "",
        currentPassword: "",
      })
    }
  }, [profileData])

  const resetFormToProfile = () => {
    if (!profileData) return
    const { phonePrefix, phoneNumber } = parsePhoneData(profileData.phoneNumber)
    setFormData((prev) => ({
      ...prev,
      fullName: profileData.fullName || "",
      username: profileData.username || "",
      email: profileData.email || "",
      address: profileData.address || "",
      phoneNumber: phoneNumber,
      phonePrefix: phonePrefix,
      country: profileData.country || "",
      timeZone: profileData.timeZone || "Asia/Ho_Chi_Minh",
      dateOfBirth: profileData.dateOfBirth ? profileData.dateOfBirth.split("T")[0] : "",
      bio: profileData.bio || "",
      currentPassword: "",
    }))
  }

  const handleEdit = (field) => {
    if (editingField && editingField !== field) {
      resetFormToProfile()
    }
    setEditingField(field)
    setErrors({})
  }

  const handleCancel = () => {
    setEditingField(null)
    setErrors({})
    resetFormToProfile()
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  return {
    formData,
    setFormData,
    editingField,
    setEditingField,
    errors,
    setErrors,
    isOtpModalOpen,
    setIsOtpModalOpen,
    handleEdit,
    handleCancel,
    handleChange,
    parsePhoneData,
    isSectionDirty,
    isDirty,
  }
}

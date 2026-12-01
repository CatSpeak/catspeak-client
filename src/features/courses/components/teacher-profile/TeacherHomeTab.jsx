import React from "react"
import ProfileHomeTab from "@/features/profile/components/ProfileHomeTab"

const TeacherHomeTab = ({ teacherAccountId, isOwnProfile, onNavigateToFriends }) => (
  <ProfileHomeTab
    targetAccountId={teacherAccountId}
    isOwnProfile={isOwnProfile}
    onNavigateToFriends={onNavigateToFriends}
  />
)

export default TeacherHomeTab

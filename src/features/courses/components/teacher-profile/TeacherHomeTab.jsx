import React from "react"
import ProfileHomeTab from "@/features/profile/components/ProfileHomeTab"

const TeacherHomeTab = ({ teacherAccountId, isOwnProfile, onNavigateToFriends }) => (
  <ProfileHomeTab
    targetAccountId={teacherAccountId}
    isOwnProfile={isOwnProfile}
    onNavigateToFriends={onNavigateToFriends}
    hideSidebar={true}
  />
)

export default TeacherHomeTab

import React from "react"
import { useParams } from "react-router-dom"
import TeacherProfileView from "../components/teacher-profile/TeacherProfileView"

/**
 * Public Teacher Profile (User View + Owner View) — 4 tabs:
 * Tổng quan | Nhà | Khoá học | Bạn bè.
 */
const TeacherPublicProfilePage = () => {
  const { slugOrId } = useParams()

  return <TeacherProfileView slugOrId={slugOrId} showBreadcrumbs />
}

export default TeacherPublicProfilePage

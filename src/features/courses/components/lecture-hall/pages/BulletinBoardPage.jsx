import React, { useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import Breadcrumb from "@/shared/components/ui/navigation/Breadcrumb"
import { toast } from "react-hot-toast"
import ConfirmationModal from "@/shared/components/ui/ConfirmationModal"
import TablePagination from "@/features/courses/components/shared/TablePagination"
import { usePaginatedSearch } from "@/features/courses/hooks/usePaginatedSearch"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTimezone } from "@/shared/hooks/useTimezone"
import { useRoleOverride } from "@/features/courses/components/RoleSwitcher"
import {
  useDeletePostInBulletinBoardMutation,
  useGetBulletinBoardDetailQuery,
  useGetClassDetailQuery,
  useGetListPostsInBulletinBoardQuery,
  useGetStudentBulletinBoardDetailQuery,
  useGetStudentClassDetailQuery,
  useGetStudentListPostsInBulletinBoardQuery,
  useUpdatePostInBulletinBoardMutation,
} from "@/store/api/coursesApi"
import BulletinBoardTable from "../components/ui/BulletinBoardTable"
import { LoadingSpinner } from "@/shared/components/ui/indicators"
import { FileText } from "lucide-react"

export default function BulletinBoardPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { id: classId, boardId } = useParams()
  const { t, language } = useLanguage()
  const { formatDate, formatScheduleTime, formatTime } = useTimezone()
  const dict = t.courses.lectureHall

  const { isStudent: roleIsStudent, isRoleResolved } = useRoleOverride()
  const isLearningRoute = location.pathname.includes("/workspace/learning")
  const isStudent = isLearningRoute || roleIsStudent === true
  const basePath = `/workspace/${isStudent ? "learning" : "courses"}`

  const teacherBoardQuery = useGetBulletinBoardDetailQuery(
    { classId, boardId },
    { skip: !classId || !boardId || !isRoleResolved || isStudent },
  )
  const studentBoardQuery = useGetStudentBulletinBoardDetailQuery(
    { classId, boardId },
    { skip: !classId || !boardId || !isRoleResolved || !isStudent },
  )
  const { data: boardDetailResponse, isLoading: isBoardLoading } = isStudent
    ? studentBoardQuery
    : teacherBoardQuery
  const boardDetail = boardDetailResponse?.data || boardDetailResponse || {}
  const title =
    boardDetail?.title ||
    dict?.bulletinBoard?.detailTitle ||
    dict?.board ||
    "Chi tiết bảng tin"

  const teacherClassQuery = useGetClassDetailQuery(classId, {
    skip: !classId || !isRoleResolved || isStudent,
  })
  const studentClassQuery = useGetStudentClassDetailQuery(classId, {
    skip: !classId || !isRoleResolved || !isStudent,
  })
  const detailResponse = isStudent
    ? studentClassQuery.data
    : teacherClassQuery.data
  const classData = detailResponse?.data || detailResponse || {}

  const {
    currentPage,
    debouncedSearchQuery,
    searchQuery,
    setCurrentPage,
  } = usePaginatedSearch(300)

  const [updatePost] = useUpdatePostInBulletinBoardMutation()
  const [deletePost] = useDeletePostInBulletinBoardMutation()
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, postId: null })

  const teacherQuery = useGetListPostsInBulletinBoardQuery(
    { classId, boardId, page: currentPage, pageSize: 10, search: debouncedSearchQuery },
    { skip: !classId || !boardId || !isRoleResolved || isStudent },
  )
  const studentQuery = useGetStudentListPostsInBulletinBoardQuery(
    { classId, boardId, page: currentPage, pageSize: 10, search: debouncedSearchQuery },
    { skip: !classId || !boardId || !isRoleResolved || !isStudent },
  )

  const { data: apiPosts, isLoading: isPostsLoading } = isStudent
    ? studentQuery
    : teacherQuery
  const isLoading =
    !isRoleResolved ||
    isPostsLoading ||
    (isBoardLoading && !boardDetailResponse)

  const paginationRaw = apiPosts?.pagination || {}
  const pagination = {
    page: paginationRaw.page || 1,
    pageSize: paginationRaw.pageSize || 10,
    totalPages: paginationRaw.totalPages || Math.ceil((paginationRaw.totalItems || paginationRaw.total || 0) / (paginationRaw.pageSize || 10)) || 1,
    total: paginationRaw.totalItems || paginationRaw.total || 0,
  }

  // Format data for DataTable
  const postsArray = Array.isArray(apiPosts?.data || apiPosts)
    ? (apiPosts?.data || apiPosts)
    : (apiPosts?.items || apiPosts?.posts || [])

  const posts = postsArray
    .filter((post) => post.title?.toLowerCase().includes(searchQuery.toLowerCase()))
    .map((post) => ({
      id: post.id,
      title: post.title,
      author: post.accountName,
      date: post.createdAt ? formatDate(post.createdAt) : "",
      time: post.createdAt
        ? (formatScheduleTime?.(post.createdAt) || formatTime?.(post.createdAt) || "")
        : "",
      updatedAt: post.updatedAt || post.createdAt || null,
      replies: post.replyCount,
      isPinned: post.isPinned,
      isVisibleToStudents: post.isVisibleToStudents,
      allowReply: post.allowReply,
      status: post.isVisibleToStudents
        ? dict.bulletinBoard.visibility.visible
        : dict.bulletinBoard.visibility.hidden,
    }))

  const handleAction = async (action, rowId) => {
    if (isStudent) return

    if (action === "edit") {
      navigate(`${basePath}/class/${classId}/bulletin-board/${boardId}/edit-post/${rowId}`)
      return
    }

    if (action === "delete") {
      setDeleteConfirm({ open: true, postId: rowId })
      return
    }

    const originalPost = postsArray.find((p) => p.id === rowId)
    if (!originalPost) return

    const formData = new FormData()
    formData.append("Title", originalPost.title || "")
    formData.append("Content", originalPost.content || "")

    let isPinned = originalPost.isPinned
    let isVisibleToStudents = originalPost.isVisibleToStudents
    let allowReply = originalPost.allowReply
    const isLocked = originalPost.isLocked !== undefined ? originalPost.isLocked : false

    if (action === "togglePin") isPinned = !isPinned
    if (action === "toggleVisibility") isVisibleToStudents = !isVisibleToStudents
    if (action === "toggleReply") allowReply = !allowReply

    formData.append("IsPinned", isPinned)
    formData.append("IsVisibleToStudents", isVisibleToStudents)
    formData.append("AllowReply", allowReply)
    formData.append("IsLocked", isLocked)

    try {
      await updatePost({
        classId,
        postId: rowId,
        formData,
      }).unwrap()
      toast.success(dict.bulletinBoard.toastUpdateSuccess)
    } catch {
      toast.error(dict.bulletinBoard.toastUpdateFailed)
    }
  }

  const handleConfirmDelete = async () => {
    if (isStudent || !deleteConfirm.postId) return
    try {
      await deletePost({ classId, postId: deleteConfirm.postId }).unwrap()
      toast.success(dict.bulletinBoard.toastDeleteSuccess)
    } catch {
      toast.error(dict.bulletinBoard.toastDeleteFailed)
    } finally {
      setDeleteConfirm({ open: false, postId: null })
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner text={dict.loading} />
      </div>
    )
  }

  return (
    <div className="min-h-screen space-y-6">
      <Breadcrumb
        separator=">"
        className="text-[#7B7979] dark:text-gray-400 text-xs sm:text-sm flex-wrap"
        items={[
          { label: dict.postDetail.breadcrumbs.home, onClick: () => navigate("/workspace") },
          { label: isStudent ? dict.postDetail.breadcrumbs.myLearning : dict.postDetail.breadcrumbs.myCourses, onClick: () => navigate(basePath) },
          { label: dict.postDetail.breadcrumbs.allCourses, onClick: () => navigate(basePath) },
          { label: dict.postDetail.breadcrumbs.courseDetail, onClick: () => navigate(`${basePath}/details/${classData?.courseId || ""}`) },
          { label: dict.postDetail.breadcrumbs.classDetail, onClick: () => navigate(`${basePath}/class/${classId}?tab=lecture-hall`) },
          { label: title, active: true },
        ]}
      />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 py-2">
        <h1 className="text-[32px] md:text-[40px] font-semibold text-[#191C1D] dark:text-white">
          {title}
        </h1>
        {!isStudent && (
          <button
            type="button"
            onClick={() => navigate(`${basePath}/class/${classId}/bulletin-board/${boardId}/create-post`)}
            className="flex items-center justify-center gap-2 bg-[#990011] hover:bg-[#80000e] text-white px-6 py-3 rounded-full font-medium text-base transition-all duration-200 shadow-sm whitespace-nowrap"
          >
            {dict.bulletinBoard.addPost || "Thêm bài viết"} <span className="text-xl leading-none ml-1">+</span>
          </button>
        )}
      </div>

      {/* Table block */}
      {posts.length > 0 ? (
        <div className="flex flex-col gap-2">
          <BulletinBoardTable
            posts={posts}
            dict={dict}
            language={language}
            isStudent={isStudent}
            onRowClick={(row) => navigate(`${basePath}/class/${classId}/bulletin-board/posts/${row.id}`, { state: { boardId } })}
            onAction={(action, rowId) => handleAction(action, rowId)}
          />
          <TablePagination
            currentPage={currentPage}
            totalPages={pagination.totalPages}
            totalCount={pagination.total}
            limit={pagination.pageSize}
            onPageChange={setCurrentPage}
            t={t}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 flex-1 w-full overflow-x-auto rounded-2xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] shadow-sm">
          <div className="w-16 h-16 bg-gray-100 dark:bg-[#2A2A2A] rounded-full flex items-center justify-center mb-4">
            <FileText className="w-8 h-8 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-800 dark:text-gray-200 font-medium mb-1">{dict.bulletinBoard.noPosts}</p>
          <p className="text-gray-400 dark:text-gray-500 text-sm">{dict.bulletinBoard.noPostsDescription}</p>
        </div>
      )}

      <ConfirmationModal
        open={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, postId: null })}
        onConfirm={handleConfirmDelete}
        title={dict.bulletinBoard.confirmDelete}
        message={dict.bulletinBoard.confirmDeleteMsg}
      />
    </div>
  )
}

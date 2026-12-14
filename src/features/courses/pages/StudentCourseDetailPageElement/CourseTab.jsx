import React from "react"
import { CalendarClock, CalendarDays, CalendarX, LockKeyhole } from "lucide-react"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import Tabs from "@/shared/components/ui/navigation/Tabs"
import ExploreResultsTransition from "../../components/ExploreResultsTransition"
import CourseDetailClassCard from "./CourseDetailClassCard"

const CourseTab = ({
  courseDetailTabs = [],
  activeTab,
  setActiveTab,
  rawCourse = {},
  hasClasses,
  displayedClasses = [],
  expandedClassIds = {},
  toggleClassExpand,
  getClassButton,
  enrollingClassId,
  handleClassRegister,
  formatDate,
  formatScheduleTime,
  formatScheduleDays,
  formatCurrencyVND,
  navigate,
  c = {},
  sc = {},
  scd = {},
  ui = {},
}) => {
  if (!hasClasses) {
    return (
      <EmptyState
        icon={CalendarDays}
        message={scd.noClasses || sc.noClassesTitle || "Chưa có lớp học nào"}
        description={scd.noClassesDesc || sc.noClassesDesc || "Vui lòng quay lại sau."}
      />
    )
  }

  const emptyTab = {
    open: {
      icon: CalendarX,
      message: scd.noOpenClasses || "Không có lớp học nào đang mở đăng ký",
      description: scd.noOpenClassesDesc || "Vui lòng quay lại sau hoặc xem các khóa học khác.",
    },
    upcoming: {
      icon: CalendarClock,
      message: scd.noUpcomingClasses || "Chưa có lớp học nào sắp mở đăng ký",
      description: scd.noUpcomingClassesDesc || "Vui lòng quay lại sau hoặc xem các lớp học đang mở khác.",
    },
    closed: {
      icon: LockKeyhole,
      message: scd.noClosedClasses || "Không có lớp học nào đã đóng đăng ký",
      description: scd.noClassesDesc || sc.noClassesDesc ||
        "Các lớp học mới sẽ được cập nhật sớm. Vui lòng quay lại sau.",
    },
  }[activeTab]

  return (
    <div className="flex w-full flex-col gap-4">
      <Tabs
        tabs={courseDetailTabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        height="h-12"
        fullWidth="responsive"
      />

      <ExploreResultsTransition
        category={activeTab}
        categories={courseDetailTabs.map(({ value }) => value)}
      >
        <div className="flex flex-col gap-2">
          {displayedClasses.length === 0 ? (
            <EmptyState variant="component" {...emptyTab} />
          ) : (
            displayedClasses.map((cls) => (
              <CourseDetailClassCard
                key={cls.id}
                cls={cls}
                isExpanded={!!expandedClassIds[cls.id]}
                toggleClassExpand={toggleClassExpand}
                getClassButton={getClassButton}
                enrollingClassId={enrollingClassId}
                handleClassRegister={handleClassRegister}
                formatDate={formatDate}
                formatScheduleTime={formatScheduleTime}
                formatScheduleDays={formatScheduleDays}
                formatCurrencyVND={formatCurrencyVND}
                navigate={navigate}
                rawCourse={rawCourse}
                c={c}
                sc={sc}
                scd={scd}
                ui={ui}
              />
            ))
          )}
        </div>
      </ExploreResultsTransition>
    </div>
  )
}

export default CourseTab

import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import { useSearchParams } from "react-router-dom"
import ExploreResultsSkeleton from "./ExploreResultsSkeleton"

export default function ExploreCoursesPageSkeleton() {
  const [searchParams] = useSearchParams()

  return (
    <div aria-busy="true" className="flex flex-col gap-4 p-4">
      <Skeleton className="h-8 w-48 motion-reduce:animate-none" />
      <div className="flex h-12 items-center gap-4">
        {[0, 1, 2].map((tab) => (
          <Skeleton key={tab} className="h-5 w-16 motion-reduce:animate-none" />
        ))}
      </div>
      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <Skeleton className="h-14 w-full rounded-full motion-reduce:animate-none sm:max-w-[360px]" />
        <Skeleton className="h-10 w-24 rounded-full motion-reduce:animate-none" />
      </div>
      <ExploreResultsSkeleton isTeachers={searchParams.get("type") === "teachers"} />
    </div>
  )
}

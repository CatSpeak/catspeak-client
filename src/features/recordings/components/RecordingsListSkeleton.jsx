import React from "react"
import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import RecordingCardFrame from "./RecordingCardFrame"

const RecordingsListSkeleton = () => (
  <div aria-hidden="true">
    <div className="mb-1 flex h-4 items-center px-1">
      <Skeleton className="h-3 w-20" />
    </div>
    <div className="flex flex-col gap-1">
      {[1, 2, 3].map((id) => (
        <RecordingCardFrame key={id}>
          <div className="flex min-w-0 flex-col gap-4 sm:gap-0">
            <div className="flex h-6 items-center">
              <Skeleton className="h-4 w-44 max-w-full" />
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              {["w-32", "w-12", "w-16"].map((width) => (
                <div key={width} className="flex h-5 items-center gap-2">
                  <Skeleton className="size-[18px]" />
                  <Skeleton className={`h-3.5 ${width}`} />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-auto flex shrink-0 self-end sm:mt-0 sm:self-center">
            {[1, 2, 3].map((action) => (
              <div key={action} className="grid size-12 place-items-center">
                <Skeleton className="size-10 rounded-full" />
              </div>
            ))}
          </div>
        </RecordingCardFrame>
      ))}
    </div>
  </div>
)

export default RecordingsListSkeleton

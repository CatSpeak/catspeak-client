import Skeleton from "@/shared/components/ui/indicators/Skeleton"
import { useLanguage } from "@/shared/context/LanguageContext"
import CheckoutClassLayout from "./CheckoutClassLayout"

const CheckoutClassSkeleton = ({ isWorkspace }) => {
  const { t } = useLanguage()

  return (
    <>
      <span role="status" className="sr-only">{t.courses?.publicClass?.loading || "Loading checkout"}</span>
      <div aria-hidden="true">
        <CheckoutClassLayout
          isWorkspace={isWorkspace}
          header={
            <div className="flex items-center gap-4">
              <Skeleton className="size-10 !rounded-full" />
              <Skeleton className="h-8 w-48" />
            </div>
          }
          details={
            <>
              <Skeleton className="aspect-video w-full !rounded-xl sm:max-w-[calc(200px*16/9)]" />
              <Skeleton className="h-5 w-3/4" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/5" />
              </div>
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </>
          }
          summary={
            <div className="flex flex-col gap-4 rounded-xl border border-border bg-white p-4 dark:border-darkBorder dark:bg-[#1A1A1A]">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-10 w-full !rounded-full" />
            </div>
          }
        />
      </div>
    </>
  )
}

export default CheckoutClassSkeleton

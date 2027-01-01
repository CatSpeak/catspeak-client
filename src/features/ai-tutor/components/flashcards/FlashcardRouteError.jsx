import React, { useEffect } from "react"
import { useNavigate, useParams, useRouteError } from "react-router-dom"
import { AlertTriangle, CloudOff, RefreshCw } from "lucide-react"
import {
  isChunkLoadError,
  reloadForNewVersion,
} from "@/shared/utils/appVersion"

const isNetworkFetchError = (error) =>
  /Failed to fetch/i.test(String(error?.message || error || ""))

/**
 * Lỗi ở các màn Sổ tay từ vựng (CHK-098): mất mạng khi chuyển màn thì module của màn
 * không tải được. Báo rõ là đang offline và cho thử lại, không để trang trắng hay
 * hiện lỗi kỹ thuật.
 *
 * Không lazy: phải hiện được đúng lúc không tải thêm được gì.
 */
const FlashcardRouteError = () => {
  const error = useRouteError()
  const navigate = useNavigate()
  const { lang: routeLang } = useParams()
  const lang =
    routeLang ||
    (typeof localStorage !== "undefined" &&
      localStorage.getItem("communityLanguage")) ||
    "zh"
  const isBrowserOffline =
    typeof navigator !== "undefined" && navigator.onLine === false
  const chunkError = !isBrowserOffline && isChunkLoadError(error)
  const offline = isBrowserOffline || (!chunkError && isNetworkFetchError(error))

  useEffect(() => {
    if (chunkError) {
      reloadForNewVersion("preload")
    }
  }, [chunkError])

  return (
    <div role="alert" className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
        {offline ? <CloudOff className="h-7 w-7" /> : <AlertTriangle className="h-7 w-7" />}
      </div>
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
        {chunkError
          ? "Đã có phiên bản mới"
          : offline
            ? "Bạn đang offline"
            : "Sổ tay từ vựng gặp sự cố"}
      </h2>
      <p className="text-sm text-slate-500 dark:text-neutral-400">
        {chunkError
          ? "Ứng dụng vừa được cập nhật. Vui lòng tải lại trang để tiếp tục."
          : offline
            ? "Không tải được màn này vì mất kết nối mạng. Kết quả ôn đã lưu trên máy vẫn an toàn và sẽ đồng bộ khi có mạng lại."
            : "Có lỗi khi hiển thị màn này. Bạn tải lại trang hoặc quay về Sổ tay từ vựng nhé."}
      </p>
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#990011] dark:bg-cath-red-700 px-6 text-sm font-semibold text-white cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Thử lại
        </button>
        <button
          type="button"
          onClick={() => navigate(`/${lang}/ai-tutor/vocabulary-notebook`)}
          className="h-10 rounded-full border border-slate-300 dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] px-6 text-sm font-semibold text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-[#272727] cursor-pointer"
        >
          Về Sổ tay từ vựng
        </button>
      </div>
    </div>
  )
}

export default FlashcardRouteError

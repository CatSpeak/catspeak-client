import React, { Suspense, lazy, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { BookOpen, Orbit, Sparkles } from "lucide-react"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { FEATURES } from "@/shared/config/featureFlags"
import {
  M3_MOTION,
  getTabTransition,
  tabContentVariants,
} from "@/shared/constants/motion"
import DueReminderBanner from "@/features/vocabulary-practice/components/DueReminderBanner"
import { useLanguage } from "@/shared/context/LanguageContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import ErrorState from "@/shared/components/ui/indicators/ErrorState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import { notebookPaths } from "@/features/ai-tutor/utils/flashcardReview"
import GalaxyLoading from "../components/GalaxyLoading"
import { useGalaxyWords } from "../hooks/useGalaxyWords"
import { useGalaxyWordsMock } from "../hooks/useGalaxyWordsMock"

// Lazy-load WebGL engine in parallel with data fetching so entry bundle remains light
const galaxyViewPromise = import("../components/GalaxyView")
const GalaxyView = lazy(() => galaxyViewPromise)

// Sổ từ vựng (interactive-script) gộp vào trang này.
// Tải trước chunk khi hover/focus nút chuyển để lần mở đầu không bị trống.
const loadNotebook = () =>
  import("@/features/interactive-script/pages/VocabularyNotebookPage")
const VocabularyNotebookPage = lazy(loadNotebook)
const VIEW_GALAXY = "galaxy"
const VIEW_NOTEBOOK = "notebook"

/**
 * Keep-alive: view đã mở thì giữ mount, chỉ ẩn bằng display:none.
 * direction: Galaxy vào từ trái (-1), Sổ từ vựng vào từ phải (1).
 */
const ViewPane = ({ active, direction, animateOnMount, children }) => {
  const reduceMotion = useReducedMotion()
  return (
    <Motion.div
      className={`${active ? "flex" : "hidden"} flex-1 flex-col`}
      custom={direction}
      variants={tabContentVariants}
      initial={animateOnMount ? "enter" : false}
      animate={active ? "center" : "enter"}
      transition={active ? getTabTransition(reduceMotion) : { duration: 0 }}
    >
      {children}
    </Motion.div>
  )
}

// Chế độ mock dùng khi ai-api staging còn chết (Cloudflare 1033) — xem BAO_CAO_LOI_AI_API_STAGING.md.
// Bật bằng ?mock=1 trên URL, hoặc đặt VITE_GALAXY_FORCE_MOCK=1 trong .env (áp dụng cho mọi người).
const FORCE_MOCK = import.meta.env.VITE_GALAXY_FORCE_MOCK === "1"

const PANEL =
  "flex min-h-[420px] flex-1 flex-col items-center justify-center gap-3 border-t border-border dark:border-darkBorder bg-[#090c18] px-6 text-center text-white"

const VocabularyGalaxyPage = () => {
  const { t } = useLanguage()
  const { lang } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const useMock = FORCE_MOCK || searchParams.get("mock") === "1"
  const isNotebook = searchParams.get("view") === VIEW_NOTEBOOK
  const view = isNotebook ? VIEW_NOTEBOOK : VIEW_GALAXY
  const g = t?.vocabularyGalaxy || {}
  const reduceMotion = useReducedMotion()

  // View mở lúc vào trang thì hiện ngay; view mở sau mới chạy hiệu ứng vào.
  const [initialView] = useState(view)
  const [mounted, setMounted] = useState({ [view]: true })
  if (!mounted[view]) setMounted((m) => ({ ...m, [view]: true }))

  // Hooks phải được gọi vô điều kiện -> luôn gọi cả hai, chỉ dùng cái nào cần.
  const real = useGalaxyWords({ enabled: !useMock })
  const mock = useGalaxyWordsMock({ enabled: useMock })

  const data = useMock ? mock : real

  const galaxyTitle =
    g.title || t?.common?.vocabularyGalaxy || "Ngân hà từ vựng"
  const notebookTitle = t?.vocabularyNotebook?.title || "Sổ từ vựng"

  // Giữ nguyên các param khác chỉ bật/tắt "view".
  const toggleView = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (isNotebook) next.delete("view")
        else next.set("view", VIEW_NOTEBOOK)
        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <PageTitle>
            <AnimatePresence mode="wait" initial={false}>
              <Motion.span
                key={view}
                className="inline-block"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : M3_MOTION.standard.effects.fast
                }
              >
                {isNotebook ? notebookTitle : galaxyTitle}
              </Motion.span>
            </AnimatePresence>
          </PageTitle>
          <PillButton
            variant="secondary"
            startIcon={isNotebook ? <Orbit /> : <BookOpen />}
            onClick={toggleView}
            onMouseEnter={loadNotebook}
            onFocus={loadNotebook}
          >
            {isNotebook ? galaxyTitle : notebookTitle}
          </PillButton>
        </div>
      </div>

      {mounted[VIEW_NOTEBOOK] && (
        <ViewPane
          active={isNotebook}
          direction={1}
          animateOnMount={initialView !== VIEW_NOTEBOOK}
        >
          {/* Giữ chiều cao khi đang tải để trang không bị nhảy. */}
          <Suspense fallback={<div className="min-h-[420px] flex-1" />}>
            <VocabularyNotebookPage hideTitle />
          </Suspense>
        </ViewPane>
      )}

      {mounted[VIEW_GALAXY] && (
        <ViewPane
          active={!isNotebook}
          direction={-1}
          animateOnMount={initialView !== VIEW_GALAXY}
        >
          {!useMock && FEATURES.vocabPractice && (
            <div className="-mt-1 px-4 pb-4 empty:hidden">
              <DueReminderBanner />
            </div>
          )}
          <div className="flex flex-1 flex-col">
            {data.status === "loading" && <GalaxyLoading />}

            {data.status === "error" && (
              <div className={PANEL}>
                <ErrorState
                  title={
                    g.error ? g.error.replace(/\.$/, "") : "Không tải được từ vựng"
                  }
                  description={
                    import.meta.env.DEV && real.error
                      ? [real.error.status, real.error.code, real.error.message]
                          .filter(Boolean)
                          .join(" · ")
                          .replace(/\.$/, "")
                      : null
                  }
                  action={
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <PillButton variant="primary" onClick={real.retry}>
                        {g.retry || "Thử lại"}
                      </PillButton>
                      <PillButton
                        variant="secondary"
                        onClick={() => {
                          const url = new URL(window.location.href)
                          url.searchParams.set("mock", "1")
                          window.location.href = url.toString()
                        }}
                      >
                        {g.useMock || "Dùng dữ liệu giả lập"}
                      </PillButton>
                    </div>
                  }
                />
              </div>
            )}

            {data.status === "empty" && (
              <div className={PANEL}>
                <EmptyState
                  icon={Sparkles}
                  title={g.empty || "Sổ từ vựng của bạn còn trống."}
                  description={
                    g.emptyHint ||
                    "Thêm từ vào sổ để thấy chúng thành những vì sao."
                  }
                  action={
                    <PillButton
                      variant="primary"
                      onClick={() => navigate(notebookPaths(lang || "zh").add)}
                    >
                      {g.addWords || "Thêm từ vựng"}
                    </PillButton>
                  }
                />
              </div>
            )}

            {data.status === "ready" && (
              <Suspense fallback={<GalaxyLoading />}>
                <GalaxyView
                  words={data.words}
                  clusters={data.clusters}
                  onWordClick={useMock ? mock.markStudied : null}
                  className="min-h-[420px] flex-1"
                />
              </Suspense>
            )}
          </div>
        </ViewPane>
      )}
    </div>
  )
}

export default VocabularyGalaxyPage

import React, { Suspense, lazy, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { BookOpen, Globe2, Orbit, Sparkles } from "lucide-react"
import { motion as Motion, useReducedMotion } from "framer-motion"
import { FEATURES } from "@/shared/config/featureFlags"
import { getTabTransition, tabContentVariants } from "@/shared/constants/motion"
import DueReminderBanner from "@/features/vocabulary-practice/components/DueReminderBanner"
import { useLanguage } from "@/shared/context/LanguageContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import EmptyState from "@/shared/components/ui/indicators/EmptyState"
import ErrorState from "@/shared/components/ui/indicators/ErrorState"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Tabs from "@/shared/components/ui/navigation/Tabs"
import { notebookPaths } from "@/features/ai-tutor/utils/flashcardReview"
import CommunityLabel from "@/features/interactive-script/components/vocabulary-notebook/CommunityLabel"
import { getCommunityLang } from "@/shared/utils/navigation"
import GalaxyLoading from "../components/GalaxyLoading"
import { useGalaxyWords } from "../hooks/useGalaxyWords"
import { useGalaxyWordsMock } from "../hooks/useGalaxyWordsMock"
import { isFlashcardSource } from "../core/galaxySources"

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
  // Đổi cộng đồng ở header sẽ tải lại trang, nên chỉ cần đọc một lần.
  const [community] = useState(() => getCommunityLang())
  const communityName = t?.header?.languages?.[community] || community

  // View mở lúc vào trang thì hiện ngay; view mở sau mới chạy hiệu ứng vào.
  const [initialView] = useState(view)
  const [mounted, setMounted] = useState({ [view]: true })
  if (!mounted[view]) setMounted((m) => ({ ...m, [view]: true }))

  // Hooks phải được gọi vô điều kiện -> luôn gọi cả hai, chỉ dùng cái nào cần.
  const real = useGalaxyWords({ enabled: !useMock, community })
  const mock = useGalaxyWordsMock({ enabled: useMock })

  const data = useMock ? mock : real

  const viewTabs = [
    { id: VIEW_GALAXY, 
      label: g.vocabularyGalaxy || "Ngân hà từ vựng", 
      icon: Orbit 
    },
    {
      id: VIEW_NOTEBOOK,
      label: g.vocabularyNotebook || "Sổ tay từ vựng",
      icon: BookOpen,
    },
  ]

  // Mỗi lần đổi tab là một bước lịch sử để nút 
  // Quay lại về đúng tab trước.
  const changeView = (nextView) => {
    if (nextView === view) return
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (nextView === VIEW_NOTEBOOK){ 
        next.set("view", VIEW_NOTEBOOK)
      } else {
        next.delete("view")
      }
      return next
    })
  }

  return (
    <div className="flex flex-1 flex-col">
      <div
        role="group"
        aria-label={g.viewSwitcherLabel}
        className="px-4 pt-2"
        onMouseEnter={loadNotebook}
        onFocusCapture={loadNotebook}
      >
        <Tabs
          tabs={viewTabs}
          activeTab={view}
          onChange={changeView}
          fullWidth="responsive"
          height="h-12"
          iconSize={20}
        />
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
          {!useMock && (
            <div className="px-4 pt-3">
              <CommunityLabel community={community} />
            </div>
          )}
          {!useMock && FEATURES.vocabPractice && isFlashcardSource(real.source) && (
            <div className="px-4 py-3 empty:hidden">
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

            {data.status === "unsupported" && (
              <div className={PANEL}>
                <EmptyState
                  icon={Globe2}
                  title={(
                    g.unsupportedTitle
                  ).replace("{{language}}", communityName)}
                  description={
                    g.unsupportedHint
                  }
                  action={
                    <PillButton
                      variant="primary"
                      onClick={() => changeView(VIEW_NOTEBOOK)}
                    >
                      {g.openNotebook || "Mở Sổ từ vựng"}
                    </PillButton>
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

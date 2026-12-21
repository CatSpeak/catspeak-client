import React, { Suspense, lazy, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { BookOpen, Orbit, Sparkles } from "lucide-react"
import { motion as Motion, useReducedMotion } from "framer-motion"
// import { FEATURES } from "@/shared/config/featureFlags"
import { getTabTransition, tabContentVariants } from "@/shared/constants/motion"
// import DueReminderBanner from "@/features/vocabulary-practice/components/DueReminderBanner"
import { useLanguage } from "@/shared/context/LanguageContext"
import PageTitle from "@/shared/components/ui/PageTitle"
import PillButton from "@/shared/components/ui/buttons/PillButton"
import Tabs from "@/shared/components/ui/navigation/Tabs"
import { getCommunityLang } from "@/shared/utils/navigation"
import GalaxyLoading from "../components/GalaxyLoading"
import GalaxyStatePanel from "../components/GalaxyStatePanel"
import { useGalaxyWords } from "../hooks/useGalaxyWords"
import { useGalaxyWordsMock } from "../hooks/useGalaxyWordsMock"
// import { isFlashcardSource } from "../core/galaxySources"
import { GALAXY_SOURCE } from "../core/galaxySources"
import LearningPathModal from "@/features/interactive-script/components/learning-path/LearningPathModal"
import { LEARNING_PATH_SOURCE } from "@/features/interactive-script/api/learningPathApi"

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

const VocabularyGalaxyPage = () => {
  const { t } = useLanguage()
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

  // Nút "Học từ": từ Word Atlas mở learning path ôn 4 bước, học xong mới chuyển "Đang học";
  // nguồn thẻ ghi nhớ (zh) và mock chưa có API ôn 1 từ nên chuyển trạng thái ngay tại chỗ.
  // Word Atlas: trạng thái thật đọc lại từ vocabulary-state sau khi learning path `complete`;
  // learnedIds chỉ để sao/nút "Đã học" đổi ngay, không phải chờ tải lại.
  const [learnedIds, setLearnedIds] = useState(() => new Set())
  const [learningPathWord, setLearningPathWord] = useState(null)
  const realWords = useMemo(
    () =>
      learnedIds.size === 0
        ? real.words
        : real.words?.map((w) =>
            learnedIds.has(w.id) && (w.aState ?? 0) === 0
              ? { ...w, aState: 1 }
              : w,
          ),
    [real.words, learnedIds],
  )

  const data = useMock ? mock : { ...real, words: realWords }

  const markLearned = (id) => setLearnedIds((prev) => new Set(prev).add(id))

  const handleLearnWord = (word) => {
    if (useMock) {
      mock.markStudied(word.id)
      return markLearned(word.id)
    }
    if (real.source === GALAXY_SOURCE.SYSTEM) return setLearningPathWord(word)
    markLearned(word.id)
  }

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
        className="px-4"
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
          <div className="pb-2">
            <Suspense fallback={<div className="min-h-[420px] flex-1" />}>
              <VocabularyNotebookPage hideTitle />
            </Suspense>
          </div>
        </ViewPane>
      )}

      {mounted[VIEW_GALAXY] && (
        <ViewPane
          active={!isNotebook}
          direction={-1}
          animateOnMount={initialView !== VIEW_GALAXY}
        >
          {/* Tạm ẩn banner nhắc ôn tập
          {!useMock && FEATURES.vocabPractice && isFlashcardSource(real.source) && (
            <div className="px-4 py-3 empty:hidden">
              <DueReminderBanner />
            </div>
          )}
          */}
          <div className="flex flex-1 flex-col p-4">
            {data.status === "loading" && <GalaxyLoading />}
            {(data.status === "empty" ||
              data.status === "unsupported" ||
              data.status === "error") && (
              <GalaxyStatePanel
                icon={Sparkles}
                title={(
                  g.emptyTitle || "Ngân hà {{language}} chưa có từ vựng"
                ).replace("{{language}}", communityName)}
                action={
                  <PillButton
                    variant="primary"
                    onClick={() => changeView(VIEW_NOTEBOOK)}
                  >
                    {g.openNotebook || "Mở Sổ từ vựng"}
                  </PillButton>
                }
              />
            )}

            {data.status === "ready" && (
              <Suspense fallback={<GalaxyLoading />}>
                <GalaxyView
                  words={data.words}
                  clusters={data.clusters}
                  onLearnWord={handleLearnWord}
                  learnedIds={learnedIds}
                  className="min-h-[420px] flex-1"
                />
              </Suspense>
            )}
          </div>
        </ViewPane>
      )}

      <LearningPathModal
        open={Boolean(learningPathWord)}
        onClose={() => setLearningPathWord(null)}
        source={LEARNING_PATH_SOURCE.SYSTEM}
        wordKey={learningPathWord?.slug ?? learningPathWord?.word}
        word={learningPathWord?.word}
        onCompleted={() => markLearned(learningPathWord.id)}
      />
    </div>
  )
}

export default VocabularyGalaxyPage

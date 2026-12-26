import React from "react"
import { AnimatePresence } from "framer-motion"
import { LayoutGrid, X } from "lucide-react"
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation"
import { IconButton } from "@/shared/components/ui/buttons"
import ListItem from "@/shared/components/ui/ListItem"
import { useLanguage } from "@/shared/context/LanguageContext"
import MoreMenuMobileGeneralView from "./MoreMenuMobileGeneralView"
import MoreMenuMobileSettingsView from "./MoreMenuMobileSettingsView"

const MoreMenuMobileView = ({
  setShowMoreMenu,
  showMobileSettings,
  setShowMobileSettings,
  setShowGameSetup,
  setShowGameHistory,
  setShowSubtitlePicker,
  setShowThemePicker,
  setShowChooseLayout,
}) => {
  const { t } = useLanguage()

  return (
    <div className="flex md:hidden flex-col h-full w-full">
      {!showMobileSettings && (
        <div className="flex items-center justify-between min-h-16 pl-4 pr-1 shrink-0">
          <h2 className="text-xl font-bold truncate">
            {t?.rooms?.videoCall?.controls?.moreOptions || "Tùy chọn khác"}
          </h2>
          <IconButton
            variant="ghost"
            onClick={() => setShowMoreMenu(false)}
            aria-label={t?.common?.close || "Close"}
          >
            <X />
          </IconButton>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {!showMobileSettings ? (
          <FluentAnimation
            key="mobile-main-view"
            animationKey="mobile-main-view"
            direction="right"
            distance={15}
            exit={true}
            duration={0.2}
            className="flex flex-1 min-h-0 overflow-y-auto flex-col pb-4"
          >
            <MoreMenuMobileGeneralView
              setShowMoreMenu={setShowMoreMenu}
              setShowGameHistory={setShowGameHistory}
              setShowSubtitlePicker={setShowSubtitlePicker}
              setShowThemePicker={setShowThemePicker}
            />

            <ListItem
              onClick={() => {
                setShowChooseLayout?.(true)
                setShowMoreMenu(false)
              }}
              hoverEffect={true}
              leftContent={<LayoutGrid size={22} />}
              title={
                t?.rooms?.videoCall?.changeLayout?.title || "Change layout"
              }
              aria-label={
                t?.rooms?.videoCall?.changeLayout?.title || "Change layout"
              }
            >
              {t?.rooms?.videoCall?.changeLayout?.title || "Change layout"}
            </ListItem>
          </FluentAnimation>
        ) : (
          <FluentAnimation
            key="mobile-settings-view"
            animationKey="mobile-settings-view"
            direction="left"
            distance={15}
            exit={true}
            duration={0.2}
            className="flex flex-1 min-h-0 flex-col"
          >
            <MoreMenuMobileSettingsView
              setShowMoreMenu={setShowMoreMenu}
              setShowMobileSettings={setShowMobileSettings}
              setShowGameSetup={setShowGameSetup}
              setShowGameHistory={setShowGameHistory}
              setShowChooseLayout={setShowChooseLayout}
            />
          </FluentAnimation>
        )}
      </AnimatePresence>
    </div>
  )
}

export default MoreMenuMobileView

import React, { useState, useEffect, useRef } from "react"
import { useParams } from "react-router-dom"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import { useTheme } from "@/shared/context/ThemeContext"
import { M3_MOTION } from "@/shared/constants/motion"
import { useMediaQuery } from "@/shared/hooks/useMediaQuery"
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation"
import MenuItem from "@/shared/components/ui/MenuItem"
import ListItem from "@/shared/components/ui/ListItem"
import IconButton from "@/shared/components/ui/buttons/IconButton"
import Radio from "@/shared/components/ui/inputs/Radio"
import {
  AnimatePresence,
  motion as Motion,
  useReducedMotion,
} from "framer-motion"
import { ArrowLeft, Sun, Moon, SunMoon } from "lucide-react"
import SubtitleLanguagePicker from "./SubtitleLanguagePicker"
import GameSetupModal from "@/features/games/components/shared/GameSetupModal"
import GameHistoryModal from "@/features/games/components/shared/GameHistoryModal"
import MoreMenuDesktopView from "./MoreMenuDesktopView"
import MoreMenuMobileView from "./MoreMenuMobileView"

// Unroll upward from the bottom using clipPath (no scaleY distortion) so text
// stays 1:1 native scale and never snaps down a pixel when the animation ends.
const SETTLE_EASE = [0.25, 1, 0.5, 1]

const moreMenuVariants = {
  initial: {
    opacity: 0,
    clipPath: "inset(100% 0% 0% 0% round 12px)",
  },
  animate: {
    opacity: 1,
    clipPath: "inset(0% 0% 0% 0% round 12px)",
    transition: {
      clipPath: {
        ease: SETTLE_EASE,
        duration: M3_MOTION.standard.effects.default.duration,
      },
      opacity: M3_MOTION.standard.effects.fast,
    },
  },
  exit: {
    opacity: 0,
    clipPath: "inset(100% 0% 0% 0% round 12px)",
    transition: {
      clipPath: M3_MOTION.standard.effects.fast,
      opacity: M3_MOTION.standard.effects.fast,
    },
  },
}

// Shared slide animation for nested submenus (subtitle / theme pickers)
const SUBMENU_ANIMATION_PROPS = {
  direction: "left",
  distance: 15,
  exit: true,
  duration: M3_MOTION.standard.effects.default.duration,
  className: "flex w-full flex-col",
}

const ControlBarMoreMenu = ({ showMoreMenu, setShowMoreMenu }) => {
  const { id: roomId } = useParams()
  const { t } = useLanguage()
  const { theme, setTheme } = useTheme()
  const prefersReducedMotion = useReducedMotion()
  const isMobile = useMediaQuery("(max-width: 767px)")
  const contentRef = useRef(null)
  const [contentHeight, setContentHeight] = useState("auto")
  const {
    subtitleSupportedLangs,
    subtitleSelectedLanguage,
    isSubtitleActive,
    startSubtitles,
    changeSubtitleLanguage,
    setShowLayout,
  } = useGlobalVideoCall()

  const [showGameSetup, setShowGameSetup] = useState(false)
  const [showGameHistory, setShowGameHistory] = useState(false)
  const [showMobileSettings, setShowMobileSettings] = useState(false)
  const [showSubtitlePicker, setShowSubtitlePicker] = useState(false)
  const [showThemePicker, setShowThemePicker] = useState(false)
  const [wasMoreMenuOpen, setWasMoreMenuOpen] = useState(showMoreMenu)

  // Reset inner submenus when the menu closes, adjusted during render so the
  // reset never triggers a cascading effect render.
  if (showMoreMenu !== wasMoreMenuOpen) {
    setWasMoreMenuOpen(showMoreMenu)
    if (!showMoreMenu) {
      setShowSubtitlePicker(false)
      setShowThemePicker(false)
      setShowMobileSettings(false)
    }
  }

  // Measure inner menu height so switching between main menu and submenus
  // morphs the card height smoothly using M3 spatial tokens.
  useEffect(() => {
    if (!showMoreMenu || isMobile) return undefined
    const el = contentRef.current
    if (!el || typeof ResizeObserver === "undefined") return undefined
    setContentHeight(el.scrollHeight + 2)
    const observer = new ResizeObserver(() => {
      setContentHeight(el.scrollHeight + 2)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [showMoreMenu, isMobile])

  // ISS-86: Escape closes the innermost open view, then the menu itself
  useEffect(() => {
    if (!showMoreMenu) return undefined
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return
      if (showSubtitlePicker) {
        setShowSubtitlePicker(false)
        return
      }
      if (showThemePicker) {
        setShowThemePicker(false)
        return
      }
      if (showMobileSettings) {
        setShowMobileSettings(false)
        return
      }
      setShowMoreMenu(false)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [
    showMoreMenu,
    showSubtitlePicker,
    showThemePicker,
    showMobileSettings,
    setShowMoreMenu,
  ])

  return (
    <>
      <AnimatePresence>
        {showMoreMenu && (
          <>
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-40 bg-black/40 md:bg-transparent"
              onClick={() => setShowMoreMenu(false)}
            />
            <Motion.div
              variants={moreMenuVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="fixed inset-0 md:absolute md:inset-x-auto md:inset-y-auto md:bottom-[110%] md:right-0 z-50 md:mb-2 md:min-w-64 md:max-w-80 w-full origin-bottom"
            >
              <Motion.div
                initial={false}
                animate={isMobile ? undefined : { height: contentHeight }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        height: {
                          ease: SETTLE_EASE,
                          duration: M3_MOTION.standard.effects.default.duration,
                        },
                      }
                }
                style={{ transformOrigin: "bottom" }}
                className="w-full h-full md:h-auto overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:max-h-[calc(100dvh-140px)] rounded-none md:rounded-xl border-0 md:border md:border-border dark:md:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] text-foreground dark:text-white shadow-none md:shadow-lg pb-safe md:pb-0"
              >
                <div ref={contentRef} className="h-full md:h-auto">
                  <AnimatePresence mode="wait" initial={false}>
                  {showThemePicker ? (
                    <FluentAnimation
                      key="theme-picker"
                      animationKey="theme-picker"
                      {...SUBMENU_ANIMATION_PROPS}
                    >
                      <div className="flex flex-col w-full">
                        {/* Mobile Top Navigation Header (matching SubtitleLanguagePicker) */}
                        <div className="flex md:hidden items-center gap-1 border-b border-[#F0F0F0] dark:border-[#3F3F3F] h-16 px-1 text-gray-800 dark:text-white">
                          <IconButton
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowThemePicker(false)}
                            title={t?.common?.back || "Back"}
                          >
                            <ArrowLeft />
                          </IconButton>
                          <span className="text-xl font-bold truncate">
                            {t?.nav?.themeTitle || "Giao diện"}
                          </span>
                        </div>

                        {/* Desktop Header */}
                        <div className="hidden md:block border-b border-border dark:border-[#3F3F3F] pt-[2px] pb-[2px]">
                          <MenuItem
                            icon={<ArrowLeft />}
                            label={
                              <span className="font-semibold text-gray-900 dark:text-white">
                                {t?.nav?.themeTitle || "Giao diện"}
                              </span>
                            }
                            onClick={() => setShowThemePicker(false)}
                            roundedClass="group-first:rounded-t-xl rounded-b"
                          />
                        </div>

                        <div className="flex flex-col w-full md:py-[2px]">
                          {[
                            {
                              key: "light",
                              icon: Sun,
                              label: t?.nav?.themeLight || "Sáng",
                            },
                            {
                              key: "dark",
                              icon: Moon,
                              label: t?.nav?.themeDark || "Tối",
                            },
                            {
                              key: "system",
                              icon: SunMoon,
                              label: t?.nav?.themeSystem || "Hệ thống",
                            },
                          ].map((option, index, arr) => {
                            const OptionIcon = option.icon
                            const isSelected = theme === option.key
                            return isMobile ? (
                              <ListItem
                                key={option.key}
                                onClick={() => setTheme(option.key)}
                                selected={isSelected}
                                hoverEffect={true}
                                leftContent={<OptionIcon size={20} />}
                                rightContent={<Radio checked={isSelected} />}
                                className="w-full h-12 min-h-[48px]"
                                contentClassName="px-4"
                              >
                                <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                  {option.label}
                                </span>
                              </ListItem>
                            ) : (
                              <MenuItem
                                key={option.key}
                                icon={<OptionIcon size={20} />}
                                label={option.label}
                                isSelected={isSelected}
                                rightContent={<Radio checked={isSelected} />}
                                onClick={() => setTheme(option.key)}
                                isFirst={false}
                                isLast={index === arr.length - 1}
                              />
                            )
                          })}
                        </div>
                      </div>
                    </FluentAnimation>
                  ) : !showSubtitlePicker ? (
                    <FluentAnimation
                      key="main-menu"
                      animationKey="main-menu"
                      direction="right"
                      distance={15}
                      exit={true}
                      duration={0.2}
                      className="w-full h-full md:h-auto"
                    >
                      <MoreMenuDesktopView
                        setShowMoreMenu={setShowMoreMenu}
                        setShowGameSetup={setShowGameSetup}
                        setShowGameHistory={setShowGameHistory}
                        setShowSubtitlePicker={setShowSubtitlePicker}
                        setShowThemePicker={setShowThemePicker}
                      />

                      <MoreMenuMobileView
                        setShowMoreMenu={setShowMoreMenu}
                        showMobileSettings={showMobileSettings}
                        setShowMobileSettings={setShowMobileSettings}
                        setShowGameSetup={setShowGameSetup}
                        setShowGameHistory={setShowGameHistory}
                        setShowSubtitlePicker={setShowSubtitlePicker}
                        setShowThemePicker={setShowThemePicker}
                        setShowChooseLayout={setShowLayout}
                      />
                    </FluentAnimation>
                  ) : (
                    <FluentAnimation
                      key="subtitle-picker"
                      animationKey="subtitle-picker"
                      {...SUBMENU_ANIMATION_PROPS}
                    >
                      <SubtitleLanguagePicker
                        languages={subtitleSupportedLangs}
                        selectedLanguage={subtitleSelectedLanguage}
                        label={
                          t?.rooms?.videoCall?.controls?.selectSubtitleLanguage
                        }
                        languageNames={t?.rooms?.videoCall?.subtitleLanguages}
                        onSelect={(lang) => {
                          if (isSubtitleActive) {
                            changeSubtitleLanguage(lang)
                          } else {
                            startSubtitles(lang)
                          }
                          setShowSubtitlePicker(false)
                          setShowMoreMenu(false)
                        }}
                        onBack={() => setShowSubtitlePicker(false)}
                        backLabel={
                          t?.rooms?.videoCall?.controls?.back || "Back"
                        }
                        onClose={() => setShowSubtitlePicker(false)}
                        className="w-full bg-transparent text-foreground dark:text-white"
                      />
                    </FluentAnimation>
                  )}
                  </AnimatePresence>
                </div>
              </Motion.div>
            </Motion.div>
          </>
        )}
      </AnimatePresence>

      <GameSetupModal
        open={showGameSetup}
        onClose={() => setShowGameSetup(false)}
      />

      <GameHistoryModal
        open={showGameHistory}
        onClose={() => setShowGameHistory(false)}
        roomName={roomId}
      />
    </>
  )
}

export default ControlBarMoreMenu

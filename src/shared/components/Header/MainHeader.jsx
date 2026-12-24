import React, { useState, useEffect } from "react"
import { Menu, LayoutGrid } from "lucide-react"
import HeaderUserControls from "./HeaderUserControls"
import HeaderGuestControls from "./HeaderGuestControls"
import GuestSettingsControls from "./GuestSettingsControls"
import LanguageSwitcher from "@/shared/components/ui/LanguageSwitcher"
import ThemeToggle from "@/shared/components/ui/ThemeToggle"
import { useAuth } from "@/features/auth"
import { useLanguage } from "@/shared/context/LanguageContext"

// Extracted Components
import CommunitySwitcher from "./CommunitySwitcher"
import OnlinePresence from "./OnlinePresence"
import HeaderSearchBar from "./HeaderSearchBar"
import HeaderRewardsWidget from "@/features/points-and-offers/components/HeaderRewardsWidget"
import { Link, useLocation } from "react-router-dom"
import { MainLogo, MainLogoDark, IconLogo } from "@/shared/assets/icons/logo"
import { IconButton } from "../ui/buttons"

const MainHeader = ({ onGetStarted, onMenuClick, showSidebar = true }) => {
  const { isAuthenticated: isLoggedIn } = useAuth()
  const { t } = useLanguage()
  const location = useLocation()

  const [scrolled, setScrolled] = useState(false)

  const handleDrawerToggle = () => {
    if (onMenuClick) {
      onMenuClick()
    }
  }

  useEffect(() => {
    let ticking = false
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 10)
          ticking = false
        })
        ticking = true
      }
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <header
      className={`sticky top-0 z-40 h-14 transition-shadow duration-200 border-b border-border dark:border-darkBorder ${
        scrolled
          ? "bg-white/90 dark:bg-[#0F0F0F]/90 backdrop-blur-md shadow-sm"
          : "bg-white dark:bg-[#0F0F0F]"
      }`}
    >
      <div className="flex w-full h-full items-center justify-between gap-1 sm:gap-2 px-1.5 sm:px-4">
        {/* Left Section: Mobile Menu + Community Switcher + Online count */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
          {showSidebar && (
            <IconButton
              onClick={handleDrawerToggle}
              variant="ghost"
              className="lg:hidden shrink-0 !h-11 !w-11 sm:!h-12 sm:!w-12"
              data-tour="mobile-menu-trigger"
            >
              <Menu />
            </IconButton>
          )}

          {/* Logo */}
          <Link
            to="/"
            className={`flex items-center gap-2 shrink-0 min-h-[44px] ${
              showSidebar ? "lg:hidden" : "flex"
            }`}
          >
            <img src={IconLogo} alt="Cat Speak" className="h-7 w-7" />
            <img
              src={MainLogo}
              alt="Cat Speak"
              className="h-6 w-auto hidden sm:block dark:hidden"
            />
            <img
              src={MainLogoDark}
              alt="Cat Speak"
              className="h-6 w-auto hidden dark:sm:block"
            />
          </Link>

          {/* Learning path title or Community Switcher */}
          {location.pathname.includes("/learning-path") ? (
            <div className="hidden lg:flex items-center gap-2.5 min-w-0">
              <LayoutGrid className="w-5 h-5 shrink-0 text-cath-red-700 dark:text-[#FF7A8A]" />
              <span className="text-base font-bold text-gray-900 dark:text-white tracking-tight truncate">
                {t?.nav?.learningPath || "Lộ trình 5 ngày"}
              </span>
            </div>
          ) : (
            <>
              {/* Community Switcher Dropdown (Desktop only, drawer handles mobile/tablet) */}
              {showSidebar && (
                <div className="hidden lg:block shrink-0" data-tour="community-switcher">
                  <CommunitySwitcher />
                </div>
              )}

              {/* Online User Count */}
              <OnlinePresence />
            </>
          )}
        </div>

        {/* Right Section: Search + Filter + Lang + User */}
        {/* shrink-0: giữ cụm điều khiển bên phải không co đè sang trái lên OnlinePresence */}
        <div className="flex shrink-0 items-center justify-end gap-0.5 sm:gap-1.5">
          <HeaderRewardsWidget />
          {/* Search */}
          <div data-tour="header-search-filter">
            <HeaderSearchBar />
          </div>

          {isLoggedIn ? (
            <>
              {/* Language flag */}
              <div className="hidden md:block" data-tour="language-switcher">
                <LanguageSwitcher />
              </div>

              {/* Theme Toggle - Visible on md screens, centralized inside profile on smaller screens */}
              <div className="hidden md:block">
                <ThemeToggle />
              </div>

              <HeaderUserControls />
            </>
          ) : (
            <>
              <GuestSettingsControls />
              <HeaderGuestControls onGetStarted={onGetStarted} />
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export default MainHeader

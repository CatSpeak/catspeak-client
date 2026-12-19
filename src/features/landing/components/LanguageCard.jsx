import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowRight, GraduationCap } from "lucide-react"
import { China, UK, Japan, VietNam } from "@/shared/assets/icons/flags"
import { MainLogo, MainLogoDark } from "@/shared/assets/icons/logo"
import { useLanguage } from "@/shared/context/LanguageContext.jsx"
import { useTheme } from "@/shared/context/ThemeContext"

const languages = [
  {
    code: "zh",
    name: "China",
    labelKey: "china",
    flag: China,
    className: "left-[9%] top-[43%]",
  },
  {
    code: "en",
    name: "English",
    labelKey: "english",
    flag: UK,
    className: "left-[52%] top-[43%]",
  },
  {
    code: "ja",
    name: "Japan",
    labelKey: "japan",
    flag: Japan,
    className: "left-[9%] top-[69%]",
  },
  {
    code: "vi",
    name: "Việt Nam",
    labelKey: "vietnam",
    flag: VietNam,
    className: "left-[52%] top-[69%]",
  },
]

const SUPPORTED_COMMUNITIES = ["zh", "en", "ja", "vi"]

export default function LanguageCard({ onCommunityChange }) {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const { isDark } = useTheme()

  const [activeCommunity, setActiveCommunity] = useState(() => {
    if (typeof window === "undefined") return "zh"
    const saved = localStorage.getItem("communityLanguage")
    return SUPPORTED_COMMUNITIES.includes(saved) ? saved : "zh"
  })

  const promptText =
    t?.header?.whichLanguagePrompt || "Bạn muốn học ngôn ngữ nào?"

  const activeConfig =
    languages.find((item) => item.code === activeCommunity) || languages[0]
  const activeLabel =
    t?.header?.countries?.[activeConfig.labelKey] ||
    t?.landing?.hero?.countries?.[activeConfig.labelKey] ||
    activeConfig.name
  const enterLabel = (
    t?.header?.enterCommunity || "Vào cộng đồng {{language}}"
  ).replace("{{language}}", activeLabel)

  const handleSelect = (code) => {
    const target = SUPPORTED_COMMUNITIES.includes(code) ? code : "zh"
    setActiveCommunity(target)
    localStorage.setItem("communityLanguage", target)
    if (onCommunityChange) onCommunityChange(target)
  }

  const handleProceed = () => {
    localStorage.setItem("communityLanguage", activeCommunity)
    navigate(`/${activeCommunity}/community`)
  }

  return (
    <div className="flex justify-center items-center py-2 sm:py-6 md:py-8 lg:py-4 xl:py-8 h-[280px] sm:h-[340px] md:h-[380px] lg:h-[420px] xl:h-[480px] w-full max-w-full overflow-visible select-none">
      {/* 3D Perspective Viewport */}
      <div
        className="relative scale-[0.48] sm:scale-[0.6] md:scale-[0.7] lg:scale-[0.72] xl:scale-[0.78] 2xl:scale-[0.9] transition-transform duration-300 origin-center"
        style={{ perspective: "1400px" }}
      >
        {/* ═══════════════════════════════════════════════════ */}
        {/* SOFT AMBIENT GROUND CONTACT SHADOW                  */}
        {/* ═══════════════════════════════════════════════════ */}
        <div
          className="absolute inset-0 pointer-events-none rounded-[50px] transition-all duration-300"
          style={{
            transform:
              "rotateX(55deg) rotateZ(-45deg) translateZ(-35px) translate(-6px, 16px) scale(0.96)",
            background: isDark
              ? "rgba(0, 0, 0, 0.75)"
              : "rgba(100, 116, 139, 0.14)",
            filter: isDark ? "blur(24px)" : "blur(30px)",
            boxShadow: isDark
              ? "-14px 28px 52px rgba(0, 0, 0, 0.95), -22px 44px 76px rgba(0, 0, 0, 0.85)"
              : "-8px 18px 36px rgba(100, 116, 139, 0.12), -14px 28px 50px rgba(148, 163, 184, 0.08)",
          }}
        />

        {/* ═══════════════════════════════════════════════════ */}
        {/* MAIN 3D SOLID SLAB OBJECT                           */}
        {/* ═══════════════════════════════════════════════════ */}
        <div
          className="relative h-[420px] w-[650px] overflow-visible rounded-[42px] transition-all duration-300"
          style={{
            transformStyle: "preserve-3d",
            transform: "rotateX(55deg) rotateZ(-45deg)",
            background: isDark
              ? "linear-gradient(145deg, #18191E 0%, #131417 50%, #0E0F11 100%)"
              : "linear-gradient(145deg, #ffffff 0%, #fcfdfe 55%, #f5f7fb 100%)",
            boxShadow: isDark
              ? `
                0 0 0 1px rgba(255, 255, 255, 0.07),
                -1px 1px 0 #22242B,
                -2px 2px 0 #1C1D23,
                -3px 3px 0 #16171C,
                -4px 4px 0 #111215,
                -5px 5px 0 #0C0D0F,
                -6px 6px 0 #09090B,
                -7px 7px 0 #060608,
                -8px 8px 0 #030304,
                -10px 20px 36px -4px rgba(0, 0, 0, 0.85),
                -18px 38px 64px -6px rgba(0, 0, 0, 0.7),
                0 14px 40px rgba(0, 0, 0, 0.55),
                inset 0 1px 1px rgba(255, 255, 255, 0.1),
                inset 0 -1px 2px rgba(0, 0, 0, 0.7)
              `
              : `
                0 0 0 1px rgba(226, 232, 240, 0.9),
                -1px 1px 0 #e6ecf5,
                -2px 2px 0 #dbe3f0,
                -3px 3px 0 #d0daea,
                -4px 4px 0 #c3cfe4,
                -5px 5px 0 #b7c5dc,
                -6px 6px 0 #aab9d3,
                -7px 7px 0 #9eafcb,
                -8px 8px 0 #93a4c3,
                -8px 16px 32px -4px rgba(100, 116, 139, 0.14),
                -16px 30px 54px -6px rgba(100, 116, 139, 0.1),
                0 12px 32px rgba(15, 23, 42, 0.05),
                inset 0 2px 1px rgba(255, 255, 255, 1),
                inset 0 -1px 2px rgba(226, 232, 240, 0.55)
              `,
          }}
        >
          {/* Top Surface Specular Sheen */}
          <div
            className="absolute inset-x-8 top-2 h-[2px] rounded-full pointer-events-none transition-all duration-300"
            style={{
              background: isDark
                ? "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.03) 20%, rgba(255, 255, 255, 0.12) 50%, rgba(255, 255, 255, 0.03) 80%, transparent 100%)"
                : "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.95) 25%, rgba(255, 255, 255, 1) 50%, rgba(255, 255, 255, 0.95) 75%, transparent 100%)",
            }}
          />

          {/* ═══════════════════════════════════════════════════ */}
          {/* 1. CATSPEAK 3D LOGO                                 */}
          {/* ═══════════════════════════════════════════════════ */}
          <div
            className="absolute left-[58px] top-[34px]"
            style={{
              transform: "translateZ(8px)",
            }}
          >
            <img
              src={isDark ? MainLogoDark : MainLogo}
              alt="CatSpeak"
              className="w-[116px] transition-all duration-300"
              style={{
                filter: isDark
                  ? "drop-shadow(-1px 2px 3px rgba(0, 0, 0, 0.8)) drop-shadow(-2px 4px 8px rgba(0, 0, 0, 0.5))"
                  : "drop-shadow(-1px 2px 2px rgba(15, 23, 42, 0.1)) drop-shadow(-2px 4px 6px rgba(15, 23, 42, 0.05))",
              }}
            />
          </div>

          {/* ═══════════════════════════════════════════════════ */}
          {/* 2. GRADUATION CAP BUBBLE + LANGUAGE PROMPT          */}
          {/* ═══════════════════════════════════════════════════ */}
          <div
            className="absolute left-[58px] top-[88px] right-[108px] flex items-center gap-3.5"
            style={{
              transform: "translateZ(7px)",
            }}
          >
            <div
              className={`relative flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl border transition-colors ${
                isDark
                  ? "bg-[#23203A] border-[#6366F1]/30 text-[#A5B4FC]"
                  : "bg-gradient-to-br from-[#EEF2FF] to-[#E0E7FF] border-[#C7D2FE] text-[#4F46E5]"
              }`}
              style={{
                boxShadow: isDark
                  ? "-2px 3px 0 #151326, 0 6px 14px rgba(0, 0, 0, 0.5)"
                  : "-2px 3px 0 #CBD5F5, 0 6px 14px rgba(79, 70, 229, 0.12), inset 0 1.5px 0 rgba(255, 255, 255, 0.9)",
              }}
            >
              <GraduationCap className="h-6 w-6" strokeWidth={2.2} />
              <span
                aria-hidden="true"
                className={`absolute -bottom-1.5 left-3.5 h-3 w-3 rotate-45 border-b border-r ${
                  isDark
                    ? "bg-[#23203A] border-[#6366F1]/30"
                    : "bg-[#E0E7FF] border-[#C7D2FE]"
                }`}
              />
            </div>

            <h2
              className={`text-[24px] font-extrabold leading-tight tracking-[-0.02em] ${
                isDark ? "text-gray-100" : "text-[#1E2430]"
              }`}
              style={{
                textShadow: isDark
                  ? "0 2px 6px rgba(0, 0, 0, 0.65)"
                  : "0 1px 0 rgba(255, 255, 255, 0.9)",
              }}
            >
              {promptText}
            </h2>
          </div>

          {/* ═══════════════════════════════════════════════════ */}
          {/* 3. 3D CIRCULAR RUBY PROCEED BUTTON (→)              */}
          {/* ═══════════════════════════════════════════════════ */}
          <button
            type="button"
            onClick={handleProceed}
            aria-label={enterLabel}
            title={enterLabel}
            className="absolute right-[38px] top-[28px] cursor-pointer group/arrow focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B91C1C] rounded-full"
            style={{
              transformStyle: "preserve-3d",
            }}
          >
            <div
              className={`relative flex h-[54px] w-[54px] items-center justify-center rounded-full border transition-all duration-200 group-active/arrow:translate-y-1 group-hover/arrow:scale-105 ${
                isDark ? "border-white/20" : "border-white/40"
              }`}
              style={{
                transform: "translateZ(9px)",
                background: isDark
                  ? "linear-gradient(145deg, #D92338 0%, #9E1120 55%, #6E0914 100%)"
                  : "linear-gradient(145deg, #DC2626 0%, #A90016 55%, #7F0909 100%)",
                boxShadow: isDark
                  ? `
                    -1px 1px 0 #690B15,
                    -2px 2px 0 #50070F,
                    -3px 3px 0 #39040A,
                    -4px 4px 0 #240206,
                    -4px 8px 16px rgba(0, 0, 0, 0.7),
                    0 4px 14px rgba(217, 35, 56, 0.3),
                    inset 0 1.5px 0 rgba(255, 255, 255, 0.35)
                  `
                  : `
                    -1px 1px 0 #8A0F0D,
                    -2px 2px 0 #7A0907,
                    -3px 3px 0 #6e0806,
                    -4px 4px 0 #600705,
                    -5px 5px 0 #520604,
                    -4px 8px 16px rgba(145, 11, 9, 0.24),
                    inset 0 1.5px 0 rgba(255, 255, 255, 0.55)
                  `,
              }}
            >
              <ArrowRight
                className="h-6 w-6 text-white transition-transform duration-200 group-hover/arrow:translate-x-0.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </div>
          </button>

          {/* ═══════════════════════════════════════════════════ */}
          {/* 4. SOLID 3D PUSHABLE LANGUAGE BUTTONS               */}
          {/* ═══════════════════════════════════════════════════ */}
          {languages.map((item) => {
            const isSelected = activeCommunity === item.code
            const label =
              t?.header?.countries?.[item.labelKey] ||
              t?.landing?.hero?.countries?.[item.labelKey] ||
              item.name

            return (
              <button
                type="button"
                key={item.code}
                aria-pressed={isSelected}
                onClick={() => handleSelect(item.code)}
                className={`absolute ${item.className} group/lang cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C] rounded-full`}
                style={{
                  transformStyle: "preserve-3d",
                }}
              >
                {/* Unified Solid 3D Pill Button */}
                <div
                  className={`relative flex w-[238px] items-center gap-3.5 rounded-full px-5 py-3.5 transition-all duration-150 ease-out select-none ${
                    isSelected
                      ? isDark
                        ? "bg-gradient-to-b from-[#2A0F13] to-[#1C0A0D] border-2 border-[#FF7A8A]/80 shadow-[0_0_16px_rgba(179,29,46,0.28)]"
                        : "bg-gradient-to-b from-[#ffffff] to-[#fff8f8] border-2 border-[#B91C1C] shadow-[0_0_20px_rgba(185,28,28,0.14)]"
                      : isDark
                      ? "bg-gradient-to-b from-[#202228] to-[#17181D] border border-white/10 hover:border-white/20 hover:brightness-105"
                      : "bg-gradient-to-b from-[#ffffff] to-[#f8fafc] border border-slate-200/90 hover:border-slate-300 hover:brightness-[1.01]"
                  }`}
                  style={{
                    transform: isSelected
                      ? "translateZ(4px)"
                      : "translateZ(8px)",
                    boxShadow: isSelected
                      ? isDark
                        ? `
                          -0.5px 0.5px 0 #6E121C,
                          -1px 1px 0 #520D15,
                          -2px 2px 0 #3A090F,
                          0 3px 10px rgba(179, 29, 46, 0.28),
                          inset 0 1px 0 rgba(255, 120, 140, 0.25),
                          inset 0 -1px 0 rgba(0, 0, 0, 0.6)
                        `
                        : `
                          -0.5px 0.5px 0 #b91c1c,
                          -1px 1px 0 #991b1b,
                          -2px 2px 0 #7f1d1d,
                          0 4px 10px rgba(185, 28, 28, 0.14),
                          inset 0 1.5px 0 rgba(255,255,255,1),
                          inset 0 -1px 0 rgba(185,28,28,0.06)
                        `
                      : isDark
                      ? `
                        -1px 1px 0 #2B2D36,
                        -2px 2px 0 #21232A,
                        -3px 3px 0 #18191E,
                        -4px 4px 0 #101115,
                        -5px 5px 0 #0A0A0D,
                        -3px 6px 12px -2px rgba(0, 0, 0, 0.65),
                        -6px 12px 20px -4px rgba(0, 0, 0, 0.5),
                        0 4px 10px rgba(0, 0, 0, 0.35),
                        inset 0 1px 0 rgba(255, 255, 255, 0.1)
                      `
                      : `
                        -1px 1px 0 #e6ecf5,
                        -2px 2px 0 #d5dfee,
                        -3px 3px 0 #c5d1e4,
                        -4px 4px 0 #b5c4db,
                        -5px 5px 0 #a5b6d1,
                        -3px 6px 12px -2px rgba(100, 116, 139, 0.12),
                        -6px 12px 20px -4px rgba(100, 116, 139, 0.08),
                        0 4px 10px rgba(15, 23, 42, 0.04),
                        inset 0 1.5px 0 rgba(255,255,255,1)
                      `,
                  }}
                >
                  {/* Flag Token */}
                  <div className="relative flex-shrink-0">
                    <img
                      src={item.flag}
                      alt=""
                      className={`h-9 w-9 rounded-full object-cover shadow-sm ${
                        isDark ? "ring-1 ring-white/10" : "ring-1 ring-black/5"
                      }`}
                    />
                  </div>

                  {/* Language Text */}
                  <div className="flex flex-col flex-1 min-w-0">
                    <span
                      className={`text-base font-extrabold whitespace-nowrap transition-colors duration-150 ${
                        isSelected
                          ? isDark
                            ? "text-[#FF7A8A]"
                            : "text-[#910B09]"
                          : isDark
                          ? "text-gray-200 group-hover/lang:text-[#FF7A8A]"
                          : "text-gray-800 group-hover/lang:text-[#910B09]"
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

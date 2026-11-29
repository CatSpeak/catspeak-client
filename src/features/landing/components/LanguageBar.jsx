import { VietNam, China, UK, Japan } from "@/shared/assets/icons/flags"
import { useLanguage } from "@/shared/context/LanguageContext.jsx"
import { useNavigate } from "react-router-dom"

const LanguageBar = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const countries = t?.landing?.hero?.countries || t.home?.countries || {}

  const languages = [
    { flag: China, name: t.home.countries.china || "Trung Quốc", code: "zh" },
    { flag: UK, name: t.home.countries.usa || "Anh", code: "en" },
    { flag: Japan, name: t.home.countries.japan || "Nhật Bản", code: "ja" },
    {
      flag: VietNam,
      name: countries.vietnam || "Việt Nam",
      code: "vi",
    },
  ]

  const handleNavigation = (code) => {
    localStorage.setItem("communityLanguage", code)
    navigate(`/${code}/community`)
  }

  return (
    <div className="relative z-10 mt-4 px-4 sm:mt-6 sm:px-6 md:absolute md:top-auto md:-bottom-14 md:mt-0 md:left-0 md:px-10">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-4 md:max-w-6xl">
        {languages.map((lang) => {
          return (
            <div
              key={lang.code}
              onClick={() => handleNavigation(lang.code)}
              className="relative flex items-center gap-3 sm:gap-4 rounded-[12px] sm:rounded-[16px] bg-white p-4 sm:p-5 shadow-[0_12px_30px_rgba(0,0,0,0.12)] transition hover:shadow-xl cursor-pointer dark:bg-[#1A1A1A]"
            >
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center overflow-hidden rounded-full bg-white">
                <img
                  src={lang.flag}
                  alt={lang.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-base sm:text-lg font-semibold text-gray-800 dark:text-gray-100">
                {lang.name}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default LanguageBar

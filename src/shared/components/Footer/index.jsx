import { Clock3, ExternalLink, Mail, Phone } from "lucide-react"
import { MainLogo } from "@/shared/assets/icons/logo"
import { useLanguage } from "@/shared/context/LanguageContext.jsx"
import FooterBottom from "./FooterBottom"

const QUICK_LINKS = [
  { key: "learningBarriers", label: "Vấn đề người học", href: "/#learning-barriers" },
  { key: "solutions", label: "Giải pháp CAT SPEAK", href: "/#catspeak-solutions" },
  {
    key: "coreFeatures",
    label: "Tính năng cốt lõi (Room 1-1, AI)",
    href: "/#core-features",
  },
  { key: "howItWorks", label: "Cách hoạt động", href: "/#how-it-works" },
  {
    key: "methodComparison",
    label: "So sánh phương pháp học",
    href: "/#solutions",
  },
  { key: "faq", label: "Câu hỏi thường gặp (FAQ)", href: "/#faq" },
  { key: "systemStatus", label: "Trạng thái hệ thống", href: "/#contact" },
]

const Footer = () => {
  const { t } = useLanguage()
  const footerText = t?.footer || {}
  const currentYear = new Date().getFullYear()
  const copyrightTemplate =
    footerText.copyrightNotice ||
    "© {year} CAT SPEAK Community. Bản quyền thuộc về CAT SPEAK."

  return (
    <footer
      id="contact"
      className="scroll-mt-[72px] border-t border-white/10 bg-[#242424] text-white"
    >
      <div className="mx-auto max-w-[1226px] px-6 pb-7 pt-10 sm:px-8 lg:px-6 xl:px-0">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[34%_18%_32%] lg:justify-between lg:gap-0">
          <div>
            <a
              href="/"
              aria-label={footerText.logoAriaLabel || "CAT SPEAK - Trang chủ"}
              className="inline-flex h-12 w-[152px] items-center justify-center rounded-lg bg-white px-3"
            >
              <img src={MainLogo} alt="CAT SPEAK" className="h-auto w-32" />
            </a>
            <p className="mt-5 max-w-[390px] text-sm leading-[1.7] text-gray-300">
              {footerText.description ||
                "Nền tảng cộng đồng luyện nói 4 ngôn ngữ Anh - Trung - Nhật - Việt cùng người thật và AI linh hoạt theo nhu cầu. Biến kiến thức thành những cuộc trò chuyện thực tế."}
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-gray-400">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
              <span>
                {footerText.statusOnline ||
                  "Trạng thái: Nền tảng đang hoạt động trực tuyến 24/7"}
              </span>
            </div>
          </div>

          <nav
            aria-label={
              footerText.quickNavigationTitle || "Điều hướng nhanh"
            }
          >
            <h2 className="text-xs font-bold uppercase tracking-wide text-white">
              {footerText.quickNavigationTitle || "Điều hướng nhanh"}
            </h2>
            <ul className="mt-4 space-y-2">
              {QUICK_LINKS.map(({ key, label, href }) => (
                <li key={key}>
                  <a
                    href={href}
                    className="text-xs text-gray-300 transition-colors hover:text-white"
                  >
                    {footerText.quickLinks?.[key] || label}
                  </a>
                </li>
              ))}
            </ul>
            <a
              href="/contact"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-amber-400 transition-colors hover:text-amber-300"
            >
              {footerText.contactPageLink || "Trang liên hệ & hợp tác"}
              <span aria-hidden="true">→</span>
            </a>
          </nav>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-white">
              {footerText.officialContactTitle ||
                "Thông tin liên hệ & kênh chính thức"}
            </h2>
            <ul className="mt-4 space-y-2.5 text-xs text-gray-300">
              <li>
                <a
                  href="mailto:catspeak.vn@gmail.com"
                  className="inline-flex items-center gap-3 transition-colors hover:text-white"
                >
                  <Mail className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  catspeak.vn@gmail.com
                </a>
              </li>
              <li>
                <a
                  href="tel:0868192604"
                  className="inline-flex items-center gap-3 transition-colors hover:text-white"
                >
                  <Phone className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  0868 192 604
                </a>
              </li>
              <li>
                <a
                  href="https://www.facebook.com/CatSpeak"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 transition-colors hover:text-white"
                >
                  <ExternalLink
                    className="h-4 w-4 text-amber-400"
                    aria-hidden="true"
                  />
                  facebook.com/CatSpeak
                </a>
              </li>
            </ul>
            <p className="mt-5 inline-flex items-center gap-2 text-[11px] text-gray-400">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              {footerText.supportHours ||
                "Thời gian hỗ trợ: 08:30 - 21:00 (Thứ Hai - Chủ Nhật)"}
            </p>
          </div>
        </div>

        <div className="mt-14 border-t border-white/10 pt-4">
          <div className="flex flex-col items-start justify-between gap-4 text-xs text-gray-400 sm:flex-row sm:items-center">
            <p>{copyrightTemplate.replace("{year}", String(currentYear))}</p>
            <FooterBottom />
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer

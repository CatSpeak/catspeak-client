import Marquee from "react-fast-marquee"
import { Building2, Handshake } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  CLBNhatTrungFPTUHCM,
  CulturalRoots,
  EAC,
  EnglishLanguageFPTU,
  EZTalking,
  FPTUniversity,
  Go4AILife,
  GoCuaTraiTrung,
  HubNetworkHCMC,
  ITESOL,
  IntracomUniversity,
  JCITrevi,
  LightLearning,
  MeduEnglish,
  NgayHoiKhoiNghiep,
  SinopathChinese,
  SipAndShare,
  SpeakUpGlobal,
  ThongNgonHoiQuan,
  VietDStudentStartupClub,
  WilliamsLanternHanNgu,
} from "@/features/landing/assets/index.jsx"

const PARTNERS = [
  { key: "vietd", name: "VietD Student Startup Club", image: VietDStudentStartupClub },
  { key: "khoi-nghiep", name: "Ngày hội Khởi nghiệp Đổi mới Sáng tạo", image: NgayHoiKhoiNghiep },
  { key: "nhat-trung-fptu", name: "CLB Nhật – Trung, FPT University HCM", image: CLBNhatTrungFPTUHCM },
  { key: "sinopath", name: "Sinopath Chinese", image: SinopathChinese },
  { key: "english-fptu", name: "English Language – FPT University", image: EnglishLanguageFPTU },
  { key: "williams-lantern", name: "William's Lantern Hán Ngữ", image: WilliamsLanternHanNgu },
  { key: "go-cua-trai-trung", name: "Gõ Cửa Trại Trung", image: GoCuaTraiTrung },
  { key: "hub-network", name: "HUB Network HCMC", image: HubNetworkHCMC },
  { key: "eztalking", name: "EZTalking", image: EZTalking },
  { key: "go4ai-life", name: "Go4AI Life", image: Go4AILife },
  { key: "eac", name: "EAC", image: EAC },
  { key: "thong-ngon", name: "Thông Ngôn Hội Quán", image: ThongNgonHoiQuan },
  { key: "sip-share", name: "Sip & Share", image: SipAndShare },
  { key: "speak-up-global", name: "Speak Up Global", image: SpeakUpGlobal },
  { key: "jci-trevi", name: "JCI Trevi", image: JCITrevi },
  { key: "cultural-roots", name: "Cultural Roots, Global Reach", image: CulturalRoots },
  { key: "fpt-university", name: "FPT University (FPT Education)", image: FPTUniversity },
  { key: "intracom", name: "Intracom University", image: IntracomUniversity },
  { key: "light-learning", name: "Light Learning", image: LightLearning },
  { key: "medu-english", name: "Medu English", image: MeduEnglish },
  { key: "i-tesol", name: "I-TESOL", image: ITESOL },
]

const PartnerNetworkSection = () => {
  const { t } = useLanguage()
  const sectionT = t?.landing?.partnerNetwork || {}

  return (
    <section className="w-full overflow-hidden border-y border-[#e5e5e5] bg-[#f7f7f7] text-[#171717] transition-colors dark:border-white/10 dark:bg-[#0d0e11] dark:text-white">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-5 px-4 py-9 sm:px-6 sm:py-11 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:py-14">
        <div className="max-w-3xl">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#b3261e] dark:text-[#ff555b]">
            <Handshake size={16} className="text-amber-400" />
            <span>
              {sectionT.eyebrow || "Đối tác & mạng lưới đồng hành"}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl lg:text-[34px]">
            {sectionT.title ||
              "Đồng hành cùng mạng lưới cộng đồng, trường học & doanh nghiệp"}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-gray-600 dark:text-gray-400 sm:text-base">
            {sectionT.description ||
              "CAT SPEAK kết nối với các câu lạc bộ học thuật, cộng đồng ngôn ngữ, trường đại học và doanh nghiệp giáo dục để mang môi trường luyện nói thực tế đến người học trẻ."}
          </p>
        </div>

        <a
          href={`mailto:catspeak.vn@gmail.com?subject=${encodeURIComponent(
            sectionT.mailSubject || "Đăng ký đối tác trường / CLB",
          )}`}
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#d6d6d6] bg-white px-4 py-3 text-sm font-semibold text-[#252525] transition-colors hover:border-[#b3261e]/40 hover:bg-[#fff8f8] dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:border-white/30 dark:hover:bg-white/15 lg:self-center"
        >
          <Building2 size={16} />
          <span>
            {sectionT.cta || "Đăng ký đối tác trường / CLB"}
          </span>
        </a>
      </div>

      <div className="border-t border-[#e5e5e5] py-4 dark:border-white/10 sm:py-5">
        <Marquee
          speed={28}
          gradient={false}
          pauseOnHover
          autoFill
          aria-label={sectionT.partnersLabel || "Mạng lưới đối tác"}
        >
          {PARTNERS.map((partner, index) => (
            <article
              key={partner.key}
              className="mx-2 flex h-[136px] w-[340px] items-center gap-3 rounded-2xl border border-[#dedede] bg-white px-3.5 shadow-sm dark:border-white/10 dark:bg-[#191a20] sm:mx-2.5 sm:w-[360px]"
            >
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#ececec] bg-white p-1.5">
                <img
                  src={partner.image}
                  alt={partner.name}
                  className="h-full w-full object-contain"
                  decoding="async"
                  draggable={false}
                />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[13px] font-bold text-gray-900 dark:text-gray-100 sm:text-sm">
                  {partner.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                  {sectionT.items?.[index]?.description}
                </p>
              </div>
            </article>
          ))}
        </Marquee>
      </div>
    </section>
  )
}

export default PartnerNetworkSection

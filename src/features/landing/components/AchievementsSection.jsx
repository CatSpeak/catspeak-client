import { createElement } from "react"
import { Award, Flag, Handshake, Medal, Rocket, Star, Trophy } from "lucide-react"
import { useLanguage } from "@/shared/context/LanguageContext"

const ACHIEVEMENT_ICONS = [Trophy, Medal, Star, Rocket, Flag, Award]

const AchievementsSection = () => {
  const { t } = useLanguage()
  const achText = t?.landing?.achievements || {}
  const items = achText.items || []

  return (
    <section className="w-full border-t border-[#e5e5e5] bg-[#f3f3f3] px-4 py-12 transition-colors dark:border-[#303030] dark:bg-[#171717] sm:px-6 sm:py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-[1280px]">
        <header className="mx-auto mb-9 max-w-[780px] text-center sm:mb-10">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#B3261E] dark:text-[#FF7A8A] sm:text-sm">
            <Trophy className="h-4 w-4 text-[#F5A623]" aria-hidden="true" />
            {achText.eyebrow || "Thành tích & Dấu ấn nổi bật"}
          </p>
          <h2 className="mx-auto mt-3 max-w-[620px] text-[clamp(2rem,4vw,3rem)] font-black leading-[1.05] tracking-[-0.04em] text-[#171717] dark:text-white">
            {achText.title || "Thành tích & Giải thưởng khẳng định chất lượng"}
          </h2>
          <p className="mx-auto mt-3 max-w-[760px] text-base leading-7 text-[#666] dark:text-gray-300 sm:text-lg">
            {achText.description ||
              "Hành trình xây dựng CAT SPEAK được ghi nhận tại các cuộc thi khởi nghiệp, chương trình ươm tạo và mạng lưới đổi mới sáng tạo trong nước."}
          </p>
        </header>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ year, badge, title, organization, description }, index) => {
            const Icon =
              ACHIEVEMENT_ICONS[index % ACHIEVEMENT_ICONS.length]

            return (
              <article
                key={title}
                className="flex min-h-[300px] flex-col rounded-2xl border border-[#dedede] bg-[#fafafa] p-5 shadow-sm transition-colors dark:border-[#3b3b3b] dark:bg-[#222]"
              >
                <div className="mb-5 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#FFE2A0] bg-[#FFF9EB] text-[#F5A623] dark:border-[#62502b] dark:bg-[#382e1e]">
                    {createElement(Icon, {
                      className: "h-6 w-6",
                      strokeWidth: 1.8,
                      "aria-hidden": true,
                    })}
                  </span>
                  <span className="rounded-lg bg-[#FFF0F0] px-3 py-1 text-xs font-semibold text-[#B3261E] dark:bg-[#3a2225] dark:text-[#ff929b]">
                    {year}
                  </span>
                </div>

                <p className="mb-2 w-fit rounded-md bg-[#FFF8E8] px-2 py-1 text-[0.65rem] font-bold tracking-wide text-[#8A4F00] dark:bg-[#382e1e] dark:text-amber-300">
                  {badge}
                </p>
                <h3 className="text-base font-bold leading-snug text-[#171717] dark:text-gray-100">
                  {title}
                </h3>
                <p className="mt-2 text-xs leading-[1.55] text-[#595959] dark:text-gray-400">
                  {organization}
                </p>
                <p className="mt-3 flex-1 text-[0.82rem] leading-[1.6] text-[#555] dark:text-gray-300">
                  {description}
                </p>
              </article>
            )
          })}
        </div>

        <p className="mx-auto mt-8 flex w-fit items-center gap-2 rounded-full border border-[#FFE2A0] bg-[#FFF9EB] px-4 py-2 text-xs font-semibold text-[#8A4F00] dark:border-[#62502b] dark:bg-[#382e1e] dark:text-amber-300 sm:text-sm">
          <Handshake className="h-4 w-4 shrink-0" aria-hidden="true" />
          {achText.sponsor || "Được HubNetwork HCM bảo trợ"}
        </p>
      </div>
    </section>
  )
}

export default AchievementsSection

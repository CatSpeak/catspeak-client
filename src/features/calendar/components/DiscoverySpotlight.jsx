import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";

import { useLanguage } from "@/shared/context/LanguageContext";
import InDevelopmentModal from "@/shared/components/ui/InDevelopmentModal";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import { getWorkshopSlides } from "@/features/workshops/data/workshopSlides";
import ChinaWorkshopModal from "@/features/workshops/components/modals/ChinaWorkshopModal";
import CommunityMeetingModal from "@/features/workshops/components/modals/CommunityMeetingModal";
import EnglishWorkshopModal from "@/features/workshops/components/modals/EnglishWorkshopModal";
import HskWorkshopModal from "@/features/workshops/components/modals/HskWorkshopModal";
import ScholarshipWorkshopModal from "@/features/workshops/components/modals/ScholarshipWorkshopModal";
import {
  getSpotlightSlidesForCommunity,
  isSafeHttpUrl,
} from "../utils/discoveryUtils";

const resolveSafeSpotlightImage = (rawUrl) => {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.includes("\\")) return null;
  for (let index = 0; index < trimmed.length; index += 1) {
    const code = trimmed.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return null;
  }
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.toLowerCase().startsWith("/api/") &&
    !trimmed.toLowerCase().startsWith("/media/")
  ) {
    return trimmed;
  }
  const resolved = getSafeMediaUrl(trimmed);
  if (!resolved) return null;
  if (isSafeHttpUrl(resolved)) return resolved;
  if (
    resolved.startsWith("/") &&
    !resolved.startsWith("//") &&
    !resolved.includes("\\")
  ) {
    return resolved;
  }
  return null;
};

const GRID_CLASS_BY_COUNT = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-3",
};

/**
 * Static, non-rotating Spotlight row for the Discovery view.
 * Shows the community's featured workshops side-by-side and reuses the
 * existing workshop modals. No auto-play, no carousel arrows.
 */
const DiscoverySpotlight = ({ slides: propSlides = [] }) => {
  const params = useParams();
  const { t, language } = useLanguage();
  const [modalType, setModalType] = useState(null);

  const lang = params?.lang || language || "vi";

  const items = useMemo(() => {
    if (!t?.workshops) return [];
    const rawSlides = getWorkshopSlides(t, lang, propSlides);
    return getSpotlightSlidesForCommunity(rawSlides, lang);
  }, [t, lang, propSlides]);

  if (!items.length) return null;

  const spotlightHeading =
    t?.calendar?.discovery?.spotlightHeading || "Featured events";
  const gridClass =
    GRID_CLASS_BY_COUNT[items.length] || "grid-cols-1 md:grid-cols-3";

  const isSingle = items.length === 1;

  return (
    <>
      <h2 className="sr-only">{spotlightHeading}</h2>
      <div className={`grid ${gridClass} w-full gap-4 sm:gap-5`}>
        {items.map((slide, index) => {
          const safeImageUrl = resolveSafeSpotlightImage(slide.image);
          return (
            <button
              key={slide.id || `${slide.title || "spotlight"}-${index}`}
              type="button"
              onClick={() => setModalType(slide.modal || "development")}
              className={`group flex h-full min-h-[44px] w-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--cath-primary,#990011)] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:border-neutral-800 dark:bg-[#1a1a1a] dark:hover:border-red-400 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a] ${
                isSingle ? "md:flex-row md:items-stretch" : ""
              }`}
            >
              <div
                className={`relative aspect-[16/9] w-full overflow-hidden bg-neutral-100 dark:bg-neutral-800 ${
                  isSingle ? "md:w-[54%] md:shrink-0 lg:w-[44%]" : ""
                }`}
              >
                {safeImageUrl ? (
                  <img
                    src={safeImageUrl}
                    alt={slide.title || spotlightHeading}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <div
                    className="h-full w-full bg-gradient-to-br from-[#990011] to-neutral-900"
                    aria-hidden="true"
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent"
                  aria-hidden="true"
                />
              </div>

              <div
                className={`flex flex-1 flex-col gap-2 p-4 sm:p-5 ${
                  isSingle ? "md:justify-center md:gap-3 md:p-6 lg:p-8" : ""
                }`}
              >
                <span
                  className={`block line-clamp-2 font-bold leading-snug text-neutral-900 dark:text-white ${
                    isSingle
                      ? "text-base sm:text-xl lg:text-2xl"
                      : "text-base sm:text-lg"
                  }`}
                >
                  {slide.title || t?.workshops?.heroCarousel?.comingSoonTitle}
                </span>

                {slide.subtext && (
                  <p
                    className={`text-neutral-600 dark:text-neutral-300 ${
                      isSingle
                        ? "line-clamp-3 text-sm sm:text-base"
                        : "line-clamp-2 text-sm"
                    }`}
                  >
                    {slide.subtext}
                  </p>
                )}

                {slide.cta && (
                  <span
                    className={`inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-full bg-[#FFD700] px-5 text-sm font-bold text-[#990011] transition group-hover:brightness-105 ${
                      isSingle ? "mt-2 md:mt-3" : "mt-auto"
                    }`}
                  >
                    {slide.cta}
                    <ChevronRight size={16} aria-hidden="true" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Shared modals — same contract as WorkshopCoverflowCarousel */}
      <ChinaWorkshopModal
        open={modalType === "china"}
        onClose={() => setModalType(null)}
        t={t}
      />

      <HskWorkshopModal
        open={modalType === "hsk"}
        onClose={() => setModalType(null)}
        t={t}
      />

      <EnglishWorkshopModal
        open={modalType === "english"}
        onClose={() => setModalType(null)}
        t={t}
      />

      <ScholarshipWorkshopModal
        open={modalType === "scholarship"}
        onClose={() => setModalType(null)}
        t={t}
      />

      <CommunityMeetingModal
        open={modalType === "communityMeeting"}
        onClose={() => setModalType(null)}
        t={t}
      />

      <InDevelopmentModal
        open={modalType === "development"}
        onCancel={() => setModalType(null)}
      />
    </>
  );
};

export default DiscoverySpotlight;

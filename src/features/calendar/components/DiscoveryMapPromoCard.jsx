import { Map, MapPin } from "lucide-react";

import { translateKey } from "../utils/discoveryUtils";

const PIN_DOTS = [
  { top: "28%", left: "20%" },
  { top: "42%", left: "50%", featured: true },
  { top: "20%", left: "74%" },
  { top: "68%", left: "33%" },
  { top: "64%", left: "80%" },
];

const interpolate = (template, options) => {
  if (typeof template !== "string") return "";
  if (!options || typeof options !== "object") return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) =>
    options[name] !== undefined && options[name] !== null
      ? String(options[name])
      : "",
  );
};

const tKey = (t, key, options, fallback) =>
  interpolate(
    translateKey(t, `calendar.discovery.${key}`, undefined, fallback),
    options,
  );

const DiscoveryMapPromoCard = ({
  offlineCount = 0, cityName = "", onOpenMap, t,
  isDayView = false, selectedDateLabel = "", isRegisteredView = false,
}) => {
  const numericCount = Number(offlineCount);
  const count =
    Number.isFinite(numericCount) && numericCount >= 0 ? numericCount : 0;
  const plural = count !== 1;
  const trimmedCity = typeof cityName === "string" ? cityName.trim() : "";

  const eyebrowLabel = tKey(t, "exploreInPerson", undefined, "Explore in person");
  const heading = isDayView
    ? tKey(
        t,
        "mapPromoDayTitle",
        undefined,
        "See this day's in-person events on a map",
      )
    : tKey(t, "mapPromoTitle", undefined, "Meet learners in person");

  let description;
  if (isDayView) {
    description = tKey(
      t,
      plural ? "mapPromoDayBodyPlural" : "mapPromoDayBody",
      { count, date: selectedDateLabel || "" },
      plural
        ? "{{count}} in-person events matching your filters on {{date}}."
        : "{{count}} in-person event matching your filters on {{date}}.",
    );
  } else if (isRegisteredView) {
    description = tKey(
      t,
      plural ? "mapPromoRegisteredBodyPlural" : "mapPromoRegisteredBody",
      { count },
      plural
        ? "{{count}} registered in-person events match your filters."
        : "{{count}} registered in-person event matches your filters.",
    );
  } else if (trimmedCity) {
    description = tKey(
      t,
      plural ? "mapPromoCityBodyPlural" : "mapPromoCityBody",
      { count, city: trimmedCity },
      plural
        ? "{{count}} in-person events in {{city}} match your filters. Open the map to see where they are and how close."
        : "{{count}} in-person event in {{city}} matches your filters. Open the map to see where it is and how close.",
    );
  } else {
    description = tKey(
      t,
      plural ? "mapPromoBodyPlural" : "mapPromoBody",
      { count },
      plural
        ? "{{count}} in-person events match your filters. Open the map to see where they are and how close."
        : "{{count}} in-person event matches your filters. Open the map to see where it is and how close.",
    );
  }

  const openMapLabel = tKey(t, "openMapView", undefined, "Open map view");
  const anywhereLabel = tKey(t, "mapPromoAnywhere", undefined, "Anywhere");
  const previewCity = trimmedCity || anywhereLabel;

  return (
    <section
      aria-label={heading}
      className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-[#1a1a1a] md:flex-row"
    >
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cath-primary,#990011)] dark:text-rose-400">
          <MapPin size={13} aria-hidden="true" />
          {eyebrowLabel}
        </span>

        <h3 className="text-lg font-bold leading-snug text-neutral-900 dark:text-white">
          {heading}
        </h3>

        <p className="max-w-xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          {description}
        </p>

        <button
          type="button"
          onClick={onOpenMap}
          className="mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-[#1a1a1a]"
        >
          <Map size={16} aria-hidden="true" />
          <span>{openMapLabel}</span>
        </button>
      </div>

      <div
        aria-hidden="true"
        className="relative hidden h-[150px] shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-[#edf1ee] dark:border-neutral-700 dark:bg-[#1e2624] sm:block md:w-[300px] lg:w-[340px]"
      >
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="absolute -left-8 top-1/2 h-5 w-[130%] -translate-y-1/2 rotate-[-14deg] rounded-full bg-white/80 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.35)] dark:bg-neutral-600/50 dark:shadow-[inset_0_0_0_1px_rgba(148,163,184,0.2)]" />
        <div className="absolute -top-8 left-1/3 h-[130%] w-4 rotate-[18deg] rounded-full bg-white/70 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.3)] dark:bg-neutral-600/40 dark:shadow-[inset_0_0_0_1px_rgba(148,163,184,0.18)]" />
        <div className="absolute right-4 top-4 h-14 w-24 rounded-[45%] bg-emerald-200/60 dark:bg-emerald-900/25" />
        <div className="absolute bottom-6 left-8 h-12 w-20 rounded-[45%] bg-emerald-200/40 dark:bg-emerald-900/15" />

        {PIN_DOTS.map((pin, index) => (
          <span
            key={index}
            style={{ top: pin.top, left: pin.left }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#BE0015] shadow-sm ${
              pin.featured ? "h-4 w-4 ring-4 ring-[#BE0015]/20" : "h-3 w-3"
            }`}
          />
        ))}

        <span className="absolute bottom-3 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-full border border-neutral-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 shadow-sm dark:border-neutral-700 dark:bg-[#1a1a1a]/95 dark:text-neutral-200">
          <MapPin size={11} aria-hidden="true" />
          <span className="truncate">{previewCity}</span>
        </span>
      </div>
    </section>
  );
};

export default DiscoveryMapPromoCard;

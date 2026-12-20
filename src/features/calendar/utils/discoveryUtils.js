import {
  formatShortDateLabel,
  isDatePreset,
  isIsoDateKey,
} from "./discoveryDateUtils";

export const EVENT_TOPIC_SLUGS = [
  "exam-prep",
  "language-exchange",
  "expert-talk",
  "career",
  "culture",
  "community",
  "study-abroad",
];

const TOPIC_FALLBACK_LABELS = {
  "exam-prep": "Exam Prep",
  "language-exchange": "Language Exchange",
  "expert-talk": "Expert Talk",
  career: "Career",
  culture: "Culture",
  community: "Community",
  "study-abroad": "Study Abroad",
};

const TOPIC_COLOR_BY_SLUG = {
  "exam-prep": "rose",
  "language-exchange": "emerald",
  "expert-talk": "indigo",
  career: "amber",
  culture: "purple",
  community: "sky",
  "study-abroad": "teal",
};

const EXAM_PREP_SUBTITLES = {
  zh: "HSK",
  ja: "JLPT",
  en: "IELTS / TOEFL",
  vi: "VSTEP",
};

const SPOTLIGHT_LIMITS = {
  zh: 3,
  en: 2,
  ja: 1,
  vi: 1,
};

const TOPIC_PILL_CLASSES = {
  rose: "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200",
  emerald:
    "border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200",
  indigo:
    "border-indigo-300 bg-indigo-100 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200",
  amber:
    "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
  purple:
    "border-purple-300 bg-purple-100 text-purple-800 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-200",
  sky: "border-sky-300 bg-sky-100 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200",
  teal: "border-teal-300 bg-teal-100 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200",
  neutral:
    "border-neutral-300 bg-neutral-100 text-neutral-800 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100",
};

const TOPIC_TILE_GRADIENT_CLASSES = {
  rose: "from-rose-500 to-rose-800",
  emerald: "from-emerald-500 to-emerald-800",
  indigo: "from-indigo-500 to-indigo-800",
  amber: "from-amber-500 to-amber-800",
  purple: "from-purple-500 to-purple-800",
  sky: "from-sky-500 to-sky-800",
  teal: "from-teal-500 to-teal-800",
  neutral: "from-neutral-500 to-neutral-800",
};

const normalizeToken = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

export const translateKey = (t, key, options, fallback) => {
  if (typeof t === "function") return t(key, options);
  let current = t;
  for (const part of String(key || "").split(".")) {
    if (!current || typeof current !== "object") {
      current = undefined;
      break;
    }
    current = current[part];
  }
  if (typeof current !== "string") {
    return fallback !== undefined ? fallback : key;
  }
  if (!options || typeof options !== "object") return current;
  return current.replace(/\{\{(\w+)\}\}/g, (_, name) =>
    options[name] !== undefined && options[name] !== null
      ? String(options[name])
      : "",
  );
};

const humanizeSlug = (slug) =>
  normalizeToken(slug)
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export const getTopicLabel = (slug, t) => {
  const key = normalizeToken(slug);
  if (!key) return "";
  const translated = translateKey(
    t,
    `calendar.discovery.topics.${key}.label`,
    undefined,
    "",
  );
  if (typeof translated === "string" && translated.trim()) return translated;
  return TOPIC_FALLBACK_LABELS[key] || humanizeSlug(key) || key;
};

export const getTopicSubtitle = (slug, lang, t) => {
  if (normalizeToken(slug) !== "exam-prep") return null;
  const languageKey = normalizeToken(lang) || "vi";
  const translated = translateKey(
    t,
    `calendar.discovery.topics.exam-prep.subtitle.${languageKey}`,
    undefined,
    "",
  );
  if (typeof translated === "string" && translated.trim()) return translated;
  return EXAM_PREP_SUBTITLES[languageKey] || null;
};

export const getTopicColorClasses = (colorToken) => {
  const key = normalizeToken(colorToken);
  return TOPIC_PILL_CLASSES[key] || TOPIC_PILL_CLASSES.neutral;
};

export const getTopicGradientClasses = (colorToken) => {
  const key = normalizeToken(colorToken);
  const gradient =
    TOPIC_TILE_GRADIENT_CLASSES[key] || TOPIC_TILE_GRADIENT_CLASSES.neutral;
  return `bg-gradient-to-br ${gradient}`;
};

export const getTopicColorToken = (slug, fallback = "neutral") =>
  TOPIC_COLOR_BY_SLUG[normalizeToken(slug)] ||
  normalizeToken(fallback) ||
  "neutral";

const toValidDate = (value) => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }
  if (value === null || value === undefined || value === "") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const getWeekBoundsMonday = (referenceDate = new Date()) => {
  const ref = toValidDate(referenceDate) || new Date();
  const mondayOffset = (ref.getDay() + 6) % 7;
  const startOfThisWeek = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate() - mondayOffset,
    0,
    0,
    0,
    0,
  );
  const addDays = (base, days, hours, minutes, seconds, ms) =>
    new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + days,
      hours,
      minutes,
      seconds,
      ms,
    );

  return {
    startOfThisWeek,
    endOfThisWeek: addDays(startOfThisWeek, 6, 23, 59, 59, 999),
    startOfNextWeek: addDays(startOfThisWeek, 7, 0, 0, 0, 0),
    endOfNextWeek: addDays(startOfThisWeek, 13, 23, 59, 59, 999),
  };
};

export const groupEventsByWeek = (items, now = new Date()) => {
  const list = Array.isArray(items) ? items : [];
  const {
    startOfThisWeek,
    endOfThisWeek,
    startOfNextWeek,
    endOfNextWeek,
  } = getWeekBoundsMonday(now);

  const buckets = { thisWeek: [], nextWeek: [], later: [] };

  list.forEach((item) => {
    // Ended events are surfaced separately via splitUpcomingAndEnded.
    if (item?.isEnded) return;
    const start = toValidDate(item?.startTime);
    if (!start) {
      buckets.later.push(item);
      return;
    }
    const time = start.getTime();
    if (time < startOfThisWeek.getTime()) {
      // Ongoing / started-earlier events stay in thisWeek instead of falling
      // through to later.
      buckets.thisWeek.push(item);
    } else if (time <= endOfThisWeek.getTime()) {
      buckets.thisWeek.push(item);
    } else if (
      time >= startOfNextWeek.getTime() &&
      time <= endOfNextWeek.getTime()
    ) {
      buckets.nextWeek.push(item);
    } else {
      buckets.later.push(item);
    }
  });

  return ["thisWeek", "nextWeek", "later"]
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, items: buckets[key] }));
};

export const splitUpcomingAndEnded = (items) => {
  const upcoming = [];
  const ended = [];
  const list = Array.isArray(items) ? items : [];
  list.forEach((item) => {
    if (item?.isEnded) ended.push(item);
    else upcoming.push(item);
  });
  return { upcoming, ended };
};

export const formatEventPrice = (ticketPrice, t) => {
  const numeric = Number(ticketPrice);
  if (
    ticketPrice === null ||
    ticketPrice === undefined ||
    !Number.isFinite(numeric) ||
    numeric <= 0
  ) {
    return t?.calendar?.discovery?.free || t?.calendar?.free || "Free";
  }
  try {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0,
    }).format(numeric);
  } catch {
    return `${new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 0,
    }).format(numeric)} VND`;
  }
};

const hasControlCharacter = (value) => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
};

export const isSafeHttpUrl = (url) => {
  if (typeof url !== "string") return false;
  if (hasControlCharacter(url)) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const getSpotlightSlidesForCommunity = (slides, lang) => {
  if (!Array.isArray(slides) || slides.length === 0) return [];
  const limit = SPOTLIGHT_LIMITS[normalizeToken(lang)] ?? 1;
  return slides.slice(0, limit);
};

const FORMAT_LABEL_KEY_BY_VALUE = {
  online: "online",
  in_person: "inPerson",
};

const FORMAT_FALLBACK_LABELS = {
  online: "Online",
  in_person: "In person",
};

const PRICE_FALLBACK_LABELS = {
  free: "Free",
  paid: "Paid",
};

const SHOW_FALLBACK_LABELS = {
  registered: "Registered only",
  saved: "Saved",
};

const DATE_PRESET_KEY_BY_VALUE = {
  today: "today",
  tomorrow: "tomorrow",
  this_weekend: "thisWeekend",
  this_week: "thisWeek",
  next_week: "nextWeek",
};

const DATE_PRESET_FALLBACK_LABELS = {
  today: "Today",
  tomorrow: "Tomorrow",
  this_weekend: "This weekend",
  this_week: "This week",
  next_week: "Next week",
};

const resolveLocalizedLabel = (value, lang) => {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const languageKey = normalizeToken(lang);
    const candidate =
      (languageKey && value[languageKey]) ||
      value.en ||
      value.vi ||
      value.zh ||
      value.ja ||
      Object.values(value).find((entry) => typeof entry === "string");
    if (typeof candidate === "string") return candidate.trim();
  }
  return "";
};

const findTopicChipLabel = (slug, topics, lang, t) => {
  const list = Array.isArray(topics) ? topics : [];
  const match = list.find((topic) => {
    if (!topic) return false;
    if (typeof topic === "string") return normalizeToken(topic) === slug;
    const candidate =
      topic.slug ?? topic.topicSlug ?? topic.value ?? topic.id ?? "";
    return normalizeToken(String(candidate)) === slug;
  });
  if (match && typeof match === "object") {
    const direct = resolveLocalizedLabel(
      match.label ?? match.name ?? match.title,
      lang,
    );
    if (direct) return direct;
  }
  return getTopicLabel(slug, t);
};

const findCityChipLabel = (cityId, cities, lang) => {
  const target = String(cityId);
  const list = Array.isArray(cities) ? cities : [];
  const match = list.find((city) => {
    if (!city) return false;
    if (typeof city === "string") return city === target;
    const candidate = city.id ?? city.cityId ?? city.value ?? city.code;
    return (
      candidate !== undefined &&
      candidate !== null &&
      String(candidate) === target
    );
  });
  if (match && typeof match === "object") {
    const direct = resolveLocalizedLabel(
      match.label ?? match.name ?? match.cityName ?? match.title,
      lang,
    );
    if (direct) return direct;
  }
  return target;
};

export const buildActiveFilterChips = ({
  filters = {},
  topics = [],
  cities = [],
  lang,
  dateLang,
  t,
} = {}) => {
  const discovery = t?.calendar?.discovery || {};
  const formatLabels =
    discovery.format && typeof discovery.format === "object"
      ? discovery.format
      : {};
  const priceLabels =
    discovery.price && typeof discovery.price === "object"
      ? discovery.price
      : {};
  const showLabels =
    discovery.show && typeof discovery.show === "object"
      ? discovery.show
      : {};
  const chips = [];

  const q = typeof filters.q === "string" ? filters.q.trim() : "";
  if (q) {
    chips.push({ key: "q", value: q, label: q, onRemoveKey: "q" });
  }

  if (filters.format && filters.format !== "all") {
    const labelKey =
      FORMAT_LABEL_KEY_BY_VALUE[filters.format] || filters.format;
    chips.push({
      key: "format",
      value: filters.format,
      label:
        formatLabels[labelKey] ||
        translateKey(
          t,
          `calendar.discovery.format.${labelKey}`,
          undefined,
          FORMAT_FALLBACK_LABELS[filters.format] || filters.format,
        ),
      onRemoveKey: "format",
    });
  }

  const cityId =
    filters.cityId === null || filters.cityId === undefined
      ? ""
      : String(filters.cityId).trim();
  if (cityId) {
    chips.push({
      key: "cityId",
      value: cityId,
      label: findCityChipLabel(cityId, cities, lang),
      onRemoveKey: "cityId",
    });
  }

  const topicSlugs = Array.isArray(filters.topicSlugs)
    ? filters.topicSlugs
    : [];
  const seenTopics = new Set();
  topicSlugs.forEach((rawSlug) => {
    const slug = normalizeToken(rawSlug);
    if (!slug || seenTopics.has(slug)) return;
    seenTopics.add(slug);
    chips.push({
      key: `topic:${slug}`,
      value: slug,
      label: findTopicChipLabel(slug, topics, lang, t),
      onRemoveKey: "topic",
    });
  });

  if (filters.price && filters.price !== "all") {
    chips.push({
      key: "price",
      value: filters.price,
      label:
        priceLabels[filters.price] ||
        translateKey(
          t,
          `calendar.discovery.price.${filters.price}`,
          undefined,
          PRICE_FALLBACK_LABELS[filters.price] || filters.price,
        ),
      onRemoveKey: "price",
    });
  }

  const date = typeof filters.date === "string" ? filters.date.trim() : "";
  if (date) {
    let dateLabel = date;
    if (isDatePreset(date)) {
      const presetKey = DATE_PRESET_KEY_BY_VALUE[date] || date;
      dateLabel = translateKey(
        t,
        `calendar.discovery.datePresets.${presetKey}`,
        undefined,
        DATE_PRESET_FALLBACK_LABELS[date] || date,
      );
    } else if (isIsoDateKey(date)) {
      dateLabel = formatShortDateLabel(date, dateLang || lang) || date;
    }
    chips.push({ key: "date", value: date, label: dateLabel, onRemoveKey: "date" });
  }

  if (filters.show && filters.show !== "all") {
    const showLabel =
      filters.show === "registered"
        ? translateKey(
            t,
            "calendar.discovery.registeredOnlyChip",
            undefined,
            SHOW_FALLBACK_LABELS.registered,
          )
        : showLabels[filters.show] ||
          translateKey(
            t,
            `calendar.discovery.show.${filters.show}`,
            undefined,
            SHOW_FALLBACK_LABELS[filters.show] || filters.show,
          );
    chips.push({
      key: "show",
      value: filters.show,
      label: showLabel,
      onRemoveKey: "show",
    });
  }

  return chips;
};

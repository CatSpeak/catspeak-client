import { EVENT_TOPIC_SLUGS, getTopicColorToken } from "./discoveryUtils";

export const TOPIC_DOT_CLASSES = {
  rose: "bg-rose-500 dark:bg-rose-400",
  emerald: "bg-emerald-500 dark:bg-emerald-400",
  indigo: "bg-indigo-500 dark:bg-indigo-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  purple: "bg-purple-500 dark:bg-purple-400",
  sky: "bg-sky-500 dark:bg-sky-400",
  teal: "bg-teal-500 dark:bg-teal-400",
  neutral: "bg-neutral-500 dark:bg-neutral-400",
};

const normalizeSlug = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

export const normalizeTopics = (topics) => {
  let source = [];
  if (Array.isArray(topics) && topics.length > 0) {
    source = topics;
  } else if (topics && typeof topics === "object") {
    source = Object.keys(topics);
  }
  if (source.length === 0) source = EVENT_TOPIC_SLUGS;

  const seen = new Set();
  return source.reduce((result, item) => {
    const rawSlug =
      typeof item === "string"
        ? item
        : item?.slug || item?.topicSlug || item?.value || item?.id;
    const slug = normalizeSlug(rawSlug);
    if (!slug || seen.has(slug)) return result;
    seen.add(slug);
    const itemColor =
      item && typeof item === "object" ? item.color || item.colorToken : "";
    result.push({
      slug,
      colorToken: getTopicColorToken(slug, itemColor || "neutral"),
    });
    return result;
  }, []);
};

export const normalizeSelectedSlugs = (selectedSlugs) =>
  new Set(
    (Array.isArray(selectedSlugs) ? selectedSlugs : [])
      .map(normalizeSlug)
      .filter(Boolean),
  );

const getFacetEntry = (topicFacets, slug) => {
  if (Array.isArray(topicFacets)) {
    return topicFacets.find(
      (item) =>
        normalizeSlug(
          item?.slug || item?.topicSlug || item?.value || item?.id,
        ) === slug,
    );
  }
  if (topicFacets && typeof topicFacets === "object") {
    return topicFacets[slug];
  }
  return undefined;
};

export const getTopicFacetCount = (topicFacets, slug) => {
  const entry = getFacetEntry(topicFacets, slug);
  const raw =
    entry && typeof entry === "object" ? entry.count ?? entry.total : entry;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : 0;
};

export const getAllTopicsFacetCount = (topicFacets, normalizedTopics) => {
  if (!topicFacets || typeof topicFacets !== "object") return null;
  if (!Array.isArray(topicFacets)) {
    const raw = topicFacets.all ?? topicFacets.total ?? topicFacets.__all;
    if (raw !== undefined && raw !== null) {
      const value = Number(
        raw && typeof raw === "object" ? raw.count ?? raw.total : raw,
      );
      if (Number.isFinite(value) && value >= 0) return value;
    }
  }
  const hasAnyFacet = normalizedTopics.some(
    (topic) => getFacetEntry(topicFacets, topic.slug) !== undefined,
  );
  if (!hasAnyFacet) return null;
  return normalizedTopics.reduce(
    (sum, topic) => sum + getTopicFacetCount(topicFacets, topic.slug),
    0,
  );
};

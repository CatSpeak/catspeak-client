import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { isValidDateParam } from "../utils/discoveryDateUtils";

export const ALLOWED_FORMATS = ["all", "online", "in_person"];
export const ALLOWED_PRICES = ["all", "free", "paid"];
export const ALLOWED_SHOWS = ["all", "registered", "saved"];
export const ALLOWED_VIEWS = ["list", "map"];
export const ALLOWED_SORTS = ["soonest", "newest"];

export const DEFAULT_DISCOVERY_FILTERS = {
  q: "",
  format: "all",
  cityId: "",
  topicSlugs: [],
  price: "all",
  date: "",
  show: "all",
  view: "list",
  sort: "soonest",
};

const MANAGED_KEYS = [
  "q",
  "format",
  "cityId",
  "topic",
  "price",
  "date",
  "show",
  "view",
  "sort",
];

const TOPIC_SLUG_PATTERN = /^[a-z0-9-]{1,64}$/i;
const POSITIVE_INT_PATTERN = /^\d+$/;
const MAX_Q_LENGTH = 200;

const normalizeQ = (value) => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_Q_LENGTH);
};

const normalizeEnum = (value, allowed, fallback) => {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return allowed.includes(trimmed) ? trimmed : fallback;
};

const normalizeCityId = (value) => {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value <= 0) return "";
    return String(value);
  }
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!POSITIVE_INT_PATTERN.test(trimmed)) return "";
  const numeric = Number(trimmed);
  if (!Number.isSafeInteger(numeric) || numeric <= 0) return "";
  return trimmed;
};

const normalizeDate = (value) => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return isValidDateParam(trimmed) ? trimmed : "";
};

const normalizeTopicSlug = (value) => {
  if (typeof value !== "string") return "";
  const slug = value.trim().toLowerCase();
  return TOPIC_SLUG_PATTERN.test(slug) ? slug : "";
};

const normalizeTopicSlugs = (input) => {
  let source = [];
  if (Array.isArray(input)) source = input;
  else if (typeof input === "string") source = [input];
  const seen = new Set();
  const result = [];
  source.forEach((raw) => {
    if (typeof raw !== "string") return;
    raw.split(",").forEach((piece) => {
      const slug = normalizeTopicSlug(piece);
      if (!slug || seen.has(slug)) return;
      seen.add(slug);
      result.push(slug);
    });
  });
  return result;
};

const parseFilters = (searchParams) => ({
  q: normalizeQ(searchParams.get("q") ?? ""),
  format: normalizeEnum(
    searchParams.get("format"),
    ALLOWED_FORMATS,
    "all",
  ),
  cityId: normalizeCityId(searchParams.get("cityId")),
  topicSlugs: normalizeTopicSlugs(searchParams.getAll("topic")),
  price: normalizeEnum(searchParams.get("price"), ALLOWED_PRICES, "all"),
  date: normalizeDate(searchParams.get("date")),
  show: normalizeEnum(searchParams.get("show"), ALLOWED_SHOWS, "all"),
  view: normalizeEnum(searchParams.get("view"), ALLOWED_VIEWS, "list"),
  sort: normalizeEnum(searchParams.get("sort"), ALLOWED_SORTS, "soonest"),
});

const DEFAULT_BY_KEY = {
  q: "",
  format: "all",
  cityId: "",
  price: "all",
  date: "",
  show: "all",
  view: "list",
  sort: "soonest",
};

const serializeKeyValue = (key, value) => {
  switch (key) {
    case "q":
      return normalizeQ(value);
    case "format": {
      const normalized = normalizeEnum(value, ALLOWED_FORMATS, "all");
      return normalized === "all" ? "" : normalized;
    }
    case "cityId":
      return normalizeCityId(value);
    case "price": {
      const normalized = normalizeEnum(value, ALLOWED_PRICES, "all");
      return normalized === "all" ? "" : normalized;
    }
    case "date":
      return normalizeDate(value);
    case "show": {
      const normalized = normalizeEnum(value, ALLOWED_SHOWS, "all");
      return normalized === "all" ? "" : normalized;
    }
    case "view": {
      const normalized = normalizeEnum(value, ALLOWED_VIEWS, "list");
      return normalized === "list" ? "" : normalized;
    }
    case "sort": {
      const normalized = normalizeEnum(value, ALLOWED_SORTS, "soonest");
      return normalized === "soonest" ? "" : normalized;
    }
    default:
      return "";
  }
};

const applyPatch = (baseParams, patch) => {
  const next = new URLSearchParams(baseParams);
  if (!patch || typeof patch !== "object") return next;
  Object.entries(patch).forEach(([rawKey, rawValue]) => {
    const key = rawKey === "topicSlugs" ? "topic" : rawKey;
    if (!MANAGED_KEYS.includes(key)) return;
    if (key === "topic") {
      next.delete("topic");
      const slugs = normalizeTopicSlugs(rawValue);
      if (slugs.length > 0) next.set("topic", slugs.join(","));
      return;
    }
    const serialized = serializeKeyValue(key, rawValue);
    if (serialized) next.set(key, serialized);
    else next.delete(key);
  });
  return next;
};

export const useDiscoveryFilters = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const legacyShow =
    filters.show === "saved" || filters.show === "registered"
      ? filters.show
      : "";

  const setFilter = useCallback(
    (key, value, options = {}) => {
      if (!key) return;
      const next = applyPatch(searchParams, { [key]: value });
      setSearchParams(next, {
        replace: Boolean(options?.replace),
        preventScrollReset: true,
      });
    },
    [searchParams, setSearchParams],
  );

  const updateFilters = useCallback(
    (patch = {}, options = {}) => {
      if (!patch || typeof patch !== "object") return;
      const next = applyPatch(searchParams, patch);
      setSearchParams(next, {
        replace: Boolean(options?.replace),
        preventScrollReset: true,
      });
    },
    [searchParams, setSearchParams],
  );

  const toggleTopicSlug = useCallback(
    (slug, options = {}) => {
      const normalized = normalizeTopicSlug(slug);
      if (!normalized) return;
      const current = filters.topicSlugs;
      const nextSlugs = current.includes(normalized)
        ? current.filter((item) => item !== normalized)
        : [...current, normalized];
      const next = applyPatch(searchParams, { topic: nextSlugs });
      setSearchParams(next, {
        replace: Boolean(options?.replace),
        preventScrollReset: true,
      });
    },
    [filters.topicSlugs, searchParams, setSearchParams],
  );

  const clearTopics = useCallback(
    (options = {}) => {
      const next = applyPatch(searchParams, { topic: [] });
      setSearchParams(next, {
        replace: Boolean(options?.replace),
        preventScrollReset: true,
      });
    },
    [searchParams, setSearchParams],
  );

  const clearAllFilters = useCallback(
    (options = {}) => {
      const keepView =
        options === true ||
        Boolean(options?.keepView) ||
        Boolean(options?.preserveView);
      const patch = {
        q: DEFAULT_BY_KEY.q,
        format: DEFAULT_BY_KEY.format,
        cityId: DEFAULT_BY_KEY.cityId,
        topic: [],
        price: DEFAULT_BY_KEY.price,
        date: DEFAULT_BY_KEY.date,
        show: DEFAULT_BY_KEY.show,
        sort: DEFAULT_BY_KEY.sort,
      };
      if (!keepView) patch.view = DEFAULT_BY_KEY.view;
      const next = applyPatch(searchParams, patch);
      const replace =
        typeof options === "object" && options !== null
          ? Boolean(options.replace)
          : false;
      setSearchParams(next, { replace, preventScrollReset: true });
    },
    [searchParams, setSearchParams],
  );

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.q ||
          filters.format !== "all" ||
          filters.cityId ||
          filters.topicSlugs.length > 0 ||
          filters.price !== "all" ||
          filters.date,
      ),
    [filters],
  );

  const activeFilterCount = useMemo(
    () =>
      [
        Boolean(filters.q),
        filters.format !== "all",
        Boolean(filters.cityId),
        filters.topicSlugs.length > 0,
        filters.price !== "all",
        Boolean(filters.date),
      ].filter(Boolean).length,
    [filters],
  );

  return {
    filters,
    legacyShow,
    setFilter,
    updateFilters,
    toggleTopicSlug,
    clearTopics,
    clearAllFilters,
    hasActiveFilters,
    activeFilterCount,
  };
};

export default useDiscoveryFilters;

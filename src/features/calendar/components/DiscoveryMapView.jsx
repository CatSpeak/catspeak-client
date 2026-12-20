import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ChevronDown, Clock, Loader2, LocateFixed, MapPin, Minus, Plus, Video, X } from "lucide-react";
import { useLanguage } from "@/shared/context/LanguageContext";
import { geocodeAddress } from "@/shared/utils/geocode";
import { getSafeMediaUrl } from "@/shared/utils/imageUtils";
import { formatEventDateTimeLocalized } from "../utils/calendarLocaleFormat";
import { VIETNAM_CENTER, VIETNAM_DEFAULT_ZOOM, buildPinHtml, computeMapBounds, getPinMonogram, hasValidCoords, resolveEventCoordinates, resolveSafeVenueText } from "../utils/discoveryMapUtils";
import { eventIdentity } from "../utils/discoveryResponse";
import { getTopicColorToken, getTopicGradientClasses, isSafeHttpUrl, translateKey } from "../utils/discoveryUtils";
import { OSM_ATTRIBUTION, OSM_TILE_URL, getMapTileConfig } from "../utils/mapTiles";

const EMPTY_EVENTS = [];
const EMPTY_CITIES = [];
const MAX_GEOCODE_LOOKUPS = 12;
const MAX_GEOCODE_WORKERS = 4;
const OSM_FALLBACK_CONFIG = { url: OSM_TILE_URL, attribution: OSM_ATTRIBUTION, maxZoom: 19 };

const readIsDark = () => typeof document !== "undefined" && Boolean(document.documentElement?.classList?.contains("dark"));

function useDocumentDarkMode() {
  const [isDark, setIsDark] = useState(readIsDark);
  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return undefined;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains("dark"));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

const normalizeIdentity = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return typeof value === "object" ? `${value.eventId ?? value.id ?? ""}|${value.occurrenceId ?? ""}` : String(value);
};

const isGeocodableVenue = (venue) => {
  if (typeof venue !== "string") return false;
  const trimmed = venue.trim();
  if (!trimmed || isSafeHttpUrl(trimmed) || trimmed.startsWith("//") || trimmed.includes("\\")) return false;
  return !/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
};

const resolveSafeThumbnail = (rawUrl) => {
  const resolved = getSafeMediaUrl(rawUrl);
  if (!resolved) return null;
  if (isSafeHttpUrl(resolved)) return resolved;
  return resolved.startsWith("/") && !resolved.startsWith("//") && !resolved.includes("\\") ? resolved : null;
};

const resolveTopicColor = (event) => {
  const first = (Array.isArray(event?.topics) && event.topics.length ? event.topics[0] : null) || event?.primaryTopic || event?.topic;
  const slug = typeof first === "string" ? first : first?.slug || first?.topicSlug || event?.topicSlug || event?.primaryTopicSlug || "";
  const objectColor = first && typeof first === "object" ? first.color || first.colorToken : null;
  return getTopicColorToken(slug, event?.topicColor || event?.topicColorToken || objectColor || "neutral");
};

const pinIconCache = new Map();
const getPinIcon = (event, isSelected, isHovered) => {
  const label = getPinMonogram(event);
  const cacheKey = `${label}|${isSelected ? 1 : 0}${isHovered ? 1 : 0}`;
  if (!pinIconCache.has(cacheKey)) {
    const html = buildPinHtml({ label, isSelected, isHovered, colorHex: "#BE0015" });
    pinIconCache.set(cacheKey, L.divIcon({ className: "catspeak-discovery-pin", html, iconSize: [36, 36], iconAnchor: [18, 18] }));
  }
  return pinIconCache.get(cacheKey);
};

const interpolate = (template, options) => {
  if (typeof template !== "string") return "";
  if (!options || typeof options !== "object") return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => (options[name] !== undefined && options[name] !== null ? String(options[name]) : ""));
};

const buildEventView = (event, timeZone, lang) => ({
  title: (typeof event?.title === "string" && event.title.trim()) || "Event",
  startLabel: event?.startTime ? formatEventDateTimeLocalized(event.startTime, timeZone, lang) : "",
  venue: resolveSafeVenueText(event),
  thumb: resolveSafeThumbnail(event?.thumbnailUrl),
  topicColor: resolveTopicColor(event),
});

function EventThumb({ url, topicColor, monogram, sizeClass = "h-12 w-12 rounded-lg" }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const showImage = Boolean(url) && failedUrl !== url;
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden ${sizeClass} ${showImage ? "bg-neutral-100 dark:bg-neutral-800" : getTopicGradientClasses(topicColor)}`}>
      {showImage ? <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailedUrl(url)} className="h-full w-full object-cover" /> : <span className="text-sm font-black text-white">{monogram}</span>}
    </span>
  );
}

function MapViewportController({ points = [], pointsSignature = "", selectedKey = "", selectedCoords = null, focusNonce = 0, userLocation = null }) {
  const map = useMap();
  const fittedSignatureRef = useRef(null);
  const lastSelectionRef = useRef("");
  const lastFocusNonceRef = useRef(focusNonce);
  const lastUserLocationRef = useRef("");
  const userOverrideRef = useRef(false);

  useEffect(() => {
    if (!map) return undefined;
    const invalidate = () => { try { map.invalidateSize?.(); } catch { /* ignore */ } };
    invalidate();
    const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame(invalidate) : null;
    let observer = null;
    const node = typeof map.getContainer === "function" ? map.getContainer() : null;
    if (node && typeof ResizeObserver !== "undefined") { observer = new ResizeObserver(invalidate); observer.observe(node); }
    if (typeof window !== "undefined") window.addEventListener("resize", invalidate);
    return () => { if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf); if (observer) observer.disconnect(); if (typeof window !== "undefined") window.removeEventListener("resize", invalidate); };
  }, [map]);

  useEffect(() => {
    if (!map || !userLocation) return;
    const signature = `${userLocation.lat},${userLocation.lng}`;
    if (signature === lastUserLocationRef.current) return;
    lastUserLocationRef.current = signature;
    userOverrideRef.current = true;
    map.flyTo?.([userLocation.lat, userLocation.lng], 12, { animate: true, duration: 0.8 });
  }, [map, userLocation]);

  useEffect(() => {
    if (!map) return;
    if (fittedSignatureRef.current === pointsSignature) return;
    const isFirstRender = fittedSignatureRef.current === null;
    fittedSignatureRef.current = pointsSignature;
    if (!isFirstRender && userOverrideRef.current) return;
    if (selectedKey && selectedCoords) return;
    if (!points.length) { map.setView?.(VIETNAM_CENTER, VIETNAM_DEFAULT_ZOOM); return; }
    if (points.length === 1) { map.setView?.([points[0].lat, points[0].lng], 14); return; }
    const bounds = computeMapBounds(points);
    if (bounds) map.fitBounds?.(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [map, points, pointsSignature, selectedKey, selectedCoords]);

  useEffect(() => {
    if (!map) return;
    if (!selectedKey) { lastSelectionRef.current = ""; if (!userLocation) userOverrideRef.current = false; return; }
    userOverrideRef.current = true;
    if (!selectedCoords) return;
    const signature = `${selectedKey}:${selectedCoords.lat},${selectedCoords.lng}`;
    const selectionChanged = signature !== lastSelectionRef.current;
    const isRowFocus = focusNonce !== lastFocusNonceRef.current;
    if (!selectionChanged && !isRowFocus) return;
    lastSelectionRef.current = signature;
    lastFocusNonceRef.current = focusNonce;
    let inside = false;
    try { const bounds = typeof map.getBounds === "function" ? map.getBounds() : null; inside = Boolean(bounds && typeof bounds.contains === "function" && bounds.contains([selectedCoords.lat, selectedCoords.lng])); } catch { inside = false; }
    const rawZoom = typeof map.getZoom === "function" ? Number(map.getZoom()) : NaN;
    const hasValidZoom = Number.isFinite(rawZoom);
    const currentZoom = hasValidZoom ? rawZoom : VIETNAM_DEFAULT_ZOOM;
    if (inside && hasValidZoom && rawZoom >= 13 && !isRowFocus) return;
    const targetZoom = Math.max(currentZoom, 13);
    map.flyTo?.([selectedCoords.lat, selectedCoords.lng], targetZoom, { animate: true, duration: 0.6 });
  }, [map, selectedKey, selectedCoords, focusNonce, userLocation]);

  return null;
}

function MapZoomControls({ zoomInLabel, zoomOutLabel }) {
  const map = useMap();
  const cls = "inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-neutral-200 bg-white/95 text-neutral-700 shadow-sm backdrop-blur-sm transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:border-neutral-700 dark:bg-[#1a1a1a]/95 dark:text-neutral-200 dark:hover:bg-neutral-800";
  return (
    <div className="absolute right-3 top-3 z-[1000] flex flex-col gap-2">
      <button type="button" onClick={() => map?.zoomIn?.()} aria-label={zoomInLabel} title={zoomInLabel} className={cls}><Plus size={18} aria-hidden="true" /></button>
      <button type="button" onClick={() => map?.zoomOut?.()} aria-label={zoomOutLabel} title={zoomOutLabel} className={cls}><Minus size={18} aria-hidden="true" /></button>
    </div>
  );
}

const DiscoveryMapView = ({
  events = EMPTY_EVENTS, cities = EMPTY_CITIES, cityId = "", onCityChange, excludedOnlineCount = 0, onViewList,
  selectedIdentity = null, onSelectPin, onViewDetails, isLoading = false, t: tProp, lang: langProp, timeZone = "",
}) => {
  const languageCtx = useLanguage() || {};
  const t = tProp ?? languageCtx.t ?? {};
  const lang = langProp || languageCtx.language || "vi";
  const isDark = useDocumentDarkMode();
  const selectId = useId();
  const rowRefs = useRef(new Map());
  const geocodeCacheRef = useRef(new Map());
  const [hoveredKey, setHoveredKey] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");
  const [userLocation, setUserLocation] = useState(null);
  const [internalSelected, setInternalSelected] = useState(null);
  const [geocoded, setGeocoded] = useState({});
  const [useOsmFallback, setUseOsmFallback] = useState(false);
  const [focusNonce, setFocusNonce] = useState(0);

  const tr = (key, options, fallback) => interpolate(translateKey(t, `calendar.discovery.${key}`, undefined, fallback), options);

  const eventEntries = useMemo(() => (Array.isArray(events) ? events : EMPTY_EVENTS).map((event, index) => {
    const identity = eventIdentity(event);
    return { event, identity, key: identity === "|" ? `row:${index}` : `${identity}#${index}` };
  }), [events]);
  const selectedKey = useMemo(() => normalizeIdentity(selectedIdentity), [selectedIdentity]);
  const matchedSelected = useMemo(() => {
    if (!selectedKey) return null;
    const match = eventEntries.find((entry) => entry.identity !== "|" && entry.identity === selectedKey);
    return match ? match.event : null;
  }, [eventEntries, selectedKey]);
  useEffect(() => { setInternalSelected(null); }, [selectedKey]);
  const selectedEvent = internalSelected || matchedSelected;
  const selectedEntry = useMemo(() => {
    if (!selectedEvent) return null;
    const identity = eventIdentity(selectedEvent);
    return eventEntries.find((entry) => entry.event === selectedEvent || (identity !== "|" && entry.identity === identity)) || null;
  }, [selectedEvent, eventEntries]);
  const activeSelectedKey = selectedEntry ? selectedEntry.key : "";

  const selectEvent = useCallback((eventOrNull) => {
    setInternalSelected(eventOrNull || null);
    if (typeof onSelectPin === "function") onSelectPin(eventOrNull || null);
  }, [onSelectPin]);

  const planRef = useRef([]);
  const planSignature = useMemo(() => {
    const byVenue = new Map();
    const plan = [];
    for (const entry of eventEntries) {
      if (resolveEventCoordinates(entry.event)) continue;
      const venue = resolveSafeVenueText(entry.event);
      if (!isGeocodableVenue(venue)) continue;
      const venueKey = venue.trim().toLowerCase();
      if (byVenue.has(venueKey)) { byVenue.get(venueKey).keys.push(entry.key); continue; }
      if (byVenue.size >= MAX_GEOCODE_LOOKUPS) continue;
      const item = { venue, venueKey, keys: [entry.key] };
      byVenue.set(venueKey, item);
      plan.push(item);
    }
    planRef.current = plan;
    return plan.map((item) => `${item.keys.join(",")}=>${item.venueKey}`).join("|");
  }, [eventEntries]);

  useEffect(() => {
    let cancelled = false;
    const cache = geocodeCacheRef.current;
    const pending = [];
    const apply = (keys, coords) => {
      if (cancelled) return;
      setGeocoded((prev) => {
        const changed = keys.some((key) => (coords ? !prev[key] || prev[key].lat !== coords.lat || prev[key].lng !== coords.lng : prev[key] !== null));
        if (!changed) return prev;
        const next = { ...prev };
        keys.forEach((key) => { next[key] = coords; });
        return next;
      });
    };
    for (const item of planRef.current) {
      if (cache.has(item.venueKey)) apply(item.keys, cache.get(item.venueKey));
      else pending.push(item);
    }
    if (!pending.length) return () => { cancelled = true; };
    let cursor = 0;
    const work = async () => {
      while (!cancelled && cursor < pending.length) {
        const item = pending[cursor++];
        let coords = null;
        try {
          const raw = await geocodeAddress(item.venue);
          if (raw && hasValidCoords(raw.lat, raw.lng)) coords = { lat: Number(raw.lat), lng: Number(raw.lng) };
        } catch { coords = null; }
        cache.set(item.venueKey, coords);
        apply(item.keys, coords);
      }
    };
    for (let i = 0; i < Math.min(MAX_GEOCODE_WORKERS, pending.length); i += 1) work();
    return () => { cancelled = true; };
  }, [planSignature]);

  const resolvedPoints = useMemo(() => eventEntries.flatMap((entry) => {
    const coords = resolveEventCoordinates(entry.event) || geocoded[entry.key];
    return coords ? [{ key: entry.key, lat: coords.lat, lng: coords.lng }] : [];
  }), [eventEntries, geocoded]);
  const pointsSignature = useMemo(() => resolvedPoints.map((point) => `${point.key}@${point.lat},${point.lng}`).join("|") || "empty", [resolvedPoints]);
  const selectedPoint = resolvedPoints.find((point) => point.key === activeSelectedKey) || null;
  const selectedCoords = selectedPoint ? { lat: selectedPoint.lat, lng: selectedPoint.lng } : null;
  const isGeocoding = !isLoading && eventEntries.some((entry) => !resolveEventCoordinates(entry.event) && isGeocodableVenue(resolveSafeVenueText(entry.event)) && geocoded[entry.key] === undefined);

  const rows = useMemo(() => eventEntries.map((entry) => ({ ...entry, ...buildEventView(entry.event, timeZone, lang) })), [eventEntries, timeZone, lang]);
  const preview = selectedEvent ? buildEventView(selectedEvent, timeZone, lang) : null;

  const cityOptions = useMemo(() => (Array.isArray(cities) ? cities : EMPTY_CITIES).flatMap((city) => {
    if (typeof city === "string" || typeof city === "number") return [{ value: String(city), label: String(city) }];
    const raw = city?.id ?? city?.cityId ?? city?.value ?? city?.code;
    const value = raw === null || raw === undefined ? "" : String(raw);
    return value ? [{ value, label: String(city?.name || city?.cityName || city?.label || city?.title || value) }] : [];
  }), [cities]);

  const primaryTileConfig = useMemo(() => getMapTileConfig({ isDark }), [isDark]);
  const tileConfig = useOsmFallback ? OSM_FALLBACK_CONFIG : primaryTileConfig;
  const handleTileError = useCallback(() => {
    if (primaryTileConfig.provider !== "osm" && !useOsmFallback) setUseOsmFallback(true);
  }, [primaryTileConfig.provider, useOsmFallback]);

  const handleUseMyLocation = useCallback(() => {
    setLocationStatus("");
    if (typeof navigator === "undefined" || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== "function") {
      setLocationStatus("unavailable");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position?.coords?.latitude);
        const lng = Number(position?.coords?.longitude);
        setLocating(false);
        if (!hasValidCoords(lat, lng)) { setLocationStatus("unavailable"); return; }
        setUserLocation({ lat, lng });
      },
      (error) => { setLocating(false); setLocationStatus(error && error.code === 1 ? "denied" : "unavailable"); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  useEffect(() => {
    if (!selectedEvent) return undefined;
    const onKeyDown = (event) => { if (event.key === "Escape") selectEvent(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEvent, selectEvent]);

  useEffect(() => {
    const node = activeSelectedKey ? rowRefs.current.get(activeSelectedKey) : null;
    if (node && typeof node.scrollIntoView === "function") node.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSelectedKey]);

  const handleRowClick = useCallback((entry) => {
    selectEvent(entry.event);
    setFocusNonce((value) => value + 1);
  }, [selectEvent]);

  const count = eventEntries.length;
  const countText = tr(count === 1 ? "inPersonCountLabel" : "inPersonCountLabelPlural", { count }, count === 1 ? "{{count}} in-person event" : "{{count}} in-person events");
  const excludedCount = Math.max(0, Number(excludedOnlineCount) || 0);
  const L = {
    eventsIn: tr("inPersonEventsIn", undefined, "In-person events in"), anywhere: tr("mapPromoAnywhere", undefined, "Anywhere"),
    useLocation: tr("useMyLocation", undefined, "Use my location"), locating: tr("locating", undefined, "Locating..."),
    denied: tr("locationDenied", undefined, "Location permission denied."), unavailable: tr("locationUnavailable", undefined, "Couldn't get your location."),
    online: excludedCount === 1 ? tr("onlineExcludedNotice", { count: excludedCount }, "{{count}} online event isn't on the map — view list") : tr("onlineExcludedNoticePlural", { count: excludedCount }, "{{count}} online events aren't on the map — view list"),
    hover: tr("hoverRowHint", undefined, "hover a row to find it on the map"),
    noEvents: tr("noInPersonEvents", undefined, "No in-person events match your filters"), noEventsHint: tr("noInPersonEventsHint", undefined, "Try choosing another location or switch back to the list to see online events."),
    clear: tr("clearLocationFilter", undefined, "Show all locations"), toList: tr("switchToListView", undefined, "View list"),
    only: tr("inPersonOnlyNote", undefined, "In-person events only"), close: tr("closePreview", undefined, "Close preview"), details: tr("viewDetails", undefined, "View details"),
    zoomIn: tr("mapZoomIn", undefined, "Zoom in"), zoomOut: tr("mapZoomOut", undefined, "Zoom out"), geocoding: tr("geocodingPins", undefined, "Locating venues..."),
    loading: interpolate(translateKey(t, "common.loading", undefined, "Loading..."), undefined),
  };
  const focusRing = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]";

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5 dark:border-neutral-800 dark:bg-[#1a1a1a] md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={selectId} className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">{L.eventsIn}</label>
          <span className="relative inline-flex items-center">
            <select id={selectId} value={cityId === null || cityId === undefined ? "" : String(cityId)} onChange={(event) => onCityChange?.(event.target.value)} className={`h-[44px] min-h-[44px] appearance-none rounded-xl border border-neutral-200 bg-white py-0 pl-3 pr-8 text-sm font-medium leading-[42px] text-neutral-900 dark:border-neutral-700 dark:bg-[#141414] dark:text-white ${focusRing}`}>
              <option value="">{L.anywhere}</option>{cityOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400" />
          </span>
          <button type="button" onClick={handleUseMyLocation} disabled={locating} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 disabled:cursor-wait disabled:opacity-70 dark:border-neutral-700 dark:bg-[#141414] dark:text-neutral-100 dark:hover:bg-neutral-800 ${focusRing}`}>
            {locating ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <LocateFixed size={15} aria-hidden="true" />}<span>{locating ? L.locating : L.useLocation}</span>
          </button>
        </div>
        {excludedCount > 0 && (
          <button type="button" onClick={() => onViewList?.()} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3.5 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-200 ${focusRing}`}><Video size={14} aria-hidden="true" /><span>{L.online}</span></button>
        )}
      </div>
      {locationStatus && <p role="status" aria-live="polite" className="text-xs font-medium text-amber-700 dark:text-amber-300">{locationStatus === "denied" ? L.denied : L.unavailable}</p>}
      <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400"><span className="font-semibold text-neutral-700 dark:text-neutral-200">{countText}</span>{" · "}{L.hover}</p>

      <div className="grid grid-cols-1 gap-4 min-[1360px]:grid-cols-[320px_minmax(0,1fr)]">
        <div className="order-2 min-[1360px]:order-1">
          {isLoading ? (
            <div className="flex min-h-[160px] items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600 dark:border-neutral-800 dark:bg-[#1a1a1a] dark:text-neutral-300"><Loader2 size={16} className="animate-spin" aria-hidden="true" /><span>{L.loading}</span></div>
          ) : rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-6 text-center dark:border-neutral-700 dark:bg-[#1a1a1a]">
              <MapPin size={22} className="mx-auto text-neutral-400 dark:text-neutral-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-neutral-900 dark:text-white">{L.noEvents}</p>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300">{L.noEventsHint}</p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {cityId ? <button type="button" onClick={() => onCityChange?.("")} className={`inline-flex min-h-[44px] items-center rounded-xl border border-neutral-200 bg-white px-4 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-[#141414] dark:text-neutral-100 ${focusRing}`}>{L.clear}</button> : null}
                <button type="button" onClick={() => onViewList?.()} className={`inline-flex min-h-[44px] items-center rounded-xl bg-neutral-900 px-4 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 ${focusRing}`}>{L.toList}</button>
              </div>
            </div>
          ) : (
            <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1 min-[1360px]:max-h-[560px]">
              {rows.map((row) => {
                const isSelected = activeSelectedKey === row.key;
                const isHovered = hoveredKey === row.key;
                return (
                  <button key={row.key} ref={(node) => { if (node) rowRefs.current.set(row.key, node); else rowRefs.current.delete(row.key); }} type="button" aria-pressed={isSelected} onClick={() => handleRowClick(row)} onMouseEnter={() => setHoveredKey(row.key)} onMouseLeave={() => setHoveredKey((prev) => (prev === row.key ? null : prev))} onFocus={() => setHoveredKey(row.key)} onBlur={() => setHoveredKey((prev) => (prev === row.key ? null : prev))} className={`flex min-h-[44px] w-full items-start gap-3 rounded-xl border p-3 text-left transition-all ${focusRing} ${isSelected ? "border-2 border-[#BE0015] bg-white shadow-sm dark:border-red-400 dark:bg-[#1a1a1a]" : isHovered ? "border-[#BE0015]/60 bg-rose-50/40 dark:border-red-400/60 dark:bg-red-950/20" : "border-neutral-200 bg-white hover:border-neutral-300 dark:border-neutral-800 dark:bg-[#1a1a1a]"}`}>
                    <EventThumb url={row.thumb} topicColor={row.topicColor} monogram={getPinMonogram(row.event)} />
                    <span className="min-w-0 flex-1">
                      {row.startLabel && <span className="block truncate text-xs font-semibold text-[#990011] dark:text-[#ff8a8a]">{row.startLabel}</span>}
                      <span className="mt-0.5 block line-clamp-2 text-sm font-bold text-neutral-900 dark:text-white">{row.title}</span>
                      {row.venue && <span className="mt-1 block truncate text-xs text-neutral-600 dark:text-neutral-300">{row.venue}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative isolate z-0 order-1 h-[380px] w-full overflow-hidden rounded-2xl border border-neutral-200 !bg-neutral-200 dark:border-neutral-800 dark:!bg-[#1e2426] min-[1360px]:order-2 min-[1360px]:h-[560px]">
          <MapContainer center={VIETNAM_CENTER} zoom={VIETNAM_DEFAULT_ZOOM} zoomControl={false} scrollWheelZoom className="h-full w-full !bg-neutral-200 dark:!bg-[#1e2426]">
            <TileLayer key={tileConfig.url} attribution={tileConfig.attribution} url={tileConfig.url} maxZoom={tileConfig.maxZoom} eventHandlers={{ tileerror: handleTileError }} />
            {resolvedPoints.map((point) => {
              const entry = eventEntries.find((candidate) => candidate.key === point.key);
              if (!entry) return null;
              const isSelected = activeSelectedKey === point.key;
              const isHovered = hoveredKey === point.key;
              return <Marker key={point.key} position={[point.lat, point.lng]} icon={getPinIcon(entry.event, isSelected, isHovered)} zIndexOffset={isSelected ? 1000 : isHovered ? 800 : 0} eventHandlers={{ mouseover: () => setHoveredKey(point.key), mouseout: () => setHoveredKey((prev) => (prev === point.key ? null : prev)), click: () => selectEvent(entry.event) }} />;
            })}
            {userLocation && <CircleMarker center={[userLocation.lat, userLocation.lng]} radius={8} pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }} />}
            <MapViewportController points={resolvedPoints} pointsSignature={pointsSignature} selectedKey={activeSelectedKey} selectedCoords={selectedCoords} focusNonce={focusNonce} userLocation={userLocation} />
            <MapZoomControls zoomInLabel={L.zoomIn} zoomOutLabel={L.zoomOut} />
          </MapContainer>

          {isGeocoding && (
            <div role="status" className="pointer-events-none absolute left-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-neutral-600 shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-[#1a1a1a]/95 dark:text-neutral-300"><Loader2 size={12} className="animate-spin" aria-hidden="true" /><span>{L.geocoding}</span></div>
          )}
          <div className="pointer-events-none absolute bottom-3 left-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-neutral-600 shadow-sm backdrop-blur-sm dark:border-neutral-700 dark:bg-[#1a1a1a]/90 dark:text-neutral-300">
            <MapPin size={12} aria-hidden="true" /><span>{L.only}</span>
          </div>

          {selectedEvent && preview && (
            <div role="dialog" aria-label={preview.title} className="absolute bottom-11 left-3 right-3 z-[500] rounded-xl border border-neutral-200 bg-white p-3.5 shadow-lg dark:border-neutral-700 dark:bg-[#1a1a1a] sm:right-auto sm:w-[340px]">
              <button type="button" onClick={() => selectEvent(null)} aria-label={L.close} title={L.close} className={`absolute right-1.5 top-1.5 z-10 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white ${focusRing}`}><X size={16} aria-hidden="true" /></button>
              <div className="flex items-start gap-3 pr-10">
                <EventThumb url={preview.thumb} topicColor={preview.topicColor} monogram={getPinMonogram(selectedEvent)} sizeClass="h-14 w-14 rounded-lg" />
                <div className="min-w-0 flex-1">
                  {preview.startLabel && <div className="flex items-center gap-1 text-xs font-semibold text-[#990011] dark:text-[#ff8a8a]"><Clock size={12} className="shrink-0" aria-hidden="true" /><span className="truncate">{preview.startLabel}</span></div>}
                  <div className="mt-0.5 line-clamp-2 text-sm font-bold text-neutral-900 dark:text-white">{preview.title}</div>
                  {preview.venue && <div className="mt-1 flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-300"><MapPin size={12} className="shrink-0" aria-hidden="true" /><span className="truncate">{preview.venue}</span></div>}
                </div>
              </div>
              <div className="mt-3 flex justify-end"><button type="button" onClick={() => onViewDetails?.(selectedEvent)} className={`inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#990011] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#7a000e] dark:bg-[#BE0015] dark:hover:bg-[#990011] ${focusRing}`}>{L.details}</button></div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default DiscoveryMapView;

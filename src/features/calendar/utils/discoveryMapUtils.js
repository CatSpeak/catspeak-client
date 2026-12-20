import { formatLocation } from "./eventFormatters";

export const VIETNAM_CENTER = [16.0471, 108.2068];
export const VIETNAM_DEFAULT_ZOOM = 6;
export const DEFAULT_PIN_COLOR = "#BE0015";

const toFiniteNumber = (value) => {
  if (value === null || value === undefined || typeof value === "boolean") {
    return NaN;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return NaN;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  return typeof value === "number" && Number.isFinite(value) ? value : NaN;
};

export const hasValidCoords = (lat, lng) => {
  const parsedLat = toFiniteNumber(lat);
  const parsedLng = toFiniteNumber(lng);
  return (
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180
  );
};

export const resolveEventCoordinates = (event) => {
  if (!event || typeof event !== "object") return null;
  const rawLat = event.latitude ?? event.lat;
  const rawLng = event.longitude ?? event.lng ?? event.lon;
  if (!hasValidCoords(rawLat, rawLng)) return null;
  return { lat: toFiniteNumber(rawLat), lng: toFiniteNumber(rawLng) };
};

const HTML_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);

const isControlCharacter = (value) => {
  if (typeof value !== "string" || !value) return false;
  const code = value.charCodeAt(0);
  return code <= 0x1f || code === 0x7f;
};

export const getPinMonogram = (event) => {
  const title = typeof event?.title === "string" ? event.title.trim() : "";
  if (!title) return "•";
  const first = Array.from(title)[0] || "";
  if (!first || isControlCharacter(first)) return "•";
  return Array.from(first.toUpperCase())[0] || "•";
};

export const buildPinHtml = ({
  label = "",
  isSelected = false,
  isHovered = false,
  colorHex = DEFAULT_PIN_COLOR,
} = {}) => {
  const rawLabel = typeof label === "string" ? label : "";
  const monogram = escapeHtml(Array.from(rawLabel.trim())[0] || "•");
  const candidateColor = String(colorHex || "").trim();
  const safeColor = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(
    candidateColor,
  )
    ? candidateColor
    : DEFAULT_PIN_COLOR;
  const active = Boolean(isSelected || isHovered);
  const halo = isSelected
    ? '<span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(190,0,21,0.2);border:2px solid rgba(190,0,21,0.45);"></span>'
    : "";

  return (
    `<span style="position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;transform:${active ? "scale(1.22)" : "scale(1)"};transform-origin:center;transition:transform 160ms ease;">` +
    halo +
    `<span style="position:relative;display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${safeColor};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);color:#ffffff;font:700 13px/1 system-ui,-apple-system,'Segoe UI',sans-serif;">${monogram}</span>` +
    `</span>`
  );
};

export const resolveSafeVenueText = (event) => {
  if (!event || typeof event !== "object") return "";
  const location = typeof event.location === "string" ? event.location : "";
  const cityName = typeof event.cityName === "string" ? event.cityName : "";
  const countryName =
    typeof event.countryName === "string" ? event.countryName : "";
  const formatted = formatLocation(location, cityName, countryName);
  if (typeof formatted === "string" && formatted.trim()) {
    return formatted.trim();
  }
  return typeof event.address === "string" ? event.address.trim() : "";
};

export const computeMapBounds = (points) => {
  if (!Array.isArray(points) || points.length === 0) return null;
  let minLat = Infinity;
  let minLng = Infinity;
  let maxLat = -Infinity;
  let maxLng = -Infinity;
  let count = 0;

  for (const point of points) {
    const lat = toFiniteNumber(point?.lat);
    const lng = toFiniteNumber(point?.lng);
    if (!hasValidCoords(lat, lng)) continue;
    minLat = Math.min(minLat, lat);
    minLng = Math.min(minLng, lng);
    maxLat = Math.max(maxLat, lat);
    maxLng = Math.max(maxLng, lng);
    count += 1;
  }

  if (count === 0) return null;
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
};

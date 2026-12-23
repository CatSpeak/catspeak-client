import TextInput from "@/shared/components/ui/inputs/TextInput";
import Dropdown from "@/shared/components/ui/Dropdown";
import AddressAutocomplete from "./AddressAutocomplete";
import { COMMUNITY_CODES } from "../../utils/community";
import { getTopicLabel, getTopicSubtitle } from "../../utils/discoveryUtils";
import { useEffect, useMemo } from "react";
import {
  googleMapsSearchUrl,
  isUrl,
  normalizeUrl,
} from "@/shared/utils/locationLink";
import { useLanguage } from "@/shared/context/LanguageContext";
import {
  useGetCountriesQuery,
  useGetCitiesByCountryIdQuery,
} from "@/store/api/locationsApi";
import { TriangleAlert } from "lucide-react";
import { AlertTriangle } from "lucide-react";

const EMPTY_LIST = [];

const EventDetailsSection = ({
  title,
  onTitleChange,
  eventColor,
  community,
  onCommunityChange,
  eventTopicId,
  onEventTopicChange,
  topics = EMPTY_LIST,
  isEditMode = false,
  countryId,
  onCountryIdChange,
  cityId,
  onCityIdChange,
  eventLocation,
  onLocationChange,
  onSelectPlace,
  onLocationNamesChange,
  maxParticipants,
  onMaxParticipantsChange,
  conditionsInput,
  onConditionsChange,
  isOnline,
  errors = {},
}) => {
  const { t, language } = useLanguage();
  const cal = t.calendar;
  const discovery = cal?.discovery || {};

  const topicOptions = useMemo(() => {
    const list = Array.isArray(topics) ? topics : [];
    return list.reduce((options, topic) => {
      const rawId =
        topic?.id ?? topic?.eventTopicId ?? topic?.topicId ?? topic?.value;
      if (rawId === null || rawId === undefined || rawId === "") {
        return options;
      }
      const rawSlug = topic?.slug ?? topic?.topicSlug ?? topic?.value ?? rawId;
      const slug = String(rawSlug ?? "")
        .trim()
        .toLowerCase();
      const baseLabel = slug ? getTopicLabel(slug, t) : "";
      const label = baseLabel || topic?.name || topic?.label || String(rawId);
      const subtitle = slug ? getTopicSubtitle(slug, language, t) : null;
      options.push({
        value: String(rawId),
        label: subtitle ? `${label} · ${subtitle}` : label,
      });
      return options;
    }, []);
  }, [language, t, topics]);

  const { data: countries = EMPTY_LIST, isLoading: isCountriesLoading } =
    useGetCountriesQuery();
  const {
    data: cities = EMPTY_LIST,
    isFetching: isCitiesFetching,
    error: citiesError,
  } = useGetCitiesByCountryIdQuery(countryId, {
    skip: !countryId,
  });

  const countryOptions = countries.map((c) => ({ label: c.name, value: c.id }));
  const cityOptions = cities.map((c) => ({ label: c.name, value: c.id }));

  useEffect(() => {
    const countryName = countries.find((c) => c.id === countryId)?.name || "";
    const cityName = cities.find((c) => c.id === cityId)?.name || "";
    onLocationNamesChange?.({ cityName, countryName });
  }, [countries, cities, countryId, cityId, onLocationNamesChange]);

  const communityOptions = COMMUNITY_CODES.map((code) => ({
    value: code,
    label: t.header?.languages?.[code] || code,
  }));

  let cityPlaceholder = cal.selectCityProvince;
  if (!countryId) cityPlaceholder = cal.selectCountryFirst;
  else if (isCitiesFetching) cityPlaceholder = cal.loadingLocations;
  else if (citiesError) cityPlaceholder = cal.errorLoadingCities;
  else if (cityOptions.length === 0) cityPlaceholder = cal.noCitiesFound;

  return (
    <div className="flex flex-col gap-6">
      {/* Title */}
      <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <div className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full">
          {cal.eventName}
        </div>
        <div className="flex-1 flex flex-col w-full">
          <TextInput
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={cal.eventNamePlaceholder}
            variant="semi-round"
            color={eventColor}
            containerClassName="w-full"
            error={errors.title}
          />
        </div>
      </div>

      {/* Community */}
      <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <div className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full">
          {cal.community || "Community"}
        </div>
        <div className="flex-1 flex flex-col w-full">
          <Dropdown
            options={communityOptions}
            value={community}
            onChange={(val) => onCommunityChange(val)}
            placeholder={cal.community || "Community"}
            activeColor={eventColor}
            className="w-full"
            roundedClass="rounded-xl"
          />
        </div>
      </div>

      {/* Event Topic */}
      <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <label
          htmlFor="event-topic-select"
          className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full"
        >
          {discovery.topicLabel || "Topic"}
          {!isEditMode && (
            <span className="ml-0.5 text-red-500" aria-hidden="true">
              *
            </span>
          )}
        </label>
        <div className="flex-1 flex flex-col w-full min-w-0">
          <select
            id="event-topic-select"
            value={String(eventTopicId ?? "")}
            onChange={(e) => onEventTopicChange?.(e.target.value)}
            aria-required={!isEditMode}
            aria-invalid={Boolean(errors.eventTopicId)}
            aria-describedby={
              errors.eventTopicId
                ? "event-topic-error"
                : isEditMode
                  ? "event-topic-hint"
                  : undefined
            }
            className={`min-h-[44px] w-full rounded-xl border bg-white px-3 text-sm text-neutral-900 outline-none transition-colors focus:border-[#990011] dark:bg-[#242424] dark:text-white dark:focus:border-red-400 ${
              errors.eventTopicId
                ? "border-red-500 dark:border-red-400"
                : "border-[#C6C6C6] dark:border-[#3F3F3F]"
            }`}
          >
            <option value="">
              {discovery.topicPlaceholder || "Select a topic"}
            </option>
            {topicOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.eventTopicId && (
            <span
              id="event-topic-error"
              role="alert"
              className="mt-1 text-xs text-red-500 dark:text-red-400"
            >
              {errors.eventTopicId}
            </span>
          )}
          {isEditMode && !errors.eventTopicId && (
            <span
              id="event-topic-hint"
              className="mt-1 text-xs text-neutral-500 dark:text-neutral-400"
            >
              {discovery.topicHintLegacy ||
                "Topics help learners discover your event more easily."}
            </span>
          )}
        </div>
      </div>

      {/* Location (Country, City, Address) */}
      {isOnline && (
        <TextInput
          label={cal.onlineLink}
          value={eventLocation}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="https://..."
          variant="semi-round"
          error={errors.eventLocation}
        />
      )}
      {!isOnline && (
        <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
          <div className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full">
            {cal.location}
          </div>
          <div className="flex-1 flex flex-col gap-6 w-full relative min-w-0">
            <div className="flex flex-col min-[426px]:flex-row items-start gap-6 w-full">
              <div className="flex-[4] flex flex-col w-full min-w-0">
                <Dropdown
                  options={countryOptions}
                  value={countryId}
                  onChange={(val) => onCountryIdChange(val)}
                  placeholder={
                    isCountriesLoading
                      ? cal.loadingLocations
                      : cal.selectCountry
                  }
                  disabled={isCountriesLoading}
                  activeColor={eventColor}
                  className="w-full"
                  roundedClass="rounded-xl"
                  fullWidth
                  enableSearch
                />
                {errors.countryId && (
                  <span className="text-red-500 text-xs mt-1">
                    {errors.countryId}
                  </span>
                )}
              </div>

              <div className="flex-[6] flex flex-col w-full min-w-0">
                <Dropdown
                  options={cityOptions}
                  value={cityId}
                  onChange={(val) => onCityIdChange(val)}
                  placeholder={cityPlaceholder}
                  disabled={
                    !countryId || isCitiesFetching || cityOptions.length === 0
                  }
                  activeColor={eventColor}
                  className="w-full"
                  roundedClass="rounded-xl"
                  enableSearch
                />
                {errors.cityId && (
                  <span className="text-red-500 text-xs mt-1">
                    {errors.cityId}
                  </span>
                )}
              </div>
            </div>
            {/* Address */}
            <div className="flex flex-col w-full">
              <AddressAutocomplete
                value={eventLocation}
                onChange={(val) => onLocationChange(val)}
                onSelectPlace={onSelectPlace}
                placeholder={cal.locationPlaceholder}
                eventColor={eventColor}
                error={errors.eventLocation}
              />
              {eventLocation.trim() && (
                <a
                  href={
                    isUrl(eventLocation)
                      ? normalizeUrl(eventLocation)
                      : googleMapsSearchUrl(eventLocation)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm mt-1.5 self-start hover:opacity-80 transition-opacity font-medium"
                  style={{ color: eventColor }}
                >
                  {isUrl(eventLocation)
                    ? cal.openThisLink || "Mở liên kết này"
                    : cal.viewOnGoogleMaps || "Xem trên Google Maps"}
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Description */}
      {/* <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <div className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full">
          {cal.description}
        </div>
        <div className="flex-1 flex flex-col w-full">
          <TextInput
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder={cal.descriptionPlaceholder}
            variant="square"
            color={eventColor}
            containerClassName="w-full"
            error={errors.description}
          />
        </div>
      </div> */}

      {/* Max participants */}
      <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <div className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full">
          {cal.maxParticipants}
        </div>
        <div className="flex items-start w-full min-w-0">
          <div className="flex flex-col">
            <div className="flex items-center gap-3">
              <TextInput
                type="text"
                inputMode="numeric"
                value={maxParticipants}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "" || /^\d+$/.test(val)) {
                    onMaxParticipantsChange(val);
                    if (errors.maxParticipants) onMaxParticipantsChange(val);
                  }
                }}
                onBlur={(e) => {
                  const val = e.target.value;
                  if (val !== "" && !/^\d+$/.test(val)) {
                    onMaxParticipantsChange("");
                  }
                }}
                variant="semi-round"
                color={eventColor}
                placeholder={cal.maxParticipantsPlaceholder || "0"}
                className="text-center !px-2"
                containerClassName="w-24"
                error={errors.maxParticipants}
              />
              <span className="text-[#606060] dark:text-neutral-400 mt-[10px]">{cal.guest}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Conditions */}
      <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <div className="w-[150px] shrink-0 pt-[10px] max-[425px]:pt-0 max-[425px]:w-full">
          {cal.conditions}
        </div>
        <div className="flex-1 flex flex-col gap-1 w-full relative">
          <TextInput
            value={conditionsInput}
            onChange={(e) => onConditionsChange(e.target.value)}
            placeholder={cal.conditionsPlaceholder}
            variant="semi-round"
            color={eventColor}
            containerClassName="w-full"
          />
          {conditionsInput.trim() && (
            <div className="flex flex-wrap gap-1 mt-1">
              {conditionsInput
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
                .map((tag, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-0.5 rounded-full text-white font-medium"
                    style={{ backgroundColor: eventColor }}
                  >
                    {tag}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Ticket price */}
      <div className="flex items-start max-[425px]:flex-col max-[425px]:gap-1">
        <div className="w-[150px] shrink-0 max-[425px]:w-full pt-[10px] max-[425px]:pt-0">
          {cal.ticketPrice}
        </div>
        <div className="flex  gap-2 w-full min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 h-11 px-4 rounded-xl border border-[#C6C6C6] dark:border-[#3F3F3F] bg-gray-50 dark:bg-[#272727] text-sm text-gray-400 dark:text-neutral-500 cursor-not-allowed select-none">
              <span>{cal.free || "Miễn phí"}</span>
            </div>
          </div>
          <div className="flex items-center gap-2   px-3 py-2">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-yellow-500" />
            <p className="text-xs text-yellow-700 dark:text-yellow-400 leading-relaxed">
              {cal.paidEventComingSoon ||
                "Chức năng sự kiện thu phí đang phát triển."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetailsSection;

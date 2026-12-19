import React, { useState, useRef } from "react";
import TextInput from "@/shared/components/ui/inputs/TextInput";
import { MapPin, Loader2 } from "lucide-react";
import useClickOutside from "@/shared/hooks/useClickOutside";
import FluentAnimation from "@/shared/components/ui/animations/FluentAnimation";
import { autocompleteAddress } from "@/shared/utils/autocompleteAddress";

const AddressAutocomplete = ({
  value,
  onChange,
  onSelectPlace,
  placeholder,
  eventColor,
  error,
}) => {
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  useClickOutside(containerRef, () => {
    setIsOpen(false);
  });

  const handleInputChange = (e) => {
    const text = e.target.value;
    onChange(text);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!text.trim()) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    setIsLoading(true);
    setIsOpen(true);

    debounceRef.current = setTimeout(async () => {
      try {
        const results = await autocompleteAddress(text);
        setSuggestions(results);
      } catch (err) {
        console.error("Cannot fetch autocomplete:", err);
      } finally {
        setIsLoading(false);
      }
    }, 500);
  };

  const handleSelect = (feature) => {
    const properties = feature?.properties || {};

    const addressName =
      properties.address_line1 ||
      properties.street ||
      properties.name ||
      "";

    const fullAddress =
      properties.formatted ||
      [properties.address_line1, properties.address_line2]
        .filter(Boolean)
        .join(", ") ||
      addressName;

    onChange(addressName);

    if (onSelectPlace) {
      const lat = Number(properties.lat);
      const lon = Number(properties.lon);
      onSelectPlace({
        lat: Number.isFinite(lat) ? lat : null,
        lon: Number.isFinite(lon) ? lon : null,
        address: fullAddress,
        cityName: properties.city || properties.county || "",
        countryName: properties.country || "",
      });
    }

    setSuggestions([]);
    setIsOpen(false);
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <TextInput
        value={value || ""}
        onChange={handleInputChange}
        placeholder={placeholder}
        variant="semi-round"
        color={eventColor}
        containerClassName="w-full"
        error={error}
        rightContent={
          isLoading && (
            <Loader2 size={16} className="animate-spin text-gray-400" />
          )
        }
      />

      {isOpen && (suggestions.length > 0 || isLoading) && (
        <div className="absolute top-full left-0 w-full z-50 mt-2">
          <FluentAnimation
            direction="down"
            className="shadow-lg border border-border dark:border-[#3F3F3F] rounded-2xl bg-white dark:bg-[#242424] max-h-60 overflow-y-auto"
          >
            {isLoading ? (
              <div className="p-4 text-sm text-center text-gray-500 dark:text-neutral-400">
                Đang tìm kiếm...
              </div>
            ) : suggestions.length > 0 ? (
              <ul className="flex flex-col py-1">
                {suggestions.map((feature, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => handleSelect(feature)}
                      className="w-full px-4 py-2 text-left hover:bg-gray-50 dark:hover:bg-[#2A2A2A] flex items-start gap-3 border-b border-border dark:border-[#333333] last:border-0"
                    >
                      <MapPin
                        size={16}
                        className="shrink-0 mt-0.5 text-gray-400 dark:text-neutral-500"
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-black dark:text-white">
                          {feature.properties.address_line1 ||
                            feature.properties.name ||
                            feature.properties.city}
                        </span>
                        {feature.properties.address_line2 && (
                          <span className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5">
                            {feature.properties.address_line2}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </FluentAnimation>
        </div>
      )}
    </div>
  );
};

export default AddressAutocomplete;

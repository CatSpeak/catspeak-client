import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

/**
 * Custom CatSpeak dropdown replacement for native <select> elements on Event Discovery.
 */
const DiscoverySelect = ({
  value,
  options = [],
  onChange,
  ariaLabel,
  placeholder = "",
  icon: Icon,
  className = "",
  menuAlign = "left",
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const listboxId = useId();

  const normalizedOptions = useMemo(
    () =>
      (Array.isArray(options) ? options : []).map((opt) => ({
        value: opt?.value === null || opt?.value === undefined ? "" : String(opt.value),
        label: String(opt?.label ?? ""),
      })),
    [options],
  );

  const normalizedValue =
    value === null || value === undefined ? "" : String(value);
  const selectedOption = normalizedOptions.find(
    (opt) => opt.value === normalizedValue,
  );
  const displayLabel = selectedOption
    ? selectedOption.label
    : placeholder || normalizedOptions[0]?.label || "";

  useEffect(() => {
    if (!open) return undefined;

    const handleMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white text-neutral-900 transition-colors hover:border-neutral-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-100 dark:hover:border-neutral-600 dark:focus-visible:ring-red-400 ${
          compact
            ? "min-h-[40px] px-3 py-1.5"
            : "min-h-[42px] w-full px-3 py-2"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {Icon && (
            <Icon
              size={15}
              aria-hidden="true"
              className="shrink-0 text-neutral-500 dark:text-neutral-400"
            />
          )}
          <span className="truncate text-[13px] font-semibold">
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`shrink-0 text-neutral-500 transition-transform dark:text-neutral-400 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-full z-40 mt-1.5 max-h-64 min-w-full w-max max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1e1e] ${
            menuAlign === "right" ? "right-0" : "left-0"
          }`}
        >
          {normalizedOptions.map((option) => {
            const isSelected = option.value === normalizedValue;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:focus-visible:ring-red-400 ${
                  isSelected
                    ? "bg-rose-50 font-semibold text-[var(--cath-primary,#990011)] dark:bg-rose-950/40 dark:text-rose-300"
                    : "font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && (
                  <Check size={14} aria-hidden="true" className="shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DiscoverySelect;

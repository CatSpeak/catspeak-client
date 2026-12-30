import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import DiscoveryFilterPanel from "./DiscoveryFilterPanel";
import { DiscoveryAdvancedFields } from "./DiscoveryTopicChips";

const DiscoveryMobileFilterDrawer = ({
  open,
  onClose,
  title,
  closeLabel,
  filterPanelProps,
  format = "all",
  onFormatChange,
  price = "all",
  onPriceChange,
  cityId = "",
  cities = [],
  onCityChange,
  dateValue = "",
  onDateChange,
  onClearAll,
  activeFilterCount = 0,
  t,
  lang,
}) => {
  const closeBtnRef = useRef(null);
  const previouslyFocusedRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const previousActiveElement =
      typeof document !== "undefined" ? document.activeElement : null;
    previouslyFocusedRef.current = previousActiveElement;
    const previousOverflow =
      typeof document !== "undefined" ? document.body.style.overflow : "";
    if (typeof document !== "undefined") {
      document.body.style.overflow = "hidden";
    }

    closeBtnRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onCloseRef.current?.();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (typeof document !== "undefined") {
        document.body.style.overflow = previousOverflow;
      }
      const restoreTarget =
        previouslyFocusedRef.current || previousActiveElement;
      if (
        restoreTarget &&
        typeof restoreTarget.focus === "function" &&
        restoreTarget.isConnected !== false
      ) {
        restoreTarget.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const effectiveT = t || filterPanelProps?.t;
  const effectiveLang = lang || filterPanelProps?.lang;
  const discovery = effectiveT?.calendar?.discovery || {};
  const clearAllLabel = discovery.clearAll || "Clear all";
  const isVi =
    discovery.filtersButton === "Bộ lọc" || clearAllLabel === "Xóa tất cả";
  const viewResultsLabel =
    discovery.viewResults || (isVi ? "Xem kết quả" : "View results");
  const activeCount =
    Number(activeFilterCount) > 0 ? Number(activeFilterCount) : 0;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        tabIndex={-1}
        aria-label={closeLabel}
        onClick={() => onClose?.()}
        className="absolute inset-0 h-full w-full cursor-default bg-black/50"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-[var(--cath-bg)] shadow-2xl dark:bg-[#0f0f0f]"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
          <h2 className="text-base font-bold text-neutral-900 dark:text-white">
            {title}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => onClose?.()}
            aria-label={closeLabel}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-700 transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <DiscoveryAdvancedFields
            t={effectiveT}
            format={format}
            onFormatChange={onFormatChange}
            price={price}
            onPriceChange={onPriceChange}
            cityId={cityId}
            cities={cities}
            onCityChange={onCityChange}
            dateValue={dateValue}
            onDateChange={onDateChange}
            layout="stack"
          />

          <DiscoveryFilterPanel
            {...filterPanelProps}
            lang={filterPanelProps?.lang || effectiveLang}
            t={effectiveT}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2.5 border-t border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-[#1a1a1a]">
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => onClearAll?.()}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-700 dark:bg-[#141414] dark:text-neutral-100 dark:hover:bg-neutral-800"
            >
              {clearAllLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => onClose?.()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[var(--cath-primary,#990011)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#7d000e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] focus-visible:ring-offset-2 dark:focus-visible:ring-red-400 dark:focus-visible:ring-offset-[#1a1a1a]"
          >
            {viewResultsLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DiscoveryMobileFilterDrawer;

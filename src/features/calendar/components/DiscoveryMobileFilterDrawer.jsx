import { useEffect } from "react";
import { X } from "lucide-react";
import DiscoveryFilterPanel from "./DiscoveryFilterPanel";

const DiscoveryMobileFilterDrawer = ({
  open,
  onClose,
  title,
  closeLabel,
  filterPanelProps,
}) => {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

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
        className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-[var(--cath-bg)] p-4 shadow-2xl dark:bg-[#0f0f0f]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-neutral-900 dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label={closeLabel}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-700 transition-colors hover:bg-neutral-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cath-primary,#990011)] dark:border-neutral-700 dark:bg-[#1a1a1a] dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <DiscoveryFilterPanel {...filterPanelProps} />
      </div>
    </div>
  );
};

export default DiscoveryMobileFilterDrawer;

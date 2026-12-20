import React, { useEffect, useState } from "react";

const NARROW_MEDIA_QUERY = "(max-width: 1023px)";

const getIsNarrowViewport = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(NARROW_MEDIA_QUERY).matches;
};

/**
 * Responsive side-panel container for calendar day-list and detail panels.
 * Renders children once so Leaflet mini-maps never double-mount across breakpoints.
 */
const CalendarSidePanelContainer = ({
  open = false,
  ariaLabel,
  onClose,
  children,
}) => {
  const [isNarrow, setIsNarrow] = useState(getIsNarrowViewport);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }

    const mediaQuery = window.matchMedia(NARROW_MEDIA_QUERY);
    const updateMatch = () => setIsNarrow(mediaQuery.matches);
    updateMatch();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateMatch);
      return () => mediaQuery.removeEventListener("change", updateMatch);
    }

    if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(updateMatch);
      return () => mediaQuery.removeListener(updateMatch);
    }

    return undefined;
  }, []);

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !isNarrow || typeof document === "undefined") return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, isNarrow]);

  if (!open) return null;

  const handleBackdropClick = (event) => {
    if (isNarrow && event.target === event.currentTarget) {
      onClose?.();
    }
  };

  return (
    <aside
      role={isNarrow ? "dialog" : undefined}
      aria-modal={isNarrow ? "true" : undefined}
      aria-label={ariaLabel}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-[1050] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4 lg:static lg:inset-auto lg:z-auto lg:block lg:h-auto lg:w-[290px] xl:w-[310px] 2xl:w-[340px] lg:max-w-none lg:shrink-0 lg:overflow-visible lg:bg-transparent lg:p-0 lg:shadow-none"
    >
      <div className="max-h-[90vh] w-full max-w-[440px] overflow-y-auto rounded-t-2xl sm:rounded-2xl shadow-xl lg:max-h-none lg:w-full lg:max-w-none lg:overflow-visible lg:rounded-none lg:shadow-none">
        {children}
      </div>
    </aside>
  );
};

export default CalendarSidePanelContainer;

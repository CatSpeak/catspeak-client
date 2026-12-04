import React from "react";

const Breadcrumb = ({ items, separator = "/", className = "" }) => {
  return (
    <div
      className={`flex min-w-0 max-w-full items-center gap-1.5 sm:gap-2.5 overflow-hidden text-xs sm:text-sm leading-[1.4] ${className}`}
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <React.Fragment key={index}>
            {isLast ? (
              <span
                title={typeof item.label === "string" ? item.label : undefined}
                className="min-w-0 flex-1 truncate font-semibold text-cath-red-700 dark:text-red-400"
              >
                {item.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={item.onClick}
                title={typeof item.label === "string" ? item.label : undefined}
                className="min-w-0 shrink truncate max-w-[110px] sm:max-w-[240px] font-normal text-[#595959] dark:text-[#AAAAAA] transition-colors hover:text-black dark:hover:text-white hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#990011] dark:focus-visible:ring-red-400"
              >
                {item.label}
              </button>
            )}

            {!isLast && <span className="shrink-0 text-[#595959] dark:text-[#AAAAAA] font-medium">{separator}</span>}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default Breadcrumb;

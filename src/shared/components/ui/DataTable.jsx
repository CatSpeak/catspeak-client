import React from "react"
import { FileText } from "lucide-react"
import FluentCard from "@/shared/components/ui/FluentCard"

/**
 * Reusable DataTable component with desktop table + mobile card layout.
 *
 * @param {Array} columns - Array of column definitions: { key, label, render?, className?, headerClassName? }
 *   - key: unique string identifier for the column
 *   - label: display text for the column header
 *   - render: (row, index) => ReactNode — custom cell renderer (optional, defaults to row[key])
 *   - className: extra classes for td cells
 *   - headerClassName: extra classes for th cells
 * @param {Array} data - Array of row objects
 * @param {function} rowKey - (row, index) => string — returns a unique key for each row
 * @param {string} emptyTitle - Title text when no data
 * @param {string} emptyDescription - Description text when no data
 * @param {ReactNode} emptyIcon - Icon element for empty state (defaults to FileText)
 * @param {function} renderMobileCard - (row, index) => ReactNode — optional custom mobile card renderer
 * @param {string} className - Extra classes for the outer wrapper
 */
const DataTable = ({
  columns = [],
  data = [],
  rowKey,
  emptyTitle = "No results found",
  emptyDescription = "Try changing the filters or search keyword.",
  emptyIcon,
  renderMobileCard,
  className = "",
  striped = false,
  headerRowClassName = "bg-red-50/50 dark:bg-rose-950/20 text-cath-red-800 dark:text-red-400 border-b border-red-100 dark:border-rose-900/40",
  tbodyClassName = "bg-white dark:bg-[#1A1A1A] text-gray-800 dark:text-neutral-200",
  rowClassName = "",
  onRowClick,
  tableClassName = "",
}) => {
  // Empty state
  if (data.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center py-20 flex-1 ${className}`}
      >
        <div className="w-16 h-16 bg-gray-100 dark:bg-[#272727] rounded-full flex items-center justify-center mb-4">
          {emptyIcon || <FileText className="w-8 h-8 text-gray-400 dark:text-neutral-500" />}
        </div>
        <p className="text-gray-800 dark:text-white font-medium mb-1">{emptyTitle}</p>
        <p className="text-gray-400 dark:text-neutral-400 text-sm">{emptyDescription}</p>
      </div>
    )
  }

  return (
    <>
      {/* Desktop table — hidden on mobile */}
      <FluentCard
        padding="!p-0"
        className={`overflow-hidden flex-1 hidden md:block shadow-none !border-border dark:!border-[#3F3F3F] !rounded-xl ${className}`}
      >
        <div className="w-full overflow-x-auto">
          <table className={`w-full text-left border-collapse ${tableClassName}`}>
          <thead>
            <tr className={headerRowClassName}>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`p-4 font-semibold ${col.headerClassName || ""}`}
                >
                  <span
                    className="block whitespace-normal break-words line-clamp-2 text-ellipsis overflow-hidden"
                    title={
                      typeof col.label === "string" ? col.label : undefined
                    }
                  >
                    {col.label}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={tbodyClassName}>
            {data.map((row, index) => {
              const customRowClass =
                typeof rowClassName === "function"
                  ? rowClassName(row, index)
                  : rowClassName

              return (
                <tr
                  key={rowKey ? rowKey(row, index) : index}
                  onClick={
                    onRowClick ? () => onRowClick(row, index) : undefined
                  }
                  className={`border-b border-border dark:border-[#3F3F3F] last:border-0 transition-colors ${
                    onRowClick ? "cursor-pointer" : ""
                  } ${
                    striped
                      ? "odd:bg-white dark:odd:bg-[#1A1A1A] even:bg-gray-50/60 dark:even:bg-[#222222] hover:bg-gray-100/70 dark:hover:bg-[#2C2C2C]"
                      : "hover:bg-gray-50/80 dark:hover:bg-[#272727]"
                  } ${customRowClass}`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-1 ${col.className || ""}`}
                    >
                      {col.render ? col.render(row, index) : row[col.key]}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
        </div>
      </FluentCard>

      {/* Mobile card layout — visible only on mobile */}
      {renderMobileCard && (
        <div className={`flex flex-col gap-3 flex-1 md:hidden ${className}`}>
          {data.map((row, index) => (
            <React.Fragment key={rowKey ? rowKey(row, index) : index}>
              {renderMobileCard(row, index)}
            </React.Fragment>
          ))}
        </div>
      )}
    </>
  )
}

export default DataTable

import React, { useId, useState } from "react"
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react"
import IconButton from "../buttons/IconButton"
import PillButton from "../buttons/PillButton"
import TextInput from "../inputs/TextInput"
import Modal from "../Modal"
import { useLanguage } from "@/shared/context/LanguageContext"

const Pagination = ({ page, totalPages, onChangePage, showPageInfo = true, className = "" }) => {
  const { t, language } = useLanguage()
  const p = t.pagination || t.common?.pagination || {}
  const [jumpInput, setJumpInput] = useState(null)
  const jumpFormId = useId()
  const jumpLabel = p.goToPage || "Go to page"
  const pageNumberLabel = p.pageNumber || "Page number"
  const jumpPage = Number(jumpInput)
  const canJump = Number.isSafeInteger(jumpPage) && jumpPage >= 1 && jumpPage <= totalPages
  const closeJump = () => setJumpInput(null)

  const goPrevPage = () => onChangePage(Math.max(1, page - 1))
  const goNextPage = () => onChangePage(Math.min(totalPages, page + 1))
  const submitJump = (event) => {
    event.preventDefault()
    if (!canJump) return
    closeJump()
    if (jumpPage !== page) onChangePage(jumpPage)
  }

  if (totalPages <= 1) return null
  const showArrows = totalPages > 2

  // Build the page info text based on language
  const pageInfoText =
    language === "zh" ? (
      `${p.page || "第"}${page}${p.of || "页，共"}${totalPages}页`
    ) : (
      <>
        {p.page || "Trang"} <span className="font-semibold">{page}</span>{" "}
        {p.of || "trên"} <span className="font-semibold">{totalPages}</span>
      </>
    )

  // Mobile: reserve one of the three middle slots for jumping when pages are hidden.
  const getMobilePages = () => {
    if (totalPages <= 3) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }
    return page <= Math.ceil(totalPages / 2)
      ? [page, "...", totalPages]
      : [1, "...", page]
  }

  // Desktop: standard pagination with smart window
  const getDesktopPages = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }
    if (page <= 4) {
      return [1, 2, 3, 4, 5, "...", totalPages]
    }
    if (page >= totalPages - 3) {
      return [
        1,
        "...",
        totalPages - 4,
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      ]
    }
    return [1, "...", page - 1, page, page + 1, "...", totalPages]
  }

  const renderPageButtons = (pages) =>
    pages.map((item, index) =>
      item === "..." ? (
        <IconButton
          key={`ellipsis-${index}`}
          variant="ghost"
          aria-label={jumpLabel}
          aria-haspopup="dialog"
          onClick={() => setJumpInput("")}
        >
          <Ellipsis aria-hidden="true" />
        </IconButton>
      ) : (
        <IconButton
          key={item}
          onClick={() => onChangePage(item)}
          variant={item === page ? "primary" : "ghost"}
          aria-current={item === page ? "page" : undefined}
        >
          {item}
        </IconButton>
      ),
    )

  return (
    <div className={`flex w-full flex-col items-center gap-2 sm:flex-row ${
      showPageInfo ? "sm:justify-between" : "sm:justify-end"
    } ${className}`}>
      {showPageInfo && <p className="text-xs text-secondary">{pageInfoText}</p>}

      <div className="flex items-center justify-center shrink-0">
        {showArrows && (
          <IconButton
            onClick={goPrevPage}
            disabled={page === 1}
            variant="ghost"
            aria-label={p.prevPage || "Previous page"}
          >
            <ChevronLeft aria-hidden="true" />
          </IconButton>
        )}

        <div className="flex sm:hidden">{renderPageButtons(getMobilePages())}</div>
        <div className="hidden sm:flex">{renderPageButtons(getDesktopPages())}</div>

        {showArrows && (
          <IconButton
            onClick={goNextPage}
            disabled={page === totalPages}
            variant="ghost"
            aria-label={p.nextPage || "Next page"}
          >
            <ChevronRight aria-hidden="true" />
          </IconButton>
        )}
      </div>

      {jumpInput !== null && (
        <Modal
          open
          onClose={closeJump}
          title={<h2 className="py-4 text-2xl font-bold">{jumpLabel}</h2>}
          showCloseButton={false}
          fullScreenOnMobile={false}
          className="max-w-sm"
          footer={
            <div className="flex justify-end gap-2">
              <PillButton variant="secondary" onClick={closeJump}>
                {t.cancel || t.common?.cancel || "Cancel"}
              </PillButton>
              <PillButton type="submit" form={jumpFormId} disabled={!canJump}>
                {jumpLabel}
              </PillButton>
            </div>
          }
        >
          <form id={jumpFormId} onSubmit={submitJump}>
            <TextInput
              id={`${jumpFormId}-page`}
              label={pageNumberLabel}
              aria-label={pageNumberLabel}
              labelClassName="px-1"
              variant="rounded"
              type="number"
              inputMode="numeric"
              min={1}
              max={totalPages}
              step={1}
              value={jumpInput}
              onChange={(event) => setJumpInput(event.target.value)}
              helperText={(p.pageRange || "Enter a page from 1 to {{total}}.")
                .replace("{{total}}", String(totalPages))}
              data-autofocus
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

export default Pagination

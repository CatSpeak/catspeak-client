import React from "react"
import { LayoutGrid, X } from "lucide-react"
import Switch from "@/shared/components/ui/inputs/Switch"
import Radio from "@/shared/components/ui/inputs/Radio"
import Slider from "@/shared/components/ui/Slider"
import ListItem from "@/shared/components/ui/ListItem"
import { IconButton } from "@/shared/components/ui/buttons"
import { useGlobalVideoCall } from "@/features/video-call/context/GlobalVideoCallProvider"
import { useLanguage } from "@/shared/context/LanguageContext"
import {
  MIN_MAX_TILES,
  MAX_MAX_TILES,
  DEFAULT_MAX_TILES,
  clampMaxTiles,
} from "@/features/video-call/utils/layoutConfig"

const LayoutIconAuto = () => (
  <div className="flex gap-[2px] w-12 h-8">
    <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[2px]" />
    <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[2px]" />
    <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[2px]" />
    <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[2px]" />
  </div>
)

const LayoutIconGrid = () => (
  <div className="flex flex-col gap-[2px] w-12 h-8">
    <div className="flex gap-[2px] h-1/3">
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
    </div>
    <div className="flex gap-[2px] h-1/3">
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
    </div>
    <div className="flex gap-[2px] h-1/3">
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-1/4 h-full rounded-[1px]" />
    </div>
  </div>
)

const LayoutIconSpotlight = () => (
  <div className="w-12 h-8 bg-gray-300 dark:bg-neutral-600 rounded-[2px]" />
)

const LayoutIconSidebar = () => (
  <div className="flex gap-[2px] w-12 h-8">
    <div className="bg-gray-300 dark:bg-neutral-600 flex-1 h-full rounded-[2px]" />
    <div className="flex flex-col gap-[2px] w-3 h-full">
      <div className="bg-gray-300 dark:bg-neutral-600 w-full h-1/3 rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-full h-1/3 rounded-[1px]" />
      <div className="bg-gray-300 dark:bg-neutral-600 w-full h-1/3 rounded-[1px]" />
    </div>
  </div>
)

const ChooseLayoutPanel = ({ onClose, hideTitle = false, className = "" }) => {
  const { t } = useLanguage()
  const changeLayoutT = t?.rooms?.videoCall?.changeLayout || {}
  const title = changeLayoutT.title || "Điều chỉnh chế độ xem"

  const {
    layoutMode,
    setLayoutMode,
    maxTiles,
    setMaxTiles,
    hideEmptyTiles,
    setHideEmptyTiles,
  } = useGlobalVideoCall()

  const displayMaxTiles = clampMaxTiles(maxTiles ?? DEFAULT_MAX_TILES)

  const layoutOptions = [
    {
      id: "auto",
      label: changeLayoutT.auto || "Tự động (linh động)",
      icon: <LayoutIconAuto />,
    },
    {
      id: "grid",
      label: changeLayoutT.grid || "Lưới",
      icon: <LayoutIconGrid />,
    },
    {
      id: "spotlight",
      label: changeLayoutT.spotlight || "Tiêu điểm",
      icon: <LayoutIconSpotlight />,
    },
    {
      id: "sidebar",
      label: changeLayoutT.sidebar || "Thanh bên",
      icon: <LayoutIconSidebar />,
    },
  ]

  return (
    <div
      className={`flex flex-col ${hideTitle ? "h-auto" : "h-full"} w-full bg-white dark:bg-[#1A1A1A] text-[#3C4043] dark:text-neutral-200 ${className}`}
    >
      {!hideTitle && (
        <div className="h-16 shrink-0 flex items-center justify-between gap-1 pl-4 pr-1">
          <h2 className="text-xl font-bold truncate text-foreground dark:text-white">
            {title}
          </h2>
          {onClose && (
            <IconButton
              variant="ghost"
              onClick={onClose}
              title={t?.common?.close || t?.close || "Đóng"}
              aria-label={t?.common?.close || t?.close || "Đóng"}
              className="shrink-0"
            >
              <X />
            </IconButton>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col w-full py-2">
        {/* Layout Modes */}
        <div
          role="radiogroup"
          aria-label={title}
          className="flex flex-col mb-4"
        >
          {layoutOptions.map((option) => {
            const isSelected = layoutMode === option.id
            return (
              <ListItem
                key={option.id}
                as="div"
                role="radio"
                aria-checked={isSelected}
                selected={isSelected}
                onClick={() => setLayoutMode(option.id)}
                hoverEffect
                leftContent={<Radio checked={isSelected} />}
                rightContent={
                  <div className="p-1 border border-border dark:border-[#3F3F3F] rounded-md transition-colors group-hover:border-gray-400 dark:group-hover:border-neutral-500">
                    {option.icon}
                  </div>
                }
              >
                {option.label}
              </ListItem>
            )
          })}
        </div>

        {/* Tiles count */}
        <div
          className={`px-4 flex flex-col mb-4 transition-opacity ${
            layoutMode !== "grid" && layoutMode !== "auto"
              ? "opacity-50 pointer-events-none"
              : ""
          }`}
        >
          <div className="flex flex-col mb-2">
            <span className="text-base font-medium">
              {changeLayoutT.tilesLabel || "Số ô"}
            </span>
            <span className="text-sm text-secondary dark:text-[#AAAAAA]">
              {changeLayoutT.tilesDescription ||
                "Số ô tối đa được hiển thị, tùy vào kích thước cửa sổ."}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <LayoutGrid
              size={24}
              className="text-gray-600 dark:text-neutral-400 shrink-0"
            />
            <div className="flex-1 px-2">
              <Slider
                value={displayMaxTiles}
                min={MIN_MAX_TILES}
                max={MAX_MAX_TILES}
                step={1}
                onChange={(e) =>
                  setMaxTiles(clampMaxTiles(Number(e.target.value)))
                }
              />
            </div>
            <span className="text-base font-medium min-w-[28px] text-right shrink-0">
              {displayMaxTiles}
            </span>
          </div>
        </div>

        {/* Hide empty tiles */}
        <ListItem
          as="div"
          onClick={() => setHideEmptyTiles(!hideEmptyTiles)}
          hoverEffect
          rightContent={
            <div
              className="flex items-center"
              onClick={(e) => e.stopPropagation()}
            >
              <Switch
                checked={hideEmptyTiles}
                onChange={(e) => setHideEmptyTiles(e.target.checked)}
                colorClass="peer-checked:bg-cath-red-700 dark:peer-checked:bg-cath-red-1000"
              />
            </div>
          }
        >
          <span>{changeLayoutT.hideNonVideo || "Ẩn ô không có video"}</span>
        </ListItem>
      </div>
    </div>
  )
}

export default ChooseLayoutPanel

import React from "react"
import { Sparkles, LayoutGrid } from "lucide-react"
import Switch from "@/shared/components/ui/inputs/Switch"
import Slider from "@/shared/components/ui/Slider"
import {
  MIN_MAX_TILES,
  MAX_MAX_TILES,
  DEFAULT_MAX_TILES,
  clampMaxTiles,
} from "@/features/video-call/utils/layoutConfig"
import {
  LayoutIconAuto,
  LayoutIconGrid,
  LayoutIconSpotlight,
  LayoutIconSidebar,
} from "./LayoutIcons"

const VideoLayoutTab = ({
  changeLayoutT = {},
  layoutMode = "auto",
  setLayoutMode,
  maxTiles = DEFAULT_MAX_TILES,
  setMaxTiles,
  hideEmptyTiles = false,
  setHideEmptyTiles,
}) => {
  const displayMaxTiles = clampMaxTiles(maxTiles)
  return (
    <div className="flex flex-col text-[#3C4043] dark:text-[#E5E5E5]">
      <div className="flex flex-col gap-3 mb-6">
        <label className="flex items-center justify-between cursor-pointer group">
          <div className="flex items-center gap-4">
            <input
              type="radio"
              name="roomLayoutMode"
              value="auto"
              checked={layoutMode === "auto"}
              onChange={() => setLayoutMode?.("auto")}
              className="w-5 h-5 accent-[#1A73E8]"
            />
            <span className="text-[15px] flex items-center gap-2 font-medium">
              {changeLayoutT.auto || "Tự động (linh động)"}{" "}
              <Sparkles size={16} className="text-[#3C4043] dark:text-[#E5E5E5]" />
            </span>
          </div>
          <div
            className={`p-1.5 border rounded-md transition-colors ${
              layoutMode === "auto"
                ? "border-[#1A73E8] bg-[#E8F0FE]/50 dark:border-[#8AB4F8] dark:bg-[#8AB4F8]/15"
                : "border-border group-hover:border-gray-300 dark:group-hover:border-[#4D4D4D]"
            }`}
          >
            <LayoutIconAuto />
          </div>
        </label>

        <label className="flex items-center justify-between cursor-pointer group">
          <div className="flex items-center gap-4">
            <input
              type="radio"
              name="roomLayoutMode"
              value="grid"
              checked={layoutMode === "grid"}
              onChange={() => setLayoutMode?.("grid")}
              className="w-5 h-5 accent-[#1A73E8]"
            />
            <span className="text-[15px] font-medium">
              {changeLayoutT.grid || "Lưới"}
            </span>
          </div>
          <div
            className={`p-1.5 border rounded-md transition-colors ${
              layoutMode === "grid"
                ? "border-[#1A73E8] bg-[#E8F0FE]/50 dark:border-[#8AB4F8] dark:bg-[#8AB4F8]/15"
                : "border-border group-hover:border-gray-300 dark:group-hover:border-[#4D4D4D]"
            }`}
          >
            <LayoutIconGrid />
          </div>
        </label>

        <label className="flex items-center justify-between cursor-pointer group">
          <div className="flex items-center gap-4">
            <input
              type="radio"
              name="roomLayoutMode"
              value="spotlight"
              checked={layoutMode === "spotlight"}
              onChange={() => setLayoutMode?.("spotlight")}
              className="w-5 h-5 accent-[#1A73E8]"
            />
            <span className="text-[15px] font-medium">
              {changeLayoutT.spotlight || "Tiêu điểm"}
            </span>
          </div>
          <div
            className={`p-1.5 border rounded-md transition-colors ${
              layoutMode === "spotlight"
                ? "border-[#1A73E8] bg-[#E8F0FE]/50 dark:border-[#8AB4F8] dark:bg-[#8AB4F8]/15"
                : "border-border group-hover:border-gray-300 dark:group-hover:border-[#4D4D4D]"
            }`}
          >
            <LayoutIconSpotlight />
          </div>
        </label>

        <label className="flex items-center justify-between cursor-pointer group">
          <div className="flex items-center gap-4">
            <input
              type="radio"
              name="roomLayoutMode"
              value="sidebar"
              checked={layoutMode === "sidebar"}
              onChange={() => setLayoutMode?.("sidebar")}
              className="w-5 h-5 accent-[#1A73E8]"
            />
            <span className="text-[15px] font-medium">
              {changeLayoutT.sidebar || "Thanh bên"}
            </span>
          </div>
          <div
            className={`p-1.5 border rounded-md transition-colors ${
              layoutMode === "sidebar"
                ? "border-[#1A73E8] bg-[#E8F0FE]/50 dark:border-[#8AB4F8] dark:bg-[#8AB4F8]/15"
                : "border-border group-hover:border-gray-300 dark:group-hover:border-[#4D4D4D]"
            }`}
          >
            <LayoutIconSidebar />
          </div>
        </label>
      </div>

      {/* Tiles count */}
      <div
        className={`flex flex-col mb-4 transition-opacity border-t border-border pt-4 ${
          layoutMode !== "grid" && layoutMode !== "auto"
            ? "opacity-50 pointer-events-none"
            : ""
        }`}
      >
        <div className="flex justify-between items-center mb-3">
          <div className="flex flex-col">
            <span className="text-sm font-medium">
              {changeLayoutT.tilesLabel || "Số ô tối đa"}
            </span>
            <span className="text-xs text-gray-500 dark:text-[#AAAAAA]">
              {changeLayoutT.tilesDescription ||
                "Số ô tối đa được hiển thị trên màn hình."}
            </span>
          </div>
          <span className="text-sm font-semibold text-[#1A73E8] dark:text-[#8AB4F8] bg-blue-50 dark:bg-[#8AB4F8]/15 px-2.5 py-0.5 rounded-md min-w-[32px] text-center">
            {displayMaxTiles}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <LayoutGrid size={20} className="text-gray-500 dark:text-[#AAAAAA] shrink-0" />
          <div className="flex-1 px-1">
            <Slider
              value={displayMaxTiles}
              min={MIN_MAX_TILES}
              max={MAX_MAX_TILES}
              step={1}
              onChange={(e) =>
                setMaxTiles?.(clampMaxTiles(Number(e.target.value)))
              }
            />
          </div>
        </div>
      </div>

      {/* Hide empty tiles */}
      <div className="flex items-center justify-between border-t border-border pt-4">
        <span className="text-[15px] font-medium">
          {changeLayoutT.hideNonVideo || "Ẩn ô không có video"}
        </span>
        <Switch
          checked={hideEmptyTiles}
          onChange={(e) => setHideEmptyTiles?.(e.target.checked)}
          colorClass="peer-checked:bg-[#1A73E8]"
        />
      </div>
    </div>
  )
}

export default VideoLayoutTab

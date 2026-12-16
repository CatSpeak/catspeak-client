import React from "react"
import { Image, UploadCloud, Trash2, Hash, Loader2, Scissors, RotateCcw, AlertCircle } from "lucide-react"
import { TextInput } from "@/shared/components/ui/inputs"
import Avatar from "@/shared/components/ui/Avatar"
import {
  useCreateReelContext,
  DESCRIPTION_MAX_LENGTH,
  PRIVACY_OPTIONS,
  getMentionUsername,
  getHashtagName,
  renderHighlightedDescription,
} from "../../../contexts/CreateReelContext"

export const DetailsInputStep = () => {
  const {
    t,
    title,
    setTitle,
    description,
    validationErrors,
    setValidationErrors,
    mobileTab,
    privacy,
    setPrivacy,
    coverType,
    handleCoverTypeChange,
    handleRemoveCustomCover,
    coverPreviewUrl,
    coverFile,
    isCoverDragging,
    handleCoverDrag,
    handleCoverDrop,
    handleCoverSelect,
    coverInputRef,
    videoRef,
    videoPreviewUrl,
    videoDimensions,
    handleVideoLoadedMetadata,
    handleVideoSeeked,
    cancelCoverCapture,
    currentTime,
    videoDuration,
    trimStart,
    trimEnd,
    isTrimmed,
    selectedTrimDuration,
    isTrimming,
    handleTrimStartChange,
    handleTrimEndChange,
    handleTrimCommit,
    handleTrimReset,
    formatTime,
    isCapturing,
    handleSliderChange,
    handleSliderRelease,
    handleKeyframeSelect,
    isExtractingFilmstrip,
    filmstripFrames,
    descriptionInputRef,
    descriptionHighlightRef,
    handleDescriptionChange,
    handleDescriptionKeyDown,
    handleDescriptionCursorUpdate,
    handleDescriptionProtectedClipboard,
    handleDescriptionScroll,
    setActiveDescriptionTrigger,
    setDebouncedDescriptionTrigger,
    showDescriptionSuggestions,
    isFetchingDescriptionSuggestions,
    activeSuggestions,
    activeSuggestionIndex,
    applyDescriptionSuggestion,
    activeDescriptionTrigger,
  } = useCreateReelContext()

  const hasKnownDimensions =
    videoDimensions?.width > 0 && videoDimensions?.height > 0
  const naturalAspectRatio = hasKnownDimensions
    ? `${videoDimensions.width} / ${videoDimensions.height}`
    : "9 / 16"
  const isLandscapeVideo =
    hasKnownDimensions && videoDimensions.width > videoDimensions.height

  const effectiveTrimEnd =
    videoDuration > 0
      ? trimEnd > trimStart
        ? Math.min(trimEnd, videoDuration)
        : videoDuration
      : 0
  const startPercent =
    videoDuration > 0
      ? Math.min(100, Math.max(0, (trimStart / videoDuration) * 100))
      : 0
  const endPercent =
    videoDuration > 0
      ? Math.min(100, Math.max(startPercent, (effectiveTrimEnd / videoDuration) * 100))
      : 100
  const sliderMin = trimStart
  const sliderMax = Math.max(
    trimStart + 0.01,
    (effectiveTrimEnd || videoDuration || 100) - 0.04,
  )
  const clampedCoverSliderValue = Math.min(
    Math.max(currentTime, sliderMin),
    sliderMax,
  )

  const renderDescriptionSuggestion = (item, index) => {
    const isActive = index === activeSuggestionIndex

    if (activeDescriptionTrigger?.type === "mention") {
      const username = getMentionUsername(item)
      const displayName = item.nickname || username

      return (
        <button
          key={`mention-${item.accountId || username}`}
          type="button"
          role="option"
          aria-selected={isActive}
          onMouseDown={(event) => {
            event.preventDefault()
            applyDescriptionSuggestion(item)
          }}
          className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
            isActive
              ? "bg-red-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-red-400"
              : "text-gray-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-[#272727]"
          }`}
        >
          <Avatar
            size={30}
            src={item.avatarUrl}
            name={displayName}
            alt={displayName}
            className="shrink-0"
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{displayName}</span>
            <span className="block truncate text-xs text-gray-500 dark:text-neutral-400">@{username}</span>
          </span>
        </button>
      )
    }

    const hashtagName = getHashtagName(item)

    return (
      <button
        key={`hashtag-${hashtagName}`}
        type="button"
        role="option"
        aria-selected={isActive}
        onMouseDown={(event) => {
          event.preventDefault()
          applyDescriptionSuggestion(item)
        }}
        className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors ${
          isActive
            ? "bg-red-50 dark:bg-rose-950/40 text-cath-red-700 dark:text-red-400"
            : "text-gray-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-[#272727]"
        }`}
      >
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${isActive ? "bg-white dark:bg-[#1A1A1A]" : "bg-gray-100 dark:bg-[#272727]"}`}>
          <Hash size={15} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">#{hashtagName}</span>
          <span className="block truncate text-xs text-gray-500 dark:text-neutral-400">
            {item.isChallenge ? "Challenge" : `${item.useCount || 0} uses`}
          </span>
        </span>
      </button>
    )
  }

  return (
    <div className={`md:col-span-2 flex-col gap-5 text-left ${mobileTab === "details" ? "flex" : "hidden md:flex"}`}>
      <h3 className="text-sm font-bold text-gray-800 dark:text-white uppercase tracking-wider">
        {t?.catSpeak?.reels?.createModal?.details || "Details"}
      </h3>

      {/* Title */}
      <TextInput
        id="title"
        label={t?.catSpeak?.reels?.createModal?.title || "Title"}
        placeholder={t?.catSpeak?.reels?.createModal?.titlePlaceholder || "Give your Reel a catchy title..."}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value)
          if (validationErrors.title) {
            setValidationErrors((prev) => {
              const next = { ...prev }
              delete next.title
              return next
            })
          }
        }}
        variant="square"
        maxLength={100}
        showCount
        error={validationErrors.title}
        required
        className="rounded-xl border-gray-300 dark:border-[#3F3F3F]"
      />

      {/* Description */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="description"
          className="text-sm font-semibold text-gray-700 dark:text-neutral-300"
        >
          {t?.catSpeak?.reels?.createModal?.description || "Description"}
        </label>
        <div className="relative">
          <div className="relative rounded-xl border border-gray-300 dark:border-[#3F3F3F] bg-white dark:bg-[#242424] shadow-sm transition-colors hover:border-cath-red-700 focus-within:border-cath-red-700 focus-within:ring-1 focus-within:ring-cath-red-700">
            <div
              ref={descriptionHighlightRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl p-3 text-sm leading-5 text-gray-800 dark:text-neutral-200"
              style={{ fontFamily: "inherit", whiteSpace: "pre-wrap", overflowWrap: "break-word", wordBreak: "break-word" }}
            >
              {renderHighlightedDescription(description, "text-[#2b5db0] dark:text-blue-400")}
            </div>
            <textarea
              ref={descriptionInputRef}
              id="description"
              placeholder={t?.catSpeak?.reels?.createModal?.descPlaceholder || "What's this video about? Add tags like #catspeak..."}
              value={description}
              onChange={(e) => {
                handleDescriptionChange(e)
                const el = e.target
                el.style.height = "auto"
                el.style.height = el.scrollHeight + "px"
              }}
              onKeyDown={handleDescriptionKeyDown}
              onKeyUp={handleDescriptionCursorUpdate}
              onClick={handleDescriptionCursorUpdate}
              onSelect={handleDescriptionCursorUpdate}
              onCut={handleDescriptionProtectedClipboard}
              onPaste={handleDescriptionProtectedClipboard}
              onScroll={handleDescriptionScroll}
              onBlur={() => {
                window.setTimeout(() => {
                  setActiveDescriptionTrigger(null)
                  setDebouncedDescriptionTrigger(null)
                }, 120)
              }}
              maxLength={DESCRIPTION_MAX_LENGTH}
              rows={3}
              className="relative z-10 min-h-[84px] w-full resize-none rounded-xl bg-transparent p-3 text-sm leading-5 text-transparent caret-gray-900 dark:caret-white outline-none placeholder:text-gray-400 dark:placeholder:text-neutral-500"
              style={{ fontFamily: "inherit", overflowY: "hidden", overflowWrap: "break-word", wordBreak: "break-word" }}
            />
          </div>

          {showDescriptionSuggestions && (
            <div
              role="listbox"
              className="absolute left-0 right-0 top-full z-40 mt-2 max-h-64 overflow-y-auto rounded-xl border border-border dark:border-[#3F3F3F] bg-white dark:bg-[#1A1A1A] py-1 shadow-xl"
            >
              {isFetchingDescriptionSuggestions ? (
                <div className="flex items-center gap-2 px-3 py-3 text-sm text-gray-500 dark:text-neutral-400">
                  <Loader2
                    size={15}
                    className="animate-spin text-cath-red-700"
                  />
                  <span>Searching...</span>
                </div>
              ) : activeSuggestions.length > 0 ? (
                activeSuggestions.map((item, index) => renderDescriptionSuggestion(item, index))
              ) : (
                <div className="px-3 py-3 text-sm text-gray-500 dark:text-neutral-400">No matches found</div>
              )}
            </div>
          )}
        </div>
        <span className="self-end px-2 text-[10px] text-gray-400 dark:text-neutral-400 font-semibold">
          {description.length} / {DESCRIPTION_MAX_LENGTH}
        </span>
      </div>

      {/* Privacy Badge Selector */}
      <div className="flex flex-col gap-2">
        <label className="text-sm font-semibold text-gray-700 dark:text-neutral-300">
          {t?.catSpeak?.reels?.createModal?.privacy || "Privacy"}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {PRIVACY_OPTIONS.map((item) => {
            const IconComponent = item.icon
            const isSelected = privacy === item.value
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setPrivacy(item.value)}
                className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-center transition-all duration-200 ${
                  isSelected
                    ? "border-cath-red-700 bg-red-50/40 dark:bg-rose-950/40 text-cath-red-700 dark:text-red-400 shadow-sm font-medium scale-[1.01]"
                    : "border-border dark:border-[#3F3F3F] hover:border-gray-300 dark:hover:border-neutral-500 text-gray-600 dark:text-neutral-300 hover:bg-gray-50/50 dark:hover:bg-[#272727]"
                }`}
              >
                <IconComponent
                  size={14}
                  className={
                    isSelected
                      ? "text-cath-red-700 dark:text-red-400 mb-1"
                      : "text-gray-400 dark:text-neutral-400 mb-1"
                  }
                />
                <span className="text-xs font-semibold">
                  {t?.catSpeak?.reels?.createModal?.privacyOptions?.[item.value] || item.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Video Trimming Section */}
      <div className="flex flex-col gap-2 pt-2 border-t border-border dark:border-[#3F3F3F]">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
            <Scissors size={15} className="text-gray-500 dark:text-neutral-400" />
            {t?.catSpeak?.reels?.createModal?.trimVideo || "Trim Video"}
          </label>
          {isTrimmed && (
            <button
              type="button"
              disabled={isTrimming}
              onClick={handleTrimReset}
              className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg text-cath-red-700 dark:text-red-400 bg-red-50 dark:bg-rose-950/40 hover:bg-red-100 dark:hover:bg-rose-900/50 transition-colors disabled:opacity-50"
            >
              <RotateCcw size={11} />
              <span>{t?.catSpeak?.reels?.createModal?.trimReset || "Reset"}</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-3 p-3.5 bg-gray-50 dark:bg-[#202020] border border-border/60 dark:border-[#3F3F3F] rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-gray-600 dark:text-neutral-300">
            <div className="flex items-center gap-3 font-mono">
              <span>
                {t?.catSpeak?.reels?.createModal?.trimStart || "Start"}:{" "}
                <strong className="text-gray-900 dark:text-white">{formatTime(trimStart)}</strong>
              </span>
              <span>—</span>
              <span>
                {t?.catSpeak?.reels?.createModal?.trimEnd || "End"}:{" "}
                <strong className="text-gray-900 dark:text-white">{formatTime(effectiveTrimEnd)}</strong>
              </span>
            </div>
            <div className="font-mono text-cath-red-700 dark:text-red-400 font-bold">
              {t?.catSpeak?.reels?.createModal?.trimSelectedDuration || "Selected clip"}:{" "}
              {formatTime(selectedTrimDuration)} / {formatTime(videoDuration)}
            </div>
          </div>

          {/* Dual-Handle Trim Timeline */}
          <div className="relative h-8 flex items-center select-none">
            {/* Base Track */}
            <div className="relative w-full h-3 rounded-lg bg-gray-200 dark:bg-[#2c2c2c] overflow-hidden border border-border/60 dark:border-[#3F3F3F]">
              {/* Trimmed-out left mask */}
              <div
                className="absolute inset-y-0 left-0 bg-gray-400/35 dark:bg-black/50"
                style={{ width: `${startPercent}%` }}
              />
              {/* Active selected segment */}
              <div
                className="absolute inset-y-0 bg-cath-red-700/25 dark:bg-red-500/30 border-x-2 border-cath-red-700 dark:border-red-400"
                style={{
                  left: `${startPercent}%`,
                  width: `${Math.max(0, endPercent - startPercent)}%`,
                }}
              />
              {/* Trimmed-out right mask */}
              <div
                className="absolute inset-y-0 right-0 bg-gray-400/35 dark:bg-black/50"
                style={{ width: `${Math.max(0, 100 - endPercent)}%` }}
              />
            </div>

            {/* Start Handle Range Input */}
            <input
              type="range"
              aria-label={t?.catSpeak?.reels?.createModal?.trimStart || "Trim start"}
              data-testid="reel-trim-start-slider"
              min={0}
              max={videoDuration || 100}
              step={0.05}
              disabled={!videoDuration || isTrimming}
              value={trimStart}
              onChange={(e) => handleTrimStartChange(parseFloat(e.target.value))}
              onMouseUp={handleTrimCommit}
              onTouchEnd={handleTrimCommit}
              onKeyUp={handleTrimCommit}
              className={`trim-dual-range absolute inset-0 w-full h-full appearance-none bg-transparent focus:outline-none ${
                videoDuration > 0 && trimStart > videoDuration * 0.85 ? "z-30" : "z-20"
              }`}
            />

            {/* End Handle Range Input */}
            <input
              type="range"
              aria-label={t?.catSpeak?.reels?.createModal?.trimEnd || "Trim end"}
              data-testid="reel-trim-end-slider"
              min={0}
              max={videoDuration || 100}
              step={0.05}
              disabled={!videoDuration || isTrimming}
              value={effectiveTrimEnd}
              onChange={(e) => handleTrimEndChange(parseFloat(e.target.value))}
              onMouseUp={handleTrimCommit}
              onTouchEnd={handleTrimCommit}
              onKeyUp={handleTrimCommit}
              className="trim-dual-range absolute inset-0 w-full h-full appearance-none bg-transparent focus:outline-none z-20"
            />
          </div>

          <p className="text-[10px] text-gray-400 dark:text-neutral-400 leading-normal font-medium">
            {t?.catSpeak?.reels?.createModal?.trimInstruction ||
              "Drag the start and end handles to trim the desired video segment before posting."}
          </p>
        </div>
      </div>

      {/* Cover selection layout */}
      <div className="flex flex-col gap-2 pt-2 border-t border-border dark:border-[#3F3F3F]">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
            <Image size={15} className="text-gray-500 dark:text-neutral-400" />
            {t?.catSpeak?.reels?.createModal?.coverThumbnail || "Cover Thumbnail"}
          </label>
          <div className="flex bg-gray-200/85 dark:bg-[#272727] p-1 rounded-xl text-xs font-bold shadow-sm">
            <button
              type="button"
              onClick={() => handleCoverTypeChange("frame")}
              className={`px-3 py-1.5 rounded-lg transition-all ${coverType === "frame" ? "bg-white dark:bg-[#1A1A1A] text-gray-800 dark:text-white shadow-sm" : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-white"}`}
            >
              {t?.catSpeak?.reels?.createModal?.extractFrame || "Extract Frame"}
            </button>
            <button
              type="button"
              onClick={() => handleCoverTypeChange("custom")}
              className={`px-3 py-1.5 rounded-lg transition-all ${coverType === "custom" ? "bg-white dark:bg-[#1A1A1A] text-gray-800 dark:text-white shadow-sm" : "text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-white"}`}
            >
              {t?.catSpeak?.reels?.createModal?.customImage || "Custom Image"}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 p-4 bg-gray-50 dark:bg-[#202020] border border-border/60 dark:border-[#3F3F3F] rounded-2xl mt-1.5 animate-fadeIn">
          {/* Video Player Container (preserves natural aspect ratio, always mounted, off-screen if coverType !== 'frame') */}
          <div
            style={{ aspectRatio: naturalAspectRatio }}
            className={`relative rounded-xl overflow-hidden bg-black border border-border/80 shadow-sm shrink-0 flex items-center justify-center mx-auto sm:mx-0 ${
              isLandscapeVideo
                ? "w-[180px] sm:w-[200px] max-h-[180px]"
                : "h-[160px] sm:h-[180px] max-w-[180px]"
            } ${
              coverType !== "frame"
                ? "absolute -left-[9999px] w-[1px] h-[1px] opacity-0 pointer-events-none"
                : ""
            }`}
          >
            <video
              ref={videoRef}
              src={videoPreviewUrl}
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={handleVideoLoadedMetadata}
              onDurationChange={handleVideoLoadedMetadata}
              onSeeked={handleVideoSeeked}
              onError={cancelCoverCapture}
              className="w-full h-full object-contain"
            />
            <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-md text-[9px] font-mono text-white px-1.5 py-0.5 rounded border border-white/10 select-none">
              {formatTime(currentTime)}
            </div>
            {isCapturing && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center backdrop-blur-[0.5px]">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>

          {coverType === "frame" ? (
            /* Frame Picker Controls & Filmstrip */
            <div className="flex-1 flex flex-col justify-between gap-3 text-left min-w-0">
              {/* Title & Scrubbing timeline */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center text-[10px] font-bold text-gray-500 tracking-wider">
                  <span>{t?.catSpeak?.reels?.createModal?.scrubTimeline || "SCRUB VIDEO TIMELINE"}</span>
                  <span className="font-mono text-cath-red-700">
                    {formatTime(clampedCoverSliderValue)} /{" "}
                    {formatTime(effectiveTrimEnd || videoDuration)}
                  </span>
                </div>

                <input
                  type="range"
                  data-testid="reel-cover-frame-slider"
                  min={sliderMin}
                  max={sliderMax}
                  step="0.01"
                  disabled={!videoDuration || isTrimming}
                  value={clampedCoverSliderValue}
                  onChange={handleSliderChange}
                  onMouseUp={handleSliderRelease}
                  onTouchEnd={handleSliderRelease}
                  onKeyUp={handleSliderRelease}
                  className="w-full h-2 bg-gray-200 dark:bg-[#272727] rounded-lg appearance-none cursor-pointer accent-cath-red-700 dark:accent-red-400 focus:outline-none shadow-inner cover-slider-range"
                />
              </div>

              {/* Quick Keyframes Filmstrip (preserves natural aspect ratio without cropping) */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold text-gray-500 dark:text-neutral-400 tracking-wider uppercase">
                  {t?.catSpeak?.reels?.createModal?.quickKeyframes || "Quick Keyframes"}
                </span>

                {isExtractingFilmstrip ? (
                  <div className="flex items-center justify-center h-14 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl gap-2 shadow-sm">
                    <div className="w-3.5 h-3.5 border-2 border-cath-red-700 dark:border-red-400 border-t-transparent rounded-full animate-spin" />
                    <span className="text-[10px] text-gray-400 dark:text-neutral-400 font-bold">
                      {t?.catSpeak?.reels?.createModal?.extractingKeyframes || "Extracting keyframes..."}
                    </span>
                  </div>
                ) : filmstripFrames.length > 0 ? (
                  <div className="grid grid-cols-6 gap-1 bg-white dark:bg-[#1A1A1A] p-1 border border-border dark:border-[#3F3F3F] rounded-xl shadow-sm items-center">
                    {filmstripFrames.map((frame, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => handleKeyframeSelect(frame.time)}
                        style={{
                          aspectRatio:
                            frame.width && frame.height
                              ? `${frame.width} / ${frame.height}`
                              : naturalAspectRatio,
                        }}
                        className={`relative w-full rounded-md overflow-hidden bg-black border transition-all duration-200 hover:scale-[1.03] ${
                          Math.abs(currentTime - frame.time) < 0.15
                            ? "border-cath-red-700 dark:border-red-400 ring-1 ring-cath-red-700 dark:ring-red-400 scale-[1.01]"
                            : "border-transparent hover:border-gray-300 dark:hover:border-neutral-500"
                        }`}
                      >
                        <img
                          src={frame.url}
                          alt={`Keyframe ${index + 1}`}
                          className="w-full h-full object-contain select-none"
                        />
                        <span className="absolute bottom-0.5 left-0.5 right-0.5 text-[5px] font-mono text-center text-white bg-black/60 rounded p-0.2 select-none">
                          {formatTime(frame.time)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-14 bg-white dark:bg-[#1A1A1A] border border-border dark:border-[#3F3F3F] rounded-xl shadow-sm">
                    <span className="text-[10px] text-gray-400 dark:text-neutral-400 font-bold">
                      {t?.catSpeak?.reels?.createModal?.noFrames || "No frames available"}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-[9px] text-gray-400 dark:text-neutral-400 leading-normal font-medium mt-1">
                {t?.catSpeak?.reels?.createModal?.coverInstruction || "Scrub the timeline or select a quick keyframe to auto-update the cover image. Your chosen frame will be uploaded as the Reel's cover thumbnail."}
              </p>
            </div>
          ) : (
            /* Custom Image Selection Controls */
            <div className="flex-1 flex flex-col sm:flex-row gap-4 items-center w-full">
              <div className="relative min-w-[84px] max-w-[130px] min-h-[96px] max-h-[140px] rounded-xl overflow-hidden bg-gray-100 dark:bg-[#242424] border border-border/80 dark:border-[#3F3F3F] shadow-sm shrink-0 flex items-center justify-center mx-auto sm:mx-0 p-1">
                {coverPreviewUrl ? (
                  <img
                    src={coverPreviewUrl}
                    alt="Custom Cover Preview"
                    className="max-w-full max-h-[130px] w-auto h-auto object-contain rounded-lg"
                  />
                ) : (
                  <Image className="text-gray-300 dark:text-neutral-600" size={24} />
                )}
              </div>

              <div className="flex-1 text-left flex flex-col justify-center py-1 w-full">
                {!coverPreviewUrl || !coverFile ? (
                  <div
                    onDragEnter={handleCoverDrag}
                    onDragOver={handleCoverDrag}
                    onDragLeave={handleCoverDrag}
                    onDrop={handleCoverDrop}
                    onClick={() => coverInputRef.current?.click()}
                    className={`border border-dashed rounded-xl h-[96px] flex flex-col items-center justify-center cursor-pointer transition-all duration-250 ${
                      isCoverDragging
                        ? "border-cath-red-700 bg-red-50/30 dark:bg-rose-950/40"
                        : "border-gray-300 dark:border-[#3F3F3F] hover:border-gray-400 dark:hover:border-neutral-500 hover:bg-gray-50 dark:hover:bg-[#272727] bg-white dark:bg-[#242424]"
                    }`}
                  >
                    <input
                      type="file"
                      ref={coverInputRef}
                      onChange={(e) => {
                        const selected = e.target.files?.[0]
                        e.target.value = ""
                        handleCoverSelect(selected)
                      }}
                      accept="image/png,image/jpeg,image/webp,image/jpg"
                      className="hidden"
                    />
                    <UploadCloud
                      size={18}
                      className="text-cath-red-700 dark:text-red-400 mb-1"
                    />
                    <p className="text-[10px] font-bold text-gray-700 dark:text-neutral-200">
                      {t?.catSpeak?.reels?.createModal?.uploadCustomCover || "Upload custom cover"}
                    </p>
                    <p className="text-[8px] text-gray-400 dark:text-neutral-400 mt-0.5">
                      {t?.catSpeak?.reels?.createModal?.coverFormat || "PNG, JPG up to 5MB"}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] text-cath-red-700 dark:text-red-400 font-bold uppercase tracking-wider">
                      {t?.catSpeak?.reels?.createModal?.customImageUploaded || "Custom Image Uploaded"}
                    </span>
                    <div className="text-xs font-bold text-gray-700 dark:text-neutral-200 truncate max-w-[200px] mt-0.5">
                      {coverFile?.name}
                    </div>
                    <div className="text-[9px] text-gray-400 dark:text-neutral-400 font-semibold font-mono">
                      {(coverFile?.size / (1024 * 1024)).toFixed(2)} MB
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCustomCover}
                      className="mt-2 self-start px-2.5 py-1 text-[10px] bg-red-50 dark:bg-rose-950/40 hover:bg-red-100 dark:hover:bg-rose-900/50 text-red-600 dark:text-red-400 rounded-lg font-bold transition-colors flex items-center gap-1 shadow-sm border border-red-100/50 dark:border-rose-900/40 active:scale-95"
                    >
                      <Trash2 size={11} />
                      {t?.catSpeak?.reels?.createModal?.removeImage || "Remove Image"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {validationErrors.cover && (
          <span className="text-xs text-red-500 flex items-center gap-1 mt-1 font-semibold">
            <AlertCircle size={12} />
            {validationErrors.cover}
          </span>
        )}
      </div>
    </div>
  )
}

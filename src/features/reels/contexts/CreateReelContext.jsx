/* eslint-disable react-refresh/only-export-components */
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { Globe, Users, Lock } from "lucide-react";
import toast from "react-hot-toast";
import { useLanguage } from "@/shared/context/LanguageContext";
import { store } from "@/store";
import {
  reelsApi,
  useCreateReelMutation,
  useSearchReelHashtagsQuery,
  useSearchReelMentionsQuery,
  useLazyCheckUploadEligibilityQuery,
} from "@/store/api/reelsApi";
import { useGlobalTask } from "@/shared/hooks/useGlobalTask.jsx";
import { useSubmitLock } from "@/shared/hooks/useSubmitLock";
import {
  SAFE_RASTER_IMAGE_EXTENSIONS,
  SAFE_RASTER_IMAGE_MIME_TYPES,
  validateUploadFile,
} from "@/shared/utils/fileValidation";
import {
  MIN_TRIM_DURATION_SECONDS,
  MAX_REEL_VIDEO_BYTES,
  clampTrimRange,
  isTrimRangeModified,
  captureValidatedCoverFrame,
  extractFilmstripFrames,
  trimVideoFile,
  isAbortError,
} from "../utils/videoProcessing";

export const DESCRIPTION_TRIGGER_REGEX =
  /(^|[\s([{])([@#])([\p{L}\p{N}_.-]{0,50})$/u;
export const DESCRIPTION_LINK_REGEX = /([@#][\p{L}\p{N}_.-]+)/gu;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const PRIVACY_OPTIONS = [
  { value: "Public", label: "Public", icon: Globe },
  { value: "FriendsOnly", label: "Friends Only", icon: Users },
  { value: "Private", label: "Private", icon: Lock },
];

export const normalizeChallengeHashtag = (challenge) => {
  const rawHashtag = String(challenge?.hashtag || "").trim();
  if (!rawHashtag) return "";

  const hashtag = rawHashtag.replace(/^#+/, "").replace(/\s+/g, "");
  return hashtag ? `#${hashtag}` : "";
};

export const buildChallengeDescription = (lockedHashtag, value = "") => {
  const text = String(value || "").slice(0, DESCRIPTION_MAX_LENGTH);

  if (!lockedHashtag) return text;

  if (text.includes(lockedHashtag)) {
    return text;
  }

  if (!text.trim()) {
    return `${lockedHashtag} `;
  }

  return `${text} ${lockedHashtag}`.slice(0, DESCRIPTION_MAX_LENGTH);
};

export const detectDescriptionTrigger = (
  value,
  caretPosition = value.length,
) => {
  const beforeCaret = value.slice(0, caretPosition);
  const match = beforeCaret.match(DESCRIPTION_TRIGGER_REGEX);

  if (!match) return null;

  const marker = match[2];
  const query = match[3] || "";
  const start = beforeCaret.length - marker.length - query.length;

  return {
    type: marker === "@" ? "mention" : "hashtag",
    marker,
    query,
    start,
    end: caretPosition,
  };
};

export const getHashtagName = (item) =>
  String(item?.hashtag || "")
    .replace(/^#+/, "")
    .trim();

export const getMentionUsername = (item) =>
  String(item?.username || item?.nickname || "")
    .replace(/^@+/, "")
    .replace(/\s+/g, "")
    .trim();

export const renderHighlightedDescription = (text, tokenClassName) => {
  if (!text) return null;

  const parts = [];
  let lastIndex = 0;

  for (const match of text.matchAll(DESCRIPTION_LINK_REGEX)) {
    const token = match[0];
    const index = match.index || 0;

    if (index > lastIndex) {
      parts.push(text.slice(lastIndex, index));
    }

    parts.push(
      <span key={`${token}-${index}`} className={tokenClassName}>
        {token}
      </span>,
    );

    lastIndex = index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
};

const CreateReelContext = createContext();

export const useCreateReelContext = () => useContext(CreateReelContext);

export const CreateReelProvider = ({ children, open, onClose, challenge }) => {
  const { t } = useLanguage();
  const [createReel, { isSuccess, error: apiError }] =
    useCreateReelMutation();
  const lockedChallengeHashtag = useMemo(
    () => normalizeChallengeHashtag(challenge),
    [challenge],
  );

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState(() =>
    buildChallengeDescription(lockedChallengeHashtag),
  );
  const [activeDescriptionTrigger, setActiveDescriptionTrigger] =
    useState(null);
  const [debouncedDescriptionTrigger, setDebouncedDescriptionTrigger] =
    useState(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [privacy, setPrivacy] = useState("Public");

  // File states & previews (frame cover and custom cover are stored in separate slots
  // so toggling between "Extract Frame" and "Custom Image" tabs never loses either cover)
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState("");
  const [frameCoverFile, setFrameCoverFile] = useState(null);
  const [frameCoverPreviewUrl, setFrameCoverPreviewUrl] = useState("");
  const [customCoverFile, setCustomCoverFile] = useState(null);
  const [customCoverPreviewUrl, setCustomCoverPreviewUrl] = useState("");
  const [coverType, setCoverTypeState] = useState("frame"); // "frame" | "custom"

  const coverFile = coverType === "custom" ? customCoverFile : frameCoverFile;
  const coverPreviewUrl =
    coverType === "custom" ? customCoverPreviewUrl : frameCoverPreviewUrl;

  // Video dimensions & Trim states
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 });
  const [videoDuration, setVideoDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [isTrimming, setIsTrimming] = useState(false);
  const [trimProgress, setTrimProgress] = useState(0);
  const [submitStage, setSubmitStage] = useState(""); // "" | "preparing-cover" | "checking-eligibility" | "trimming" | "uploading"

  // Upload progress state
  const [isUploading, setIsUploading] = useState(false);
  const [currentUploadId, setCurrentUploadId] = useState(null);

  const { tasks, startTask } = useGlobalTask();

  const currentUpload = useMemo(() => {
    return tasks ? tasks.find((u) => u.id === currentUploadId) : null;
  }, [tasks, currentUploadId]);

  const uploadProgress = currentUpload ? Math.floor(currentUpload.progress) : 0;

  // UI Drag-and-drop active states
  const [isVideoDragging, setIsVideoDragging] = useState(false);
  const [isCoverDragging, setIsCoverDragging] = useState(false);

  // Validation / Custom error state
  const [validationErrors, setValidationErrors] = useState({});
  const [generalError, setGeneralError] = useState("");

  // Cover Frame Picker states
  const [currentTime, setCurrentTime] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);

  // Interactive Cover selector states
  const [previewMode, setPreviewMode] = useState("video"); // "video" | "cover"
  const [filmstripFrames, setFilmstripFrames] = useState([]);
  const [isExtractingFilmstrip, setIsExtractingFilmstrip] = useState(false);

  // Mobile Tab selector state
  const [mobileTab, setMobileTab] = useState("details"); // "details" | "preview"

  // Refs for DOM & race-free synchronization
  const videoInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const videoRef = useRef(null);
  const descriptionInputRef = useRef(null);
  const descriptionHighlightRef = useRef(null);

  // Monotonic video session ID: incremented whenever video is selected, discarded, or modal closes
  const videoSessionRef = useRef(0);
  const coverTypeRef = useRef("frame");
  const videoPreviewUrlRef = useRef("");
  const frameCoverPreviewUrlRef = useRef("");
  const customCoverPreviewUrlRef = useRef("");

  const setCoverType = useCallback((nextType) => {
    coverTypeRef.current = nextType;
    setCoverTypeState(nextType);
  }, []);

  const filmstripRequestRef = useRef(0);
  const filmstripSourceRef = useRef("");
  const filmstripAbortRef = useRef(null);
  const metadataSourceRef = useRef("");

  const coverCaptureRequestRef = useRef(0);
  const coverAbortRef = useRef(null);
  const coverCaptureTimeoutRef = useRef(null);
  const activeCoverPromiseRef = useRef(null);
  const frameCoverStateRef = useRef({
    sessionId: 0,
    file: null,
    capturedTime: null,
    dirty: true,
  });
  const customCoverStateRef = useRef({
    sessionId: 0,
    file: null,
  });

  const trimStateRef = useRef({
    start: 0,
    end: 0,
    duration: 0,
  });
  const trimmedVideoCacheRef = useRef(null);
  const submitAbortRef = useRef(null);

  const requestedFrameTimeRef = useRef(0);
  const sliderSeekTimeoutRef = useRef(null);
  const lastSliderSeekAtRef = useRef(0);

  const isTrimmed = useMemo(
    () => isTrimRangeModified(trimStart, trimEnd, videoDuration),
    [trimStart, trimEnd, videoDuration],
  );

  const selectedTrimDuration = useMemo(() => {
    if (!Number.isFinite(videoDuration) || videoDuration <= 0) return 0;
    return Math.max(0, (trimEnd || videoDuration) - trimStart);
  }, [trimStart, trimEnd, videoDuration]);

  const replaceVideoPreviewUrl = useCallback((nextUrl) => {
    if (videoPreviewUrlRef.current && videoPreviewUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(videoPreviewUrlRef.current);
    }
    videoPreviewUrlRef.current = nextUrl;
    setVideoPreviewUrl(nextUrl);
  }, []);

  const replaceFrameCoverPreviewUrl = useCallback((nextUrl) => {
    if (
      frameCoverPreviewUrlRef.current &&
      frameCoverPreviewUrlRef.current !== nextUrl
    ) {
      URL.revokeObjectURL(frameCoverPreviewUrlRef.current);
    }
    frameCoverPreviewUrlRef.current = nextUrl;
    setFrameCoverPreviewUrl(nextUrl);
  }, []);

  const replaceCustomCoverPreviewUrl = useCallback((nextUrl) => {
    if (
      customCoverPreviewUrlRef.current &&
      customCoverPreviewUrlRef.current !== nextUrl
    ) {
      URL.revokeObjectURL(customCoverPreviewUrlRef.current);
    }
    customCoverPreviewUrlRef.current = nextUrl;
    setCustomCoverPreviewUrl(nextUrl);
  }, []);

  const setCoverFile = useCallback((nextFile) => {
    if (coverTypeRef.current === "custom") {
      setCustomCoverFile(nextFile);
    } else {
      setFrameCoverFile(nextFile);
    }
  }, []);

  const setCoverPreviewUrl = useCallback(
    (nextUrl) => {
      if (coverTypeRef.current === "custom") {
        replaceCustomCoverPreviewUrl(nextUrl);
      } else {
        replaceFrameCoverPreviewUrl(nextUrl);
      }
    },
    [replaceCustomCoverPreviewUrl, replaceFrameCoverPreviewUrl],
  );

  // Only revoke active Object URLs on actual unmount (never revoke video or custom cover URL on tab switches!)
  useEffect(() => {
    return () => {
      coverAbortRef.current?.abort();
      filmstripAbortRef.current?.abort();
      submitAbortRef.current?.abort();
      if (videoPreviewUrlRef.current) {
        URL.revokeObjectURL(videoPreviewUrlRef.current);
        videoPreviewUrlRef.current = "";
      }
      if (frameCoverPreviewUrlRef.current) {
        URL.revokeObjectURL(frameCoverPreviewUrlRef.current);
        frameCoverPreviewUrlRef.current = "";
      }
      if (customCoverPreviewUrlRef.current) {
        URL.revokeObjectURL(customCoverPreviewUrlRef.current);
        customCoverPreviewUrlRef.current = "";
      }
    };
  }, []);

  const clearScheduledSliderSeek = useCallback(() => {
    if (sliderSeekTimeoutRef.current !== null) {
      window.clearTimeout(sliderSeekTimeoutRef.current);
      sliderSeekTimeoutRef.current = null;
    }
  }, []);

  const seekPreviewVideoThrottled = useCallback(
    (targetTime) => {
      const elapsedSinceLastSeek = Date.now() - lastSliderSeekAtRef.current;
      const seekDelay = Math.max(0, 80 - elapsedSinceLastSeek);
      clearScheduledSliderSeek();

      const applySeek = () => {
        const video = videoRef.current;
        if (!video || video.readyState < 1) return;
        if (Math.abs(video.currentTime - targetTime) > 0.03) {
          try {
            video.currentTime = targetTime;
          } catch {
            // Ignore transient seek error before metadata settles
          }
        }
        lastSliderSeekAtRef.current = Date.now();
      };

      if (seekDelay === 0) {
        applySeek();
        return;
      }

      sliderSeekTimeoutRef.current = window.setTimeout(() => {
        sliderSeekTimeoutRef.current = null;
        applySeek();
      }, seekDelay);
    },
    [clearScheduledSliderSeek],
  );

  const flushScheduledSliderSeek = useCallback(() => {
    clearScheduledSliderSeek();
    const video = videoRef.current;
    if (!video || video.readyState < 1) return;

    const targetTime = requestedFrameTimeRef.current;
    if (Math.abs(video.currentTime - targetTime) > 0.03) {
      try {
        video.currentTime = targetTime;
      } catch {
        // Ignore
      }
    }
    lastSliderSeekAtRef.current = Date.now();
  }, [clearScheduledSliderSeek]);

  const clearCoverCaptureTimeout = useCallback(() => {
    if (coverCaptureTimeoutRef.current !== null) {
      window.clearTimeout(coverCaptureTimeoutRef.current);
      coverCaptureTimeoutRef.current = null;
    }
  }, []);

  const abortAllMediaOperations = useCallback(() => {
    clearCoverCaptureTimeout();
    clearScheduledSliderSeek();
    if (coverAbortRef.current) {
      coverAbortRef.current.abort();
      coverAbortRef.current = null;
    }
    if (filmstripAbortRef.current) {
      filmstripAbortRef.current.abort();
      filmstripAbortRef.current = null;
    }
    if (submitAbortRef.current) {
      submitAbortRef.current.abort();
      submitAbortRef.current = null;
    }
    activeCoverPromiseRef.current = null;
  }, [clearCoverCaptureTimeout, clearScheduledSliderSeek]);

  const cancelCoverCapture = useCallback(() => {
    clearCoverCaptureTimeout();
    clearScheduledSliderSeek();
    coverCaptureRequestRef.current += 1;
    if (coverAbortRef.current) {
      coverAbortRef.current.abort();
      coverAbortRef.current = null;
    }
    activeCoverPromiseRef.current = null;
    setIsCapturing(false);
  }, [clearCoverCaptureTimeout, clearScheduledSliderSeek]);

  const hashtagSearchArgs = useMemo(
    () => ({
      query:
        debouncedDescriptionTrigger?.type === "hashtag"
          ? debouncedDescriptionTrigger.query
          : "",
      take: 8,
    }),
    [debouncedDescriptionTrigger?.type, debouncedDescriptionTrigger?.query],
  );

  const mentionSearchArgs = useMemo(
    () => ({
      query:
        debouncedDescriptionTrigger?.type === "mention"
          ? debouncedDescriptionTrigger.query
          : "",
      take: 8,
    }),
    [debouncedDescriptionTrigger?.type, debouncedDescriptionTrigger?.query],
  );

  const { data: hashtagResults = [], isFetching: isFetchingHashtags } =
    useSearchReelHashtagsQuery(hashtagSearchArgs, {
      skip: !open || debouncedDescriptionTrigger?.type !== "hashtag",
    });

  const { data: mentionResults = [], isFetching: isFetchingMentions } =
    useSearchReelMentionsQuery(mentionSearchArgs, {
      skip: !open || debouncedDescriptionTrigger?.type !== "mention",
    });

  const [checkUploadEligibility] = useLazyCheckUploadEligibilityQuery();
  const { runLocked: runSubmitLocked } = useSubmitLock();

  const hashtagSuggestions = useMemo(
    () => hashtagResults.filter((item) => getHashtagName(item)),
    [hashtagResults],
  );

  const mentionSuggestions = useMemo(
    () => mentionResults.filter((item) => getMentionUsername(item)),
    [mentionResults],
  );

  const activeSuggestions =
    activeDescriptionTrigger?.type === "hashtag"
      ? hashtagSuggestions
      : mentionSuggestions;

  const isFetchingDescriptionSuggestions =
    activeDescriptionTrigger?.type === "hashtag"
      ? isFetchingHashtags
      : isFetchingMentions;

  const hasSettledDescriptionTrigger = Boolean(
    activeDescriptionTrigger &&
      debouncedDescriptionTrigger &&
      activeDescriptionTrigger.type === debouncedDescriptionTrigger.type &&
      activeDescriptionTrigger.query === debouncedDescriptionTrigger.query &&
      activeDescriptionTrigger.start === debouncedDescriptionTrigger.start &&
      activeDescriptionTrigger.end === debouncedDescriptionTrigger.end,
  );

  const showDescriptionSuggestions = hasSettledDescriptionTrigger;

  useEffect(() => {
    if (!open) return;
    setDescription((currentDescription) =>
      buildChallengeDescription(lockedChallengeHashtag, currentDescription),
    );
  }, [open, lockedChallengeHashtag]);

  useEffect(() => {
    if (!activeDescriptionTrigger) {
      setDebouncedDescriptionTrigger(null);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setDebouncedDescriptionTrigger(activeDescriptionTrigger);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [activeDescriptionTrigger]);

  useEffect(() => {
    setActiveSuggestionIndex(0);
  }, [
    activeDescriptionTrigger?.type,
    activeDescriptionTrigger?.query,
    activeSuggestions.length,
  ]);

  useEffect(() => {
    const el = descriptionInputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, [description]);

  // Format seconds to readable timer format (MM:SS.t)
  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${ms}`;
  };

  // Apply discovered video metadata cleanly once per session
  const applyDiscoveredMetadata = useCallback(
    (sessionId, duration, width, height) => {
      if (sessionId !== videoSessionRef.current) return;
      if (!Number.isFinite(duration) || duration <= 0) return;

      setVideoDuration((prev) =>
        Math.abs((prev || 0) - duration) < 0.01 ? prev : duration,
      );

      if (width > 0 && height > 0) {
        setVideoDimensions((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        );
      }

      if (trimStateRef.current.duration <= 0) {
        trimStateRef.current = {
          start: 0,
          end: duration,
          duration,
        };
        setTrimStart(0);
        setTrimEnd(duration);
      } else {
        const clamped = clampTrimRange(
          trimStateRef.current.start,
          trimStateRef.current.end || duration,
          duration,
        );
        trimStateRef.current = {
          start: clamped.start,
          end: clamped.end,
          duration,
        };
        setTrimStart(clamped.start);
        setTrimEnd(clamped.end);
      }
    },
    [],
  );

  // Sequential background keyframe extraction engine across [segmentStart, segmentEnd]
  const generateFilmstrip = useCallback(
    async (
      videoUrl,
      duration,
      {
        segmentStart = 0,
        segmentEnd = duration,
        sessionId = videoSessionRef.current,
      } = {},
    ) => {
      if (!videoUrl || !Number.isFinite(duration) || duration <= 0) return;
      if (sessionId !== videoSessionRef.current) return;

      const safeEnd =
        Number.isFinite(segmentEnd) && segmentEnd > segmentStart
          ? segmentEnd
          : duration;
      const sourceKey = `${sessionId}:${videoUrl}:${Math.round(segmentStart * 100)}:${Math.round(safeEnd * 100)}`;
      if (filmstripSourceRef.current === sourceKey) return;

      if (filmstripAbortRef.current) {
        filmstripAbortRef.current.abort();
      }
      const abortController = new AbortController();
      filmstripAbortRef.current = abortController;

      const requestId = ++filmstripRequestRef.current;
      filmstripSourceRef.current = sourceKey;

      setIsExtractingFilmstrip(true);

      try {
        const frames = await extractFilmstripFrames(videoUrl, {
          count: 6,
          segmentStart,
          segmentEnd: safeEnd,
          signal: abortController.signal,
        });

        if (
          requestId === filmstripRequestRef.current &&
          sessionId === videoSessionRef.current &&
          !abortController.signal.aborted
        ) {
          setFilmstripFrames(frames);
        }
      } catch (err) {
        if (!isAbortError(err)) {
          console.error("Error generating filmstrip:", err);
        }
      } finally {
        if (
          requestId === filmstripRequestRef.current &&
          sessionId === videoSessionRef.current
        ) {
          setIsExtractingFilmstrip(false);
        }
      }
    },
    [],
  );

  /**
   * Core race-safe, pixel-validated frame cover extraction.
   * Returns the validated File (or null / throws if throwOnError = true).
   */
  const requestFrameCoverCapture = useCallback(
    ({
      targetTime = requestedFrameTimeRef.current,
      allowFallbackTimestamps = false,
      sessionId = videoSessionRef.current,
      videoUrlOverride = null,
      throwOnError = false,
    } = {}) => {
      const sourceUrl = videoUrlOverride || videoPreviewUrlRef.current;
      if (!sourceUrl || sessionId !== videoSessionRef.current) {
        return Promise.resolve(null);
      }

      if (coverAbortRef.current) {
        coverAbortRef.current.abort();
      }
      const abortController = new AbortController();
      coverAbortRef.current = abortController;

      const requestId = ++coverCaptureRequestRef.current;
      setIsCapturing(true);

      clearCoverCaptureTimeout();
      const timeoutId = window.setTimeout(() => {
        if (coverCaptureTimeoutRef.current !== timeoutId) return;
        coverCaptureTimeoutRef.current = null;
        abortController.abort();
        if (
          requestId === coverCaptureRequestRef.current &&
          sessionId === videoSessionRef.current
        ) {
          setIsCapturing(false);
          if (coverTypeRef.current === "frame") {
            setGeneralError(
              t?.catSpeak?.reels?.createModal?.coverCaptureTimeout ||
                "Preparing the cover took too long. Try another frame or upload a custom cover.",
            );
          }
        }
      }, 15000);
      coverCaptureTimeoutRef.current = timeoutId;

      const capturePromise = (async () => {
        try {
          const { start, end } = trimStateRef.current;
          const result = await captureValidatedCoverFrame({
            videoElement:
              videoRef.current && videoRef.current.src === sourceUrl
                ? videoRef.current
                : null,
            videoUrl: sourceUrl,
            targetTime,
            trimStart: start,
            trimEnd: end > start ? end : null,
            allowFallbackTimestamps,
            maxDim: 1080,
            quality: 0.88,
            signal: abortController.signal,
          });

          if (
            abortController.signal.aborted ||
            requestId !== coverCaptureRequestRef.current ||
            sessionId !== videoSessionRef.current
          ) {
            return null;
          }

          applyDiscoveredMetadata(
            sessionId,
            result.duration,
            result.videoWidth,
            result.videoHeight,
          );

          const newCoverUrl = URL.createObjectURL(result.file);
          replaceFrameCoverPreviewUrl(newCoverUrl);
          setFrameCoverFile(result.file);

          requestedFrameTimeRef.current = result.capturedTime;
          setCurrentTime(result.capturedTime);

          // Sync visible frame picker element if needed
          if (
            videoRef.current &&
            videoRef.current.readyState >= 1 &&
            Math.abs(videoRef.current.currentTime - result.capturedTime) > 0.04
          ) {
            try {
              videoRef.current.currentTime = result.capturedTime;
            } catch {
              // Ignore
            }
          }

          frameCoverStateRef.current = {
            sessionId,
            file: result.file,
            capturedTime: result.capturedTime,
            dirty: false,
          };

          if (coverTypeRef.current === "frame") {
            setValidationErrors((prev) => {
              if (!prev.cover) return prev;
              const next = { ...prev };
              delete next.cover;
              return next;
            });
            setGeneralError("");
          }

          // Kick off initial filmstrip once duration is known
          if (result.duration > 0 && !filmstripSourceRef.current.startsWith(`${sessionId}:`)) {
            const activeTrim = trimStateRef.current;
            generateFilmstrip(sourceUrl, result.duration, {
              segmentStart: activeTrim.start,
              segmentEnd: activeTrim.end || result.duration,
              sessionId,
            });
          }

          return result.file;
        } catch (err) {
          if (isAbortError(err)) {
            if (throwOnError) throw err;
            return null;
          }

          if (
            requestId === coverCaptureRequestRef.current &&
            sessionId === videoSessionRef.current
          ) {
            console.error("Frame capture error:", err);
            // Never keep a stale or invalid frame cover on failure!
            replaceFrameCoverPreviewUrl("");
            setFrameCoverFile(null);
            frameCoverStateRef.current = {
              sessionId,
              file: null,
              capturedTime: null,
              dirty: true,
            };

            const errorMsg =
              err?.code === "BLACK_FRAME"
                ? t?.catSpeak?.reels?.createModal?.coverBlackFrameError ||
                  "This frame is black or empty. Please pick another timestamp or upload a custom cover."
                : t?.catSpeak?.reels?.createModal?.coverCaptureError ||
                  "Could not capture that frame. Try another point or upload a custom cover.";
            if (coverTypeRef.current === "frame" || throwOnError) {
              setGeneralError(errorMsg);
            }

            if (throwOnError) {
              throw new Error(errorMsg);
            }
          }
          return null;
        } finally {
          if (
            requestId === coverCaptureRequestRef.current &&
            sessionId === videoSessionRef.current
          ) {
            clearCoverCaptureTimeout();
            setIsCapturing(false);
          }
          if (activeCoverPromiseRef.current?.promise === capturePromise) {
            activeCoverPromiseRef.current = null;
          }
        }
      })();

      activeCoverPromiseRef.current = {
        sessionId,
        promise: capturePromise,
      };

      return capturePromise;
    },
    [
      applyDiscoveredMetadata,
      clearCoverCaptureTimeout,
      generateFilmstrip,
      replaceFrameCoverPreviewUrl,
      t,
    ],
  );

  // Kept for backwards compatibility if called directly
  const captureFrame = useCallback(
    (targetTime) =>
      requestFrameCoverCapture({
        targetTime,
        allowFallbackTimestamps: false,
      }),
    [requestFrameCoverCapture],
  );

  const resetAllMediaAndFormState = useCallback(() => {
    videoSessionRef.current += 1;
    abortAllMediaOperations();

    coverCaptureRequestRef.current += 1;
    filmstripRequestRef.current += 1;
    filmstripSourceRef.current = "";
    metadataSourceRef.current = "";
    requestedFrameTimeRef.current = 0;
    lastSliderSeekAtRef.current = 0;

    frameCoverStateRef.current = {
      sessionId: videoSessionRef.current,
      file: null,
      capturedTime: null,
      dirty: true,
    };
    customCoverStateRef.current = {
      sessionId: videoSessionRef.current,
      file: null,
    };
    trimStateRef.current = { start: 0, end: 0, duration: 0 };
    trimmedVideoCacheRef.current = null;

    setTitle("");
    setDescription(buildChallengeDescription(lockedChallengeHashtag));
    setActiveDescriptionTrigger(null);
    setDebouncedDescriptionTrigger(null);
    setActiveSuggestionIndex(0);
    setPrivacy("Public");
    setCoverType("frame");
    setVideoDimensions({ width: 0, height: 0 });
    setVideoDuration(0);
    setTrimStart(0);
    setTrimEnd(0);
    setIsTrimming(false);
    setTrimProgress(0);
    setSubmitStage("");
    setCurrentTime(0);
    setFilmstripFrames([]);
    setIsExtractingFilmstrip(false);
    setPreviewMode("video");
    setMobileTab("details");
    setIsCapturing(false);

    if (videoRef.current) {
      try {
        videoRef.current.pause();
        videoRef.current.removeAttribute("src");
        videoRef.current.src = "";
        videoRef.current.load();
      } catch (err) {
        console.warn("[CreateReelModal] Failed to reset video preview.", err);
      }
    }

    replaceVideoPreviewUrl("");
    setVideoFile(null);

    replaceFrameCoverPreviewUrl("");
    setFrameCoverFile(null);
    replaceCustomCoverPreviewUrl("");
    setCustomCoverFile(null);

    if (videoInputRef.current) {
      videoInputRef.current.value = "";
    }
    if (coverInputRef.current) {
      coverInputRef.current.value = "";
    }

    setIsVideoDragging(false);
    setIsCoverDragging(false);
    setValidationErrors({});
    setGeneralError("");
  }, [
    abortAllMediaOperations,
    lockedChallengeHashtag,
    replaceCustomCoverPreviewUrl,
    replaceFrameCoverPreviewUrl,
    replaceVideoPreviewUrl,
    setCoverType,
  ]);

  // Handle closing modal and resetting form/previews
  const handleClose = useCallback(() => {
    resetAllMediaAndFormState();
    setIsUploading(false);
    setCurrentUploadId(null);
    if (onClose) onClose();
  }, [onClose, resetAllMediaAndFormState]);

  const handleMinimize = useCallback(() => {
    // Do not allow minimizing mid-trim; cancel or wait for upload handoff
    if (isTrimming || submitStage === "preparing-cover") return;
    if (onClose) onClose();
  }, [isTrimming, onClose, submitStage]);

  const handleCancelUpload = useCallback(() => {
    handleClose();
  }, [handleClose]);

  useEffect(() => {
    if (isSuccess) {
      toast.success(
        t?.catSpeak?.reels?.uploadSuccess || "Reel uploaded successfully",
      );
      const timer = setTimeout(() => {
        handleClose();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isSuccess, handleClose, t]);

  // Discard/Clear video file
  const handleDiscardVideo = useCallback(() => {
    resetAllMediaAndFormState();
    setIsUploading(false);
  }, [resetAllMediaAndFormState]);

  // Handle Video select (supports rapid video switching cleanly)
  const handleVideoSelect = useCallback(
    (file) => {
      if (!file) return;

      const videoCheck = validateUploadFile(file, {
        maxBytes: MAX_REEL_VIDEO_BYTES,
      });
      if (
        !file.type.startsWith("video/") ||
        (!videoCheck.valid && videoCheck.reason === "type")
      ) {
        setValidationErrors((prev) => ({
          ...prev,
          video:
            t.catSpeak?.reels?.videoFormatError ||
            "Please upload a valid video file.",
        }));
        return;
      }

      if (!videoCheck.valid && videoCheck.reason === "size") {
        setValidationErrors((prev) => ({
          ...prev,
          video:
            t.catSpeak?.reels?.videoSizeError ||
            "Video file size exceeds 100MB limit.",
        }));
        return;
      }

      // Increment session token & abort any previous video's cover/filmstrip/trim jobs
      const nextSessionId = ++videoSessionRef.current;
      abortAllMediaOperations();

      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.video;
        delete next.cover;
        return next;
      });
      setGeneralError("");

      const nextVideoUrl = URL.createObjectURL(file);
      replaceVideoPreviewUrl(nextVideoUrl);
      replaceFrameCoverPreviewUrl("");
      replaceCustomCoverPreviewUrl("");

      requestedFrameTimeRef.current = 0.1;
      lastSliderSeekAtRef.current = 0;
      filmstripRequestRef.current += 1;
      filmstripSourceRef.current = "";
      metadataSourceRef.current = "";
      trimmedVideoCacheRef.current = null;
      trimStateRef.current = { start: 0, end: 0, duration: 0 };
      frameCoverStateRef.current = {
        sessionId: nextSessionId,
        file: null,
        capturedTime: null,
        dirty: true,
      };
      customCoverStateRef.current = {
        sessionId: nextSessionId,
        file: null,
      };
      if (coverInputRef.current) {
        coverInputRef.current.value = "";
      }

      setVideoFile(file);
      setVideoDimensions({ width: 0, height: 0 });
      setVideoDuration(0);
      setTrimStart(0);
      setTrimEnd(0);
      setIsTrimming(false);
      setTrimProgress(0);
      setSubmitStage("");
      setCurrentTime(0);
      setFilmstripFrames([]);
      setFrameCoverFile(null);
      setCustomCoverFile(null);
      setCoverType("frame");

      // Immediately start race-safe metadata + multi-timestamp non-black cover extraction
      requestFrameCoverCapture({
        targetTime: 0.1,
        allowFallbackTimestamps: true,
        sessionId: nextSessionId,
        videoUrlOverride: nextVideoUrl,
      });
    },
    [
      abortAllMediaOperations,
      replaceCustomCoverPreviewUrl,
      replaceFrameCoverPreviewUrl,
      replaceVideoPreviewUrl,
      requestFrameCoverCapture,
      setCoverType,
      t,
    ],
  );

  // Handle Custom Cover select (stored in its own slot so tab switching never loses it)
  const handleCoverSelect = useCallback(
    (file) => {
      if (!file) return;

      const maxSize = 5 * 1024 * 1024;
      const coverCheck = validateUploadFile(file, {
        allowedExtensions: SAFE_RASTER_IMAGE_EXTENSIONS,
        allowedMimeTypes: SAFE_RASTER_IMAGE_MIME_TYPES,
        maxBytes: maxSize,
      });
      if (!coverCheck.valid) {
        setValidationErrors((prev) => ({
          ...prev,
          cover:
            coverCheck.reason === "size"
              ? t.catSpeak?.reels?.coverSizeError ||
                "Image file size exceeds 5MB limit."
              : t.catSpeak?.reels?.coverFormatError ||
                "Please upload a valid image file.",
        }));
        return;
      }

      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.cover;
        return next;
      });
      setGeneralError("");

      const nextCoverUrl = URL.createObjectURL(file);
      replaceCustomCoverPreviewUrl(nextCoverUrl);
      setCustomCoverFile(file);
      setCoverType("custom");

      customCoverStateRef.current = {
        sessionId: videoSessionRef.current,
        file,
      };
    },
    [replaceCustomCoverPreviewUrl, setCoverType, t],
  );

  // Cleanly toggle between "frame" and "custom" cover modes while preserving both covers in their own slots
  const handleCoverTypeChange = useCallback(
    (nextType) => {
      if (nextType === coverTypeRef.current) return;

      flushScheduledSliderSeek();
      setGeneralError("");
      setValidationErrors((prev) => {
        if (!prev.cover) return prev;
        const next = { ...prev };
        delete next.cover;
        return next;
      });

      if (nextType === "custom") {
        setCoverType("custom");
        return;
      }

      // Switching to "frame" -> keep any uploaded custom cover intact in customCoverStateRef,
      // and reuse existing extracted frame cover if still valid for [trimStart, trimEnd]
      setCoverType("frame");

      const currentSessionId = videoSessionRef.current;
      const { start, end, duration } = trimStateRef.current;
      const upper = end > start ? end : duration || 100;
      const currentFrameState = frameCoverStateRef.current;
      const hasInFlightCapture =
        activeCoverPromiseRef.current?.sessionId === currentSessionId;
      const outOfBounds =
        end > start &&
        (currentFrameState.capturedTime === null ||
          currentFrameState.capturedTime < start - 0.02 ||
          currentFrameState.capturedTime > end + 0.02);

      if (
        currentFrameState.sessionId === currentSessionId &&
        currentFrameState.file &&
        !currentFrameState.dirty &&
        !outOfBounds
      ) {
        return;
      }

      if (hasInFlightCapture && !currentFrameState.dirty && !outOfBounds) {
        return;
      }

      const target = Math.max(
        start,
        Math.min(
          requestedFrameTimeRef.current || start + 0.1,
          Math.max(start, upper - 0.04),
        ),
      );
      requestedFrameTimeRef.current = target;
      setCurrentTime(target);
      frameCoverStateRef.current = {
        sessionId: currentSessionId,
        file: null,
        capturedTime: null,
        dirty: true,
      };

      requestFrameCoverCapture({
        targetTime: target,
        allowFallbackTimestamps: true,
      });
    },
    [flushScheduledSliderSeek, requestFrameCoverCapture, setCoverType],
  );

  const handleRemoveCustomCover = useCallback(() => {
    replaceCustomCoverPreviewUrl("");
    setCustomCoverFile(null);
    customCoverStateRef.current = {
      sessionId: videoSessionRef.current,
      file: null,
    };
    if (coverInputRef.current) {
      coverInputRef.current.value = "";
    }
    setValidationErrors((prev) => {
      if (!prev.cover) return prev;
      const next = { ...prev };
      delete next.cover;
      return next;
    });
    setGeneralError("");
  }, [replaceCustomCoverPreviewUrl]);

  // Handle video metadata loading from the in-DOM <video ref={videoRef}>
  const handleVideoLoadedMetadata = useCallback(
    (e) => {
      const el = e.currentTarget;
      const duration = el.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;

      const sessionId = videoSessionRef.current;
      const sourceUrl = videoPreviewUrlRef.current;
      if (!sourceUrl) return;

      applyDiscoveredMetadata(
        sessionId,
        duration,
        el.videoWidth || 0,
        el.videoHeight || 0,
      );

      const sourceKey = `${sessionId}:${sourceUrl}:${Math.round(duration * 1000)}`;
      if (metadataSourceRef.current === sourceKey) return;
      metadataSourceRef.current = sourceKey;

      generateFilmstrip(sourceUrl, duration, {
        segmentStart: trimStateRef.current.start,
        segmentEnd: trimStateRef.current.end || duration,
        sessionId,
      });
    },
    [applyDiscoveredMetadata, generateFilmstrip],
  );

  const handleVideoSeeked = useCallback(() => {
    // Seek synchronization is handled deterministically by seekVideoToTime / requestFrameCoverCapture
  }, []);

  // ── Video Trimming Handlers ────────────────────────────────────────────────
  const handleTrimStartChange = useCallback(
    (rawStart) => {
      const duration = trimStateRef.current.duration || videoDuration;
      if (!Number.isFinite(duration) || duration <= 0) return;

      const minSpan = Math.min(MIN_TRIM_DURATION_SECONDS, duration);
      const currentEnd = trimStateRef.current.end || duration;
      const nextStart = Math.max(
        0,
        Math.min(Number(rawStart) || 0, Math.max(0, currentEnd - minSpan)),
      );
      const roundedStart = Math.round(nextStart * 100) / 100;

      trimStateRef.current = {
        start: roundedStart,
        end: currentEnd,
        duration,
      };
      trimmedVideoCacheRef.current = null;
      setTrimStart(roundedStart);

      // Preview trim start position in the video element
      seekPreviewVideoThrottled(roundedStart);

      // Keep cover timestamp inside [trimStart, trimEnd]
      if (requestedFrameTimeRef.current < roundedStart) {
        requestedFrameTimeRef.current = roundedStart;
        setCurrentTime(roundedStart);
        frameCoverStateRef.current.dirty = true;
      }
    },
    [seekPreviewVideoThrottled, videoDuration],
  );

  const handleTrimEndChange = useCallback(
    (rawEnd) => {
      const duration = trimStateRef.current.duration || videoDuration;
      if (!Number.isFinite(duration) || duration <= 0) return;

      const minSpan = Math.min(MIN_TRIM_DURATION_SECONDS, duration);
      const currentStart = trimStateRef.current.start || 0;
      const nextEnd = Math.min(
        duration,
        Math.max(Number(rawEnd) || duration, Math.min(duration, currentStart + minSpan)),
      );
      const roundedEnd = Math.round(nextEnd * 100) / 100;

      trimStateRef.current = {
        start: currentStart,
        end: roundedEnd,
        duration,
      };
      trimmedVideoCacheRef.current = null;
      setTrimEnd(roundedEnd);

      // Preview trim end position in the video element
      seekPreviewVideoThrottled(Math.max(currentStart, roundedEnd - 0.04));

      // Keep cover timestamp inside [trimStart, trimEnd]
      const maxCoverTime = Math.max(currentStart, roundedEnd - 0.04);
      if (requestedFrameTimeRef.current > maxCoverTime) {
        requestedFrameTimeRef.current = maxCoverTime;
        setCurrentTime(maxCoverTime);
        frameCoverStateRef.current.dirty = true;
      }
    },
    [seekPreviewVideoThrottled, videoDuration],
  );

  const handleTrimCommit = useCallback(() => {
    const { start, end, duration } = trimStateRef.current;
    const sourceUrl = videoPreviewUrlRef.current;
    if (!sourceUrl || duration <= 0) return;

    generateFilmstrip(sourceUrl, duration, {
      segmentStart: start,
      segmentEnd: end || duration,
      sessionId: videoSessionRef.current,
    });

    if (coverTypeRef.current === "frame") {
      const captured = frameCoverStateRef.current.capturedTime;
      const outOfBounds =
        captured === null || captured < start - 0.02 || captured > end + 0.02;
      if (
        frameCoverStateRef.current.dirty ||
        !frameCoverStateRef.current.file ||
        outOfBounds
      ) {
        const clampedCoverTime = Math.max(
          start,
          Math.min(requestedFrameTimeRef.current, Math.max(start, end - 0.04)),
        );
        requestedFrameTimeRef.current = clampedCoverTime;
        setCurrentTime(clampedCoverTime);
        requestFrameCoverCapture({
          targetTime: clampedCoverTime,
          allowFallbackTimestamps: true,
        });
      } else {
        // Restore frame preview to selected cover timestamp
        seekPreviewVideoThrottled(captured);
      }
    }
  }, [
    generateFilmstrip,
    requestFrameCoverCapture,
    seekPreviewVideoThrottled,
  ]);

  const handleTrimReset = useCallback(() => {
    const duration = trimStateRef.current.duration || videoDuration;
    if (!Number.isFinite(duration) || duration <= 0) return;

    trimStateRef.current = { start: 0, end: duration, duration };
    trimmedVideoCacheRef.current = null;
    setTrimStart(0);
    setTrimEnd(duration);

    const sourceUrl = videoPreviewUrlRef.current;
    if (sourceUrl) {
      generateFilmstrip(sourceUrl, duration, {
        segmentStart: 0,
        segmentEnd: duration,
        sessionId: videoSessionRef.current,
      });
    }

    if (
      coverTypeRef.current === "frame" &&
      (!frameCoverStateRef.current.file || frameCoverStateRef.current.dirty)
    ) {
      requestFrameCoverCapture({
        targetTime: requestedFrameTimeRef.current || 0.1,
        allowFallbackTimestamps: true,
      });
    }
  }, [generateFilmstrip, requestFrameCoverCapture, videoDuration]);

  // Drag & drop handlers for Video
  const handleVideoDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsVideoDragging(true);
    } else if (e.type === "dragleave") {
      setIsVideoDragging(false);
    }
  };

  const handleVideoDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsVideoDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleVideoSelect(e.dataTransfer.files[0]);
    }
  };

  // Drag & drop handlers for Cover
  const handleCoverDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsCoverDragging(true);
    } else if (e.type === "dragleave") {
      setIsCoverDragging(false);
    }
  };

  const handleCoverDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsCoverDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleCoverSelect(e.dataTransfer.files[0]);
    }
  };

  // Interactive Cover Frame Slider and Keyframe Actions (clamped to active [trimStart, trimEnd])
  const handleSliderChange = (e) => {
    const rawTime = parseFloat(e.target.value);
    const { start, end, duration } = trimStateRef.current;
    const upperBound = end > start ? end : duration || 100;
    const clampedTime = Math.max(
      start,
      Math.min(rawTime, Math.max(start, upperBound - 0.04)),
    );

    requestedFrameTimeRef.current = clampedTime;
    cancelCoverCapture();
    frameCoverStateRef.current.dirty = true;
    setCurrentTime(clampedTime);
    seekPreviewVideoThrottled(clampedTime);
  };

  const handleSliderRelease = () => {
    flushScheduledSliderSeek();
    requestFrameCoverCapture({
      targetTime: requestedFrameTimeRef.current,
      allowFallbackTimestamps: false,
    });
  };

  const handleKeyframeSelect = (time) => {
    const { start, end, duration } = trimStateRef.current;
    const upperBound = end > start ? end : duration || time;
    const clampedTime = Math.max(
      start,
      Math.min(time, Math.max(start, upperBound - 0.04)),
    );

    requestedFrameTimeRef.current = clampedTime;
    frameCoverStateRef.current.dirty = true;
    setCurrentTime(clampedTime);
    clearScheduledSliderSeek();

    requestFrameCoverCapture({
      targetTime: clampedTime,
      allowFallbackTimestamps: false,
    });
  };

  const updateDescriptionTrigger = useCallback((value, caretPosition) => {
    setActiveDescriptionTrigger(detectDescriptionTrigger(value, caretPosition));
  }, []);

  const handleDescriptionChange = useCallback(
    (e) => {
      const rawDescription = e.target.value;
      const nextDescription = buildChallengeDescription(
        lockedChallengeHashtag,
        rawDescription,
      );
      const rawCaretPosition = e.target.selectionStart ?? rawDescription.length;

      setDescription(nextDescription);
      updateDescriptionTrigger(nextDescription, rawCaretPosition);

      if (nextDescription !== rawDescription) {
        const nextCaretPosition = Math.min(
          rawCaretPosition,
          nextDescription.length,
        );
        window.requestAnimationFrame(() => {
          if (!descriptionInputRef.current) return;
          descriptionInputRef.current.setSelectionRange(
            nextCaretPosition,
            nextCaretPosition,
          );
        });
      }
    },
    [lockedChallengeHashtag, updateDescriptionTrigger],
  );

  const handleDescriptionCursorUpdate = useCallback(
    (e) => {
      const input = e.currentTarget;
      if (lockedChallengeHashtag) {
        const val = input.value;
        const startIndex = val.indexOf(lockedChallengeHashtag);
        if (startIndex !== -1) {
          const endIndex = startIndex + lockedChallengeHashtag.length;
          const selStart = input.selectionStart ?? val.length;
          const selEnd = input.selectionEnd ?? selStart;

          if (selStart === selEnd) {
            if (selStart > startIndex && selStart < endIndex) {
              const midPoint =
                startIndex + Math.floor(lockedChallengeHashtag.length / 2);
              const snapPos = selStart < midPoint ? startIndex : endIndex;
              input.setSelectionRange(snapPos, snapPos);
              updateDescriptionTrigger(val, snapPos);
              return;
            }
          }
        }
      }
      const caretPosition = input.selectionStart ?? input.value.length;
      updateDescriptionTrigger(input.value, caretPosition);
    },
    [lockedChallengeHashtag, updateDescriptionTrigger],
  );

  const handleDescriptionScroll = useCallback((e) => {
    if (!descriptionHighlightRef.current) return;
    descriptionHighlightRef.current.scrollTop = e.currentTarget.scrollTop;
    descriptionHighlightRef.current.scrollLeft = e.currentTarget.scrollLeft;
  }, []);

  const applyDescriptionSuggestion = useCallback(
    (item) => {
      if (!activeDescriptionTrigger) return;

      const completionValue =
        activeDescriptionTrigger.type === "mention"
          ? getMentionUsername(item)
          : getHashtagName(item);

      if (!completionValue) return;

      const completion = `${activeDescriptionTrigger.marker}${completionValue}`;
      const suffix = description.slice(activeDescriptionTrigger.end);
      const separator = suffix && /^\s/.test(suffix) ? "" : " ";
      const nextDescription =
        `${description.slice(0, activeDescriptionTrigger.start)}${completion}${separator}${suffix}`.slice(
          0,
          DESCRIPTION_MAX_LENGTH,
        );
      const nextCaretPosition = Math.min(
        activeDescriptionTrigger.start + completion.length + separator.length,
        nextDescription.length,
      );

      setDescription(nextDescription);
      setActiveDescriptionTrigger(null);
      setDebouncedDescriptionTrigger(null);
      setActiveSuggestionIndex(0);

      window.requestAnimationFrame(() => {
        if (!descriptionInputRef.current) return;
        descriptionInputRef.current.focus();
        descriptionInputRef.current.setSelectionRange(
          nextCaretPosition,
          nextCaretPosition,
        );
      });
    },
    [activeDescriptionTrigger, description],
  );

  const handleDescriptionKeyDown = useCallback(
    (e) => {
      if (lockedChallengeHashtag) {
        const val = e.currentTarget.value;
        const startIndex = val.indexOf(lockedChallengeHashtag);
        if (startIndex !== -1) {
          const endIndex = startIndex + lockedChallengeHashtag.length;
          const selectionStart = e.currentTarget.selectionStart ?? 0;
          const selectionEnd = e.currentTarget.selectionEnd ?? selectionStart;
          const key = e.key;
          const isPrintableInput =
            key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey;

          const selectionOverlaps =
            selectionStart < endIndex && selectionEnd > startIndex;
          const isProtectedBackspace =
            key === "Backspace" &&
            selectionStart === selectionEnd &&
            selectionStart === endIndex;
          const isProtectedDelete =
            key === "Delete" &&
            selectionStart === selectionEnd &&
            selectionStart === startIndex;

          if (selectionOverlaps) {
            const isModifyingKey =
              isPrintableInput ||
              key === "Backspace" ||
              key === "Delete" ||
              key === "Enter";
            const isClipboardEdit =
              (e.metaKey || e.ctrlKey) &&
              (key.toLowerCase() === "x" || key.toLowerCase() === "v");

            if (isModifyingKey || isClipboardEdit) {
              e.preventDefault();
              return;
            }
          }

          if (isProtectedBackspace || isProtectedDelete) {
            e.preventDefault();
            return;
          }
        }
      }

      if (!showDescriptionSuggestions) return;

      if (e.key === "Escape") {
        setActiveDescriptionTrigger(null);
        setDebouncedDescriptionTrigger(null);
        return;
      }

      if (!activeSuggestions.length) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveSuggestionIndex(
          (index) => (index + 1) % activeSuggestions.length,
        );
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveSuggestionIndex((index) =>
          index === 0 ? activeSuggestions.length - 1 : index - 1,
        );
        return;
      }

      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applyDescriptionSuggestion(activeSuggestions[activeSuggestionIndex]);
      }
    },
    [
      activeSuggestionIndex,
      activeSuggestions,
      applyDescriptionSuggestion,
      lockedChallengeHashtag,
      showDescriptionSuggestions,
    ],
  );

  const handleDescriptionProtectedClipboard = useCallback(
    (e) => {
      if (!lockedChallengeHashtag) return;

      const val = e.currentTarget.value;
      const startIndex = val.indexOf(lockedChallengeHashtag);
      if (startIndex === -1) return;
      const endIndex = startIndex + lockedChallengeHashtag.length;

      const selectionStart = e.currentTarget.selectionStart ?? 0;
      const selectionEnd = e.currentTarget.selectionEnd ?? selectionStart;

      const selectionOverlaps =
        selectionStart < endIndex && selectionEnd > startIndex;
      if (selectionOverlaps) {
        e.preventDefault();
      }
    },
    [lockedChallengeHashtag],
  );

  // Synchronized Form Submit Handler (Race-condition free: Cover -> Quota -> Trim -> Upload)
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();

    await runSubmitLocked(async () => {
      setValidationErrors({});
      setGeneralError("");

      const sessionId = videoSessionRef.current;
      const sourceVideoFile = videoFile;
      const sourceVideoUrl = videoPreviewUrlRef.current;
      const cleanTitle = title.trim();
      const cleanDescription = description.trim();
      const selectedPrivacy = privacy;
      const selectedCoverType = coverTypeRef.current;

      // 1. Synchronous Form Validation
      const errors = {};
      if (!sourceVideoFile || !sourceVideoUrl) {
        errors.video =
          t?.catSpeak?.reels?.videoRequiredError || "A video file is required.";
      }
      if (!cleanTitle) {
        errors.title =
          t?.catSpeak?.reels?.titleRequiredError || "A title is required.";
      }
      if (
        selectedCoverType === "custom" &&
        (customCoverStateRef.current.sessionId !== sessionId ||
          !customCoverStateRef.current.file)
      ) {
        errors.cover =
          t?.catSpeak?.reels?.createModal?.coverRequiredError ||
          "Please provide a valid cover image before posting.";
      }

      if (Object.keys(errors).length > 0) {
        setValidationErrors(errors);
        const firstErrorMsg = errors.video || errors.title || errors.cover;
        if (firstErrorMsg) {
          toast.error(firstErrorMsg);
        }
        if (errors.title || errors.cover) {
          setMobileTab("details");
          window.requestAnimationFrame(() => {
            const titleEl = document.getElementById("title");
            if (errors.title && titleEl) {
              titleEl.scrollIntoView({ behavior: "smooth", block: "center" });
              titleEl.focus();
            }
          });
        }
        return;
      }

      if (submitAbortRef.current) {
        submitAbortRef.current.abort();
      }
      const submitAbort = new AbortController();
      submitAbortRef.current = submitAbort;

      try {
        setIsUploading(true);

        // 2. Guarantee Cover is completely generated, non-black, and belongs to the CURRENT video session
        let finalCoverFile = null;
        if (selectedCoverType === "custom") {
          finalCoverFile = customCoverStateRef.current.file;
        } else {
          setSubmitStage("preparing-cover");

          // Wait for any in-flight automatic cover capture for this exact video session
          if (
            activeCoverPromiseRef.current &&
            activeCoverPromiseRef.current.sessionId === sessionId &&
            !frameCoverStateRef.current.dirty
          ) {
            await activeCoverPromiseRef.current.promise;
          }

          if (
            submitAbort.signal.aborted ||
            sessionId !== videoSessionRef.current
          ) {
            return;
          }

          const { start: checkStart, end: checkEnd } = trimStateRef.current;
          const currentCoverState = frameCoverStateRef.current;
          const coverOutOfTrimRange =
            checkEnd > checkStart &&
            (currentCoverState.capturedTime === null ||
              currentCoverState.capturedTime < checkStart - 0.02 ||
              currentCoverState.capturedTime > checkEnd + 0.02);

          if (
            currentCoverState.sessionId === sessionId &&
            currentCoverState.file &&
            currentCoverState.file.size > 0 &&
            !currentCoverState.dirty &&
            !coverOutOfTrimRange
          ) {
            finalCoverFile = currentCoverState.file;
          } else {
            const targetCoverTime =
              checkEnd > checkStart
                ? Math.max(
                    checkStart,
                    Math.min(
                      requestedFrameTimeRef.current || checkStart + 0.1,
                      Math.max(checkStart, checkEnd - 0.04),
                    ),
                  )
                : requestedFrameTimeRef.current || 0.1;

            finalCoverFile = await requestFrameCoverCapture({
              targetTime: targetCoverTime,
              allowFallbackTimestamps: true,
              sessionId,
              videoUrlOverride: sourceVideoUrl,
              throwOnError: true,
            });
          }
        }

        if (
          submitAbort.signal.aborted ||
          sessionId !== videoSessionRef.current
        ) {
          return;
        }

        if (!finalCoverFile || finalCoverFile.size <= 0) {
          setGeneralError(
            t?.catSpeak?.reels?.createModal?.coverRequiredError ||
              "Please provide a valid cover image before posting.",
          );
          return;
        }

        // 3. Check upload eligibility with BE before running potentially longer trim or upload
        setSubmitStage("checking-eligibility");
        try {
          await checkUploadEligibility().unwrap();
        } catch (checkErr) {
          const fallbackMsg =
            t?.catSpeak?.reels?.monthlyQuotaExceeded ||
            "Bạn đã đạt giới hạn tải lên tối đa 5 Reels trong tháng này. Vui lòng nâng cấp lên gói Pro để đăng thêm Reels!";
          const errMsg =
            checkErr?.data?.message || checkErr?.message || fallbackMsg;
          setGeneralError(errMsg);
          return;
        }

        if (
          submitAbort.signal.aborted ||
          sessionId !== videoSessionRef.current
        ) {
          return;
        }

        // 4. Trim video file if user adjusted [trimStart, trimEnd]
        let finalVideoFile = sourceVideoFile;
        const {
          start: activeTrimStart,
          end: activeTrimEnd,
          duration: activeDuration,
        } = trimStateRef.current;

        if (
          isTrimRangeModified(activeTrimStart, activeTrimEnd, activeDuration)
        ) {
          const cached = trimmedVideoCacheRef.current;
          if (
            cached &&
            cached.sessionId === sessionId &&
            Math.abs(cached.start - activeTrimStart) < 0.01 &&
            Math.abs(cached.end - activeTrimEnd) < 0.01 &&
            cached.file?.size > 0
          ) {
            finalVideoFile = cached.file;
          } else {
            setSubmitStage("trimming");
            setIsTrimming(true);
            setTrimProgress(0);

            finalVideoFile = await trimVideoFile(sourceVideoFile, {
              startTime: activeTrimStart,
              endTime: activeTrimEnd,
              totalDuration: activeDuration,
              onProgress: (pct) => {
                if (sessionId === videoSessionRef.current) {
                  setTrimProgress(pct);
                }
              },
              signal: submitAbort.signal,
            });

            if (
              submitAbort.signal.aborted ||
              sessionId !== videoSessionRef.current
            ) {
              return;
            }

            trimmedVideoCacheRef.current = {
              sessionId,
              start: activeTrimStart,
              end: activeTrimEnd,
              file: finalVideoFile,
            };
          }
        }

        if (
          submitAbort.signal.aborted ||
          sessionId !== videoSessionRef.current
        ) {
          return;
        }

        // 5. Build FormData & Dispatch Background Upload
        setSubmitStage("uploading");
        const formData = new FormData();
        formData.append("Title", cleanTitle);
        formData.append("Description", cleanDescription);
        formData.append("Privacy", selectedPrivacy);
        formData.append("VideoFile", finalVideoFile);
        formData.append("CoverFile", finalCoverFile);

        if (challenge?.challengeId) {
          formData.append("ChallengeId", String(challenge.challengeId));
        }

        const taskTitle =
          t?.catSpeak?.reels?.createReelTitle || "Đăng Reel mới";
        formData.append("TaskTitle", taskTitle);

        const createdTaskId = startTask({
          title: taskTitle,
          taskType: "ReelUpload",
          isUploadTask: true,
          url: "/Reels",
          method: "POST",
          data: formData,
          isHidden: false,
          onSuccess: () => {
            toast.success(
              t?.catSpeak?.reels?.uploadSuccess ||
                "Reel uploaded successfully!",
            );
            const tags = [
              { type: "Reels", id: "FEED" },
              { type: "Reels", id: "USER_REELS" },
            ];
            if (challenge?.challengeId) {
              tags.push({
                type: "Reels",
                id: `CHALLENGE_${challenge.challengeId}`,
              });
            }
            store.dispatch(reelsApi.util.invalidateTags(tags));
          },
          onError: (err) => {
            const errMsg =
              err?.message ||
              t?.catSpeak?.reels?.uploadFailed ||
              "Failed to upload Reel. Please try again.";
            toast.error(errMsg);
          },
        });
        setCurrentUploadId(createdTaskId);

        if (onClose) onClose();
      } catch (err) {
        if (isAbortError(err)) return;
        const errMsg =
          err?.data?.message ||
          err?.message ||
          t?.catSpeak?.reels?.createModal?.trimError ||
          t?.catSpeak?.reels?.uploadFailed ||
          "Failed to upload Reel. Please try again.";
        setGeneralError(errMsg);
      } finally {
        setIsTrimming(false);
        setSubmitStage("");
        setIsUploading(false);
      }
    });
  };

  const value = {
    title,
    setTitle,
    description,
    setDescription,
    activeDescriptionTrigger,
    setActiveDescriptionTrigger,
    debouncedDescriptionTrigger,
    setDebouncedDescriptionTrigger,
    activeSuggestionIndex,
    setActiveSuggestionIndex,
    privacy,
    setPrivacy,
    videoFile,
    setVideoFile,
    videoPreviewUrl,
    setVideoPreviewUrl,
    coverFile,
    setCoverFile,
    coverPreviewUrl,
    setCoverPreviewUrl,
    coverType,
    setCoverType,
    handleCoverTypeChange,
    handleRemoveCustomCover,
    videoDimensions,
    isVideoDragging,
    setIsVideoDragging,
    isCoverDragging,
    setIsCoverDragging,
    validationErrors,
    setValidationErrors,
    generalError,
    setGeneralError,
    videoDuration,
    setVideoDuration,
    trimStart,
    trimEnd,
    isTrimmed,
    selectedTrimDuration,
    isTrimming,
    trimProgress,
    submitStage,
    handleTrimStartChange,
    handleTrimEndChange,
    handleTrimCommit,
    handleTrimReset,
    currentTime,
    setCurrentTime,
    isCapturing,
    setIsCapturing,
    previewMode,
    setPreviewMode,
    filmstripFrames,
    setFilmstripFrames,
    isExtractingFilmstrip,
    setIsExtractingFilmstrip,
    mobileTab,
    setMobileTab,
    videoInputRef,
    coverInputRef,
    videoRef,
    descriptionInputRef,
    descriptionHighlightRef,
    filmstripRequestRef,
    filmstripSourceRef,
    metadataSourceRef,
    hashtagSearchArgs,
    mentionSearchArgs,
    hashtagResults,
    isFetchingHashtags,
    mentionResults,
    isFetchingMentions,
    hashtagSuggestions,
    mentionSuggestions,
    activeSuggestions,
    isFetchingDescriptionSuggestions,
    hasSettledDescriptionTrigger,
    showDescriptionSuggestions,
    handleClose,
    handleDiscardVideo,
    handleVideoSelect,
    handleCoverSelect,
    formatTime,
    generateFilmstrip,
    handleVideoLoadedMetadata,
    handleVideoSeeked,
    cancelCoverCapture,
    flushScheduledSliderSeek,
    captureFrame,
    requestFrameCoverCapture,
    handleVideoDrag,
    handleVideoDrop,
    handleCoverDrag,
    handleCoverDrop,
    handleSliderChange,
    handleSliderRelease,
    handleKeyframeSelect,
    updateDescriptionTrigger,
    handleDescriptionChange,
    handleDescriptionCursorUpdate,
    handleDescriptionScroll,
    applyDescriptionSuggestion,
    handleDescriptionKeyDown,
    handleDescriptionProtectedClipboard,
    handleSubmit,
    isLoading: isUploading,
    isSuccess,
    apiError,
    t,
    lockedChallengeHashtag,
    createReel,
    uploadProgress,
    handleMinimize,
    handleCancelUpload,
  };

  return (
    <CreateReelContext.Provider value={value}>
      {children}
    </CreateReelContext.Provider>
  );
};

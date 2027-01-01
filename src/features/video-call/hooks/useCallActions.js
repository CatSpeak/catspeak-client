import { createElement, useCallback, useEffect, useMemo, useRef } from "react";
import { useDispatch } from "react-redux";
import { toast } from "react-hot-toast";

import { handleMediaError } from "@/shared/utils/mediaErrorUtils";
import { useMaskTextMutation } from "@/store/api/moderationApi";
import { useCreateRoomInviteLinkMutation } from "@/store/api/roomsApi";
import { getCommunityPath } from "@/shared/utils/navigation";
import { isCatspeakDesktop } from "@/features/video-call/utils/desktopBridge";
import { prepareDocumentPipWindow } from "@/features/video-call/utils/documentPipStyles";
import { copyRoomLink } from "@/shared/utils/shareUtils";
import {
  setPiP as setPiPAction,
  setPipFallbackMode,
  setPipTrigger,
  leaveCall as leaveCallAction,
} from "@/store/slices/videoCallSlice";
import { getNavigate } from "./useNavigateRef";

const DESKTOP_PIP_FRAME_NAME = "catspeak-pip";

/**
 * All user-facing action handlers for a video call.
 *
 * Groups: media toggles, chat, session leave, link copy, PiP transitions.
 * Each handler wraps the raw LiveKit action with error handling / toasts.
 *
 * @param {object} params
 * @param {object} params.t               - Translation object
 * @param {string} params.language        - Current language code
 * @param {boolean} params.isPiP          - Whether currently in PiP mode
 * @param {object} params.callInfo        - Call info from Redux (callPath etc.)
 * @param {Function} params.toggleAudioFn - LiveKit mic toggle
 * @param {Function} params.toggleVideoFn - LiveKit camera toggle
 * @param {Function} params.leaveMeetingFn - LiveKit room.disconnect()
 * @param {object} params.screenShareState - Screen share state from useScreenShare()
 * @param {Function} params.chatSend      - LiveKit chat send function
 * @param {Function} params.chatSend      - LiveKit chat send function
 * @param {Function} params.setActiveSidePanel - UI state setter
 */
export const useCallActions = ({
  t,
  language,
  isPiP,
  callInfo,
  toggleAudioFn,
  toggleVideoFn,
  leaveMeetingFn,
  screenShareState,
  chatSend,
  setActiveSidePanel,
  autoPiP = true,
  pipTrigger = null,
  onDismissShareAutoPiP,
  onClearShareAutoPiP,
}) => {
  const dispatch = useDispatch();

  // [Moderation] Chat phòng meet đi thẳng client → LiveKit → client, không qua
  // backend .NET, nên đây là chỗ DUY NHẤT chặn được từ vi phạm trong phòng.
  const [maskText] = useMaskTextMutation();
  const [createInviteLink] = useCreateRoomInviteLinkMutation();

  // ── Media toggles ──

  const handleToggleMic = useCallback(async () => {
    try {
      await toggleAudioFn();
    } catch (err) {
      console.error("[useCallActions] Mic toggle failed with error:", {
        name: err?.name,
        message: err?.message,
        stack: err?.stack,
        raw: err,
      });
      handleMediaError(err, "mic", t, { isToggle: true });
    }
  }, [toggleAudioFn, t]);

  const handleToggleCam = useCallback(async () => {
    try {
      await toggleVideoFn();
    } catch (err) {
      console.error("[useCallActions] Camera toggle failed with error:", {
        name: err?.name,
        message: err?.message,
        stack: err?.stack,
        raw: err,
      });
      handleMediaError(err, "camera", t, { isToggle: true });
    }
  }, [toggleVideoFn, t]);

  // ── Chat ──

  const handleSendMessage = useCallback(
    async (text, replyTarget) => {
      try {
        // [Moderation] Che ★ từ vi phạm TRƯỚC khi đẩy vào LiveKit, để mọi người
        // trong phòng đều nhận bản sạch. Áp dụng cho cả tin thường lẫn tin trả lời.
        //
        // Fail-open có chủ ý: API kiểm duyệt lỗi, chậm, hay người dùng chưa đăng
        // nhập thì gửi nguyên văn. Một cuộc gọi đang diễn ra không được phép đứng
        // im chỉ vì dịch vụ phụ trợ hỏng.
        let safeText = text;
        try {
          const res = await maskText({ text }).unwrap();
          // Backend bọc phản hồi trong ApiResponse ({ data: {...} }); đọc cả hai
          // dạng để không phụ thuộc vào lớp bọc đó.
          safeText = res?.data?.masked ?? res?.masked ?? text;
        } catch {
          // Đã fail-open — không toast, không log ồn: người dùng không làm gì sai.
        }

        if (replyTarget) {
          await chatSend(
            JSON.stringify({
              isReply: true,
              text: safeText,
              replyTo: {
                message: replyTarget.message,
                name: replyTarget.from?.name || "User",
              },
            }),
          );
        } else {
          await chatSend(safeText);
        }
      } catch (err) {
        console.error("[useCallActions] Failed to send chat message:", err);
      }
    },
    [chatSend, maskText],
  );

  // ── Leave session ──

  const handleLeaveSession = useCallback(async () => {
    // Thông báo cho game (nếu đang chơi) để gọi exitGame → gửi PlayerLeaveGame lên BE.
    // GameProvider sẽ lắng nghe event này và tự xử lý (player thì gọi BE, spectator thì chỉ reset FE).
    // Dùng CustomEvent trên window để tránh phải truyền signalR connection xuống đây.
    try {
      window.dispatchEvent(new CustomEvent("hostLeaveGame"))
    } catch {
      // ignore
    }

    await leaveMeetingFn()
    dispatch(leaveCallAction())

    // If leaving while in PiP mode (not on the call page), navigate away
    const navigate = getNavigate();
    if (isPiP && navigate) {
      if (callInfo?.isLearningPath) {
        navigate(`/${language || "vi"}/learning-path`, { replace: true });
      } else {
        navigate(getCommunityPath(language), { replace: true });
      }
    }
    // On call page, stay on URL so VideoCallProvider re-opens RoomLobbyScreen (allows rejoin or exit)
  }, [isPiP, language, leaveMeetingFn, dispatch, callInfo?.isLearningPath]);

  // ── Copy link ──

  const handleCopyLink = useCallback(() => {
    const url = callInfo?.callPath
      ? `${window.location.origin}${callInfo.callPath}`
      : window.location.href;
    const room = callInfo?.roomData;
    const isHost =
      room?.creatorId != null &&
      String(room.creatorId) === String(callInfo?.user?.accountId ?? "");
    copyRoomLink({
      baseUrl: url,
      room,
      isHost,
      requestInviteLink: (id) => createInviteLink(id).unwrap(),
    });
  }, [callInfo, createInviteLink]);

  // ── PiP transitions ──

  // Static browser capability — no DOM query during render. The live <video>
  // lookup stays inside the enterPiP click handler.
  const isPiPSupported = useMemo(() => {
    if (typeof document === "undefined" || typeof window === "undefined") {
      return false
    }
    return Boolean(
      window.catspeakDesktop?.supportsWindowPiP === true ||
        document.pictureInPictureEnabled ||
        "documentPictureInPicture" in window,
    )
  }, [])

  const enterPiPRef = useRef(null);

  const showExpiredSharePipToast = useCallback(() => {
    if (typeof toast.custom !== "function") return;
    const hint =
      t?.rooms?.videoCall?.screenShare?.pipGestureExpiredHint ||
      "Nhấn để mở cửa sổ nổi (PiP)";
    const btnLabel =
      t?.rooms?.videoCall?.screenShare?.openPipButton || "Mở PiP";
    toast.custom(
      (toastObj) =>
        createElement(
          "div",
          {
            className:
              "pointer-events-auto flex items-center gap-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1E1E1E] px-3.5 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 shadow-lg",
          },
          createElement("span", null, hint),
          createElement(
            "button",
            {
              type: "button",
              onClick: () => {
                toast.dismiss?.(toastObj?.id ?? "pip-gesture-expired");
                enterPiPRef.current?.(undefined, {
                  silent: false,
                  trigger: "auto-share",
                });
              },
              className:
                "rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-white hover:opacity-90",
            },
            btnLabel,
          ),
        ),
      { id: "pip-gesture-expired", duration: 8000 },
    );
  }, [t]);

  const enterPiP = useCallback(
    async (navigateTo, { silent = false, trigger = "manual" } = {}) => {
      const navigate = getNavigate();
      const explicitTarget =
        typeof navigateTo === "string" && navigateTo ? navigateTo : null;
      const isAuto = trigger === "auto-share" || trigger === "auto-tab";

      // In-app fallback: never silently no-op, never leave isPiP=true invisible.
      const enterInAppFallback = (reason) => {
        if (silent || isAuto) return;
        console.warn("[PiP] Falling back to in-app floating widget:", reason);
        if (navigate) {
          dispatch(setPipFallbackMode(true));
          dispatch(setPiPAction(true));
          setActiveSidePanel(null);
          navigate(explicitTarget || getCommunityPath(language));
          toast.success(
            t?.rooms?.videoCall?.pipFallback ||
              "Picture-in-Picture is blocked by your browser — showing the in-app mini player instead.",
            { icon: "🪟", duration: 5000 },
          );
          return;
        }
        // No navigation available → do not leave an invisible PiP state behind.
        dispatch(setPipFallbackMode(false));
        dispatch(setPiPAction(false));
        toast.error(
          t?.rooms?.videoCall?.pipNotAvailable ||
            "Picture-in-Picture is not available in this environment.",
        );
      };

      // 0. Catspeak Desktop native OS floating window (survives main window minimize)
      const desktopBridge =
        typeof window !== "undefined" ? window.catspeakDesktop : undefined;
      if (
        isCatspeakDesktop({ bridge: desktopBridge }) &&
        desktopBridge?.supportsWindowPiP === true
      ) {
        try {
          const existingPip =
            window.__activePipWindow && !window.__activePipWindow.closed
              ? window.__activePipWindow
              : null;
          const pipWin =
            existingPip ||
            window.open(
              "about:blank",
              DESKTOP_PIP_FRAME_NAME,
              "width=400,height=300",
            );
          if (!pipWin || pipWin.closed) {
            enterInAppFallback("desktop PiP window was blocked or closed");
            return false;
          }
          prepareDocumentPipWindow(pipWin);
          window.__pipWindow = pipWin;
          window.__activePipWindow = pipWin;
          dispatch(setPipTrigger(trigger));
          dispatch(setPipFallbackMode(false));
          dispatch(setPiPAction(true));
          setActiveSidePanel(null);
          if (!silent) {
            toast.success(
              t?.rooms?.videoCall?.pipActivated ||
                "Picture-in-Picture activated",
              { icon: "🪟", duration: 4000 },
            );
          }
          return true;
        } catch (err) {
          if (trigger === "auto-tab" || silent) {
            return false;
          }
          enterInAppFallback(err);
          return false;
        }
      }

      // 1. Document Picture-in-Picture (Desktop Chrome / Edge / Chrome Android)
      if (typeof window !== "undefined" && "documentPictureInPicture" in window) {
        try {
          // requestWindow() must run inside the click gesture — call it first.
          const pipWin = await window.documentPictureInPicture.requestWindow({
            width: 400,
            height: 300,
          });
          if (!pipWin || pipWin.closed) {
            enterInAppFallback("requestWindow returned no usable window");
            return false;
          }
          prepareDocumentPipWindow(pipWin);
          window.__pipWindow = pipWin;
          window.__activePipWindow = pipWin;
          dispatch(setPipTrigger(trigger));
          dispatch(setPipFallbackMode(false));
          dispatch(setPiPAction(true));
          setActiveSidePanel(null);
          if (explicitTarget && navigate) navigate(explicitTarget);
          if (!silent) {
            toast.success(
              t?.rooms?.videoCall?.pipActivated ||
                "Picture-in-Picture activated",
              { icon: "🪟", duration: 4000 },
            );
          }
          return true;
        } catch (err) {
          if (trigger === "auto-share") {
            const isGestureError =
              err?.name === "NotAllowedError" ||
              /activation|gesture/i.test(err?.message || "");
            if (isGestureError) {
              showExpiredSharePipToast();
            }
            return false;
          }
          if (trigger === "auto-tab" || silent) {
            return false;
          }
          enterInAppFallback(err);
          return false;
        }
      }

      if (silent || isAuto) return false;

      // 2. Native Video Picture-in-Picture Fallback (iOS Safari / Standard Video PiP)
      const videos = Array.from(document.querySelectorAll("video"));
      const targetVideo =
        videos.find((v) => !v.paused && v.readyState >= 2) || videos[0];

      if (targetVideo) {
        // iOS Safari WebKit Presentation Mode
        if (
          targetVideo.webkitSupportsPresentationMode &&
          typeof targetVideo.webkitSetPresentationMode === "function"
        ) {
          try {
            targetVideo.webkitSetPresentationMode("picture-in-picture");
            toast.success(
              t?.rooms?.videoCall?.pipActivated ||
                "Picture-in-Picture activated",
            );
            return true;
          } catch (err) {
            console.error("Failed iOS Safari webkitSetPresentationMode:", err);
          }
        }

        // Standard W3C HTML5 Video requestPictureInPicture
        if (
          document.pictureInPictureEnabled &&
          typeof targetVideo.requestPictureInPicture === "function"
        ) {
          try {
            await targetVideo.requestPictureInPicture();
            toast.success(
              t?.rooms?.videoCall?.pipActivated ||
                "Picture-in-Picture activated",
            );
            return true;
          } catch (err) {
            console.error("Failed requestPictureInPicture:", err);
          }
        }
      }

      // 3. Nothing native worked → in-app floating widget + navigate away
      enterInAppFallback("no native PiP support");
      return false;
    },
    [dispatch, setActiveSidePanel, t, language, showExpiredSharePipToast],
  );

  useEffect(() => {
    enterPiPRef.current = enterPiP;
  }, [enterPiP]);

  const exitPiP = useCallback(() => {
    if (isPiP && pipTrigger === "auto-share") {
      onDismissShareAutoPiP?.();
    }
    dispatch(setPipFallbackMode(false));
    dispatch(setPiPAction(false));
  }, [dispatch, isPiP, pipTrigger, onDismissShareAutoPiP]);

  const returnToCall = useCallback(() => {
    const navigate = getNavigate();
    const desktopBridge =
      typeof window !== "undefined" ? window.catspeakDesktop : undefined;
    if (isCatspeakDesktop({ bridge: desktopBridge })) {
      dispatch(setPipFallbackMode(false));
      dispatch(setPiPAction(false));
      if (typeof desktopBridge?.focusMeeting === "function") {
        Promise.resolve(desktopBridge.focusMeeting()).catch(() => {});
      }
      if (
        callInfo?.callPath &&
        navigate &&
        typeof window !== "undefined" &&
        window.location.pathname !== callInfo.callPath
      ) {
        navigate(callInfo.callPath);
      }
      return;
    }

    if (callInfo?.callPath && navigate) {
      dispatch(setPipFallbackMode(false));
      dispatch(setPiPAction(false));
      navigate(callInfo.callPath);
    }
  }, [dispatch, callInfo]);

  const startShareWithAutoPip = useCallback(
    async (runner) => {
      const wasSharing = Boolean(screenShareState.isLocalScreenShare);
      const shouldAutoPip =
        !wasSharing &&
        !isPiP &&
        Boolean(autoPiP) &&
        typeof window !== "undefined" &&
        "documentPictureInPicture" in window &&
        !isCatspeakDesktop();

      let pipPromise = null;
      let pipOpened = false;

      const closeOrphanPip = () => {
        try {
          const activeWin =
            window.documentPictureInPicture?.window || window.__activePipWindow;
          if (activeWin && !activeWin.closed) {
            activeWin.close?.();
          }
        } catch {
          /* ignore */
        }
        window.__activePipWindow = null;
        window.__pipWindow = null;
        dispatch(setPipFallbackMode(false));
        dispatch(setPiPAction(false));
      };

      const onCaptureReady = shouldAutoPip
        ? () => {
            if (pipPromise) return;
            // WHY (2026-12-31 / ADR-0025): Trigger requestWindow() without
            // awaiting so track publishing starts concurrently while user
            // activation from the picker is still fresh.
            pipPromise = enterPiP(undefined, {
              silent: true,
              trigger: "auto-share",
            }).then((ok) => {
              pipOpened = Boolean(ok);
              return pipOpened;
            });
          }
        : undefined;

      try {
        const started = await runner({ onCaptureReady });
        if (pipPromise) {
          await pipPromise;
          if (started !== true) {
            toast.dismiss?.("pip-gesture-expired");
            if (pipOpened) {
              closeOrphanPip();
            }
          }
        } else if (!wasSharing && started === true && shouldAutoPip) {
          await enterPiP(undefined, {
            silent: true,
            trigger: "auto-share",
          });
        }
        return started;
      } catch (err) {
        toast.dismiss?.("pip-gesture-expired");
        if (pipPromise) {
          try {
            await pipPromise;
            if (pipOpened) {
              closeOrphanPip();
            }
          } catch {
            /* ignore */
          }
        }
        if (err?.name === "NotAllowedError" || err?.name === "AbortError") {
          return false;
        }
        console.error("[useCallActions] Screen share error:", err);
        toast.error(
          t?.rooms?.videoCall?.screenShare?.error ?? "Failed to share screen.",
        );
        return false;
      }
    },
    [
      screenShareState.isLocalScreenShare,
      isPiP,
      autoPiP,
      enterPiP,
      dispatch,
      t,
    ],
  );

  const handleToggleScreenShare = useCallback(
    () =>
      startShareWithAutoPip((opts) =>
        screenShareState.toggleScreenShare(opts),
      ),
    [startShareWithAutoPip, screenShareState],
  );

  const handleConfirmTakeoverScreenShare = useCallback(
    () =>
      startShareWithAutoPip((opts) =>
        screenShareState.confirmTakeoverScreenShare?.(opts),
      ),
    [startShareWithAutoPip, screenShareState],
  );

  const prevLocalScreenShareRef = useRef(
    Boolean(screenShareState?.isLocalScreenShare),
  );
  useEffect(() => {
    const isSharingNow = Boolean(screenShareState?.isLocalScreenShare);
    const wasSharing = prevLocalScreenShareRef.current;
    prevLocalScreenShareRef.current = isSharingNow;

    if (wasSharing && !isSharingNow) {
      toast.dismiss?.("pip-gesture-expired");
      onClearShareAutoPiP?.();
      if (isPiP && pipTrigger === "auto-share") {
        dispatch(setPipFallbackMode(false));
        dispatch(setPiPAction(false));
      }
    }
  }, [
    screenShareState?.isLocalScreenShare,
    isPiP,
    pipTrigger,
    dispatch,
    onClearShareAutoPiP,
  ]);

  return useMemo(
    () => ({
      handleToggleMic,
      handleToggleCam,
      handleToggleScreenShare,
      handleConfirmTakeoverScreenShare,
      handleSendMessage,
      handleLeaveSession,
      handleCopyLink,
      enterPiP,
      exitPiP,
      returnToCall,
      isPiPSupported,
    }),
    [
      handleToggleMic,
      handleToggleCam,
      handleToggleScreenShare,
      handleConfirmTakeoverScreenShare,
      handleSendMessage,
      handleLeaveSession,
      handleCopyLink,
      enterPiP,
      exitPiP,
      returnToCall,
      isPiPSupported,
    ],
  );
};

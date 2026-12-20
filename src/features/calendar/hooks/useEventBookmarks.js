import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "react-hot-toast";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useAuthModal } from "@/shared/context/AuthModalContext";
import {
  useSaveEventBookmarkMutation,
  useDeleteEventBookmarkMutation,
} from "@/store/api/eventsApi";

export const PENDING_BOOKMARK_STORAGE_KEY = "catspeak_pending_bookmark";
export const PENDING_BOOKMARK_TTL_MS = 15 * 60 * 1000;

const FALLBACK_MESSAGES = {
  saved: "Saved to your events",
  removed: "Removed from saved events",
  error: "Couldn't update saved status. Please try again.",
};

const toPositiveInt = (value) => {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const numeric = Number(trimmed);
    return Number.isSafeInteger(numeric) && numeric > 0 ? numeric : null;
  }
  return null;
};

const resolveEventId = (eventOrId) => {
  if (eventOrId && typeof eventOrId === "object") {
    return toPositiveInt(eventOrId.eventId ?? eventOrId.id ?? null);
  }
  return toPositiveInt(eventOrId);
};

const getSessionStorage = () => {
  try {
    if (typeof sessionStorage !== "undefined") return sessionStorage;
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
};

export const readPendingBookmark = () => {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PENDING_BOOKMARK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const eventId = toPositiveInt(parsed?.eventId);
    const createdAt =
      typeof parsed?.createdAt === "number" ? parsed.createdAt : NaN;
    if (!eventId || !Number.isFinite(createdAt)) {
      storage.removeItem(PENDING_BOOKMARK_STORAGE_KEY);
      return null;
    }
    const age = Date.now() - createdAt;
    if (age < 0 || age >= PENDING_BOOKMARK_TTL_MS) {
      storage.removeItem(PENDING_BOOKMARK_STORAGE_KEY);
      return null;
    }
    return { eventId, createdAt };
  } catch {
    try {
      storage.removeItem(PENDING_BOOKMARK_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    return null;
  }
};

export const savePendingBookmark = (eventId) => {
  const storage = getSessionStorage();
  const id = toPositiveInt(eventId);
  if (!storage || !id) return false;
  try {
    storage.setItem(
      PENDING_BOOKMARK_STORAGE_KEY,
      JSON.stringify({ eventId: id, createdAt: Date.now() }),
    );
    return true;
  } catch {
    return false;
  }
};

export const clearPendingBookmark = () => {
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(PENDING_BOOKMARK_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
};

const runBookmarkMutation = (trigger, eventId) => {
  const result = trigger(eventId);
  if (result && typeof result.unwrap === "function") return result.unwrap();
  return Promise.resolve(result);
};

export const useEventBookmarks = ({
  events = [],
  onAuthRequired,
  t,
} = {}) => {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user?.accountId > 0);
  const location = useLocation();
  const { openAuthModal } = useAuthModal();
  const [saveEventBookmark] = useSaveEventBookmarkMutation();
  const [deleteEventBookmark] = useDeleteEventBookmarkMutation();

  const [overridesByEventId, setOverridesByEventId] = useState({});
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const pendingRef = useRef(new Set());

  const serverSavedById = useMemo(() => {
    const map = {};
    if (!Array.isArray(events)) return map;
    events.forEach((event) => {
      const id = resolveEventId(event);
      if (!id) return;
      if (typeof event?.isSaved === "boolean") map[id] = event.isSaved;
    });
    return map;
  }, [events]);

  const getMessages = useCallback(() => {
    const discovery = t?.calendar?.discovery || {};
    return {
      saved: discovery.bookmarkSaved || FALLBACK_MESSAGES.saved,
      removed: discovery.bookmarkRemoved || FALLBACK_MESSAGES.removed,
      error: discovery.bookmarkError || FALLBACK_MESSAGES.error,
    };
  }, [t]);

  const markPending = (id, pending) => {
    if (pending) pendingRef.current.add(id);
    else pendingRef.current.delete(id);
    setPendingIds(new Set(pendingRef.current));
  };

  const getIsSaved = useCallback(
    (eventOrId, fallbackIsSaved) => {
      const id = resolveEventId(eventOrId);
      if (
        id &&
        Object.prototype.hasOwnProperty.call(overridesByEventId, id)
      ) {
        return Boolean(overridesByEventId[id]);
      }
      if (
        eventOrId &&
        typeof eventOrId === "object" &&
        eventOrId.isSaved !== undefined
      ) {
        return Boolean(eventOrId.isSaved);
      }
      if (
        id &&
        Object.prototype.hasOwnProperty.call(serverSavedById, id)
      ) {
        return Boolean(serverSavedById[id]);
      }
      return Boolean(fallbackIsSaved);
    },
    [overridesByEventId, serverSavedById],
  );

  const isBookmarkPending = useCallback(
    (eventOrId) => {
      const id = resolveEventId(eventOrId);
      if (!id) return false;
      return pendingIds.has(id);
    },
    [pendingIds],
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    const pending = readPendingBookmark();
    if (!pending) return;
    // Clear before firing to guarantee the deferred save runs at most once.
    clearPendingBookmark();
    const { eventId } = pending;
    if (pendingRef.current.has(eventId)) return;

    const messages = getMessages();
    markPending(eventId, true);
    setOverridesByEventId((prev) => ({ ...prev, [eventId]: true }));

    (async () => {
      try {
        await runBookmarkMutation(saveEventBookmark, eventId);
        toast.success(messages.saved);
      } catch {
        setOverridesByEventId((prev) => {
          const next = { ...prev };
          delete next[eventId];
          return next;
        });
        toast.error(messages.error);
      } finally {
        markPending(eventId, false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, saveEventBookmark, t]);

  const toggleBookmark = useCallback(
    async (eventOrId, currentIsSaved) => {
      const id = resolveEventId(eventOrId);
      if (!id) return { deferred: false, saved: false, error: false };

      const redirectTo = `${location.pathname || ""}${location.search || ""}`;
      if (!isAuthenticated) {
        savePendingBookmark(id);
        if (typeof onAuthRequired === "function") {
          onAuthRequired("login", redirectTo);
        } else if (typeof openAuthModal === "function") {
          openAuthModal("login", redirectTo);
        }
        return { deferred: true };
      }

      if (pendingRef.current.has(id)) {
        return {
          deferred: false,
          saved: getIsSaved(eventOrId, currentIsSaved),
          pending: true,
        };
      }

      const resolvedCurrent =
        typeof currentIsSaved === "boolean"
          ? currentIsSaved
          : getIsSaved(eventOrId);
      const nextSaved = !resolvedCurrent;
      const previousOverride = Object.prototype.hasOwnProperty.call(
        overridesByEventId,
        id,
      )
        ? overridesByEventId[id]
        : undefined;
      const messages = getMessages();

      markPending(id, true);
      setOverridesByEventId((prev) => ({ ...prev, [id]: nextSaved }));

      try {
        await runBookmarkMutation(
          nextSaved ? saveEventBookmark : deleteEventBookmark,
          id,
        );
        toast.success(nextSaved ? messages.saved : messages.removed);
        return { deferred: false, saved: nextSaved, error: false };
      } catch {
        setOverridesByEventId((prev) => {
          const next = { ...prev };
          if (previousOverride === undefined) delete next[id];
          else next[id] = previousOverride;
          return next;
        });
        toast.error(messages.error);
        return { deferred: false, saved: !nextSaved, error: true };
      } finally {
        markPending(id, false);
      }
    },
    [
      isAuthenticated,
      location.pathname,
      location.search,
      onAuthRequired,
      openAuthModal,
      overridesByEventId,
      getIsSaved,
      getMessages,
      saveEventBookmark,
      deleteEventBookmark,
    ],
  );

  return {
    getIsSaved,
    isBookmarkPending,
    toggleBookmark,
  };
};

export default useEventBookmarks;

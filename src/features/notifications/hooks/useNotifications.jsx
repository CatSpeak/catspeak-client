import { useEffect, useRef, useState } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  updateDoc,
  doc,
  writeBatch,
  getDocs,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {
  db as firestore,
  auth as firebaseAuth,
} from "@/shared/config/firebase";
import { initFirebaseSession } from "@/shared/config/initFirebaseSession";
import { useAuth } from "@/features/auth";
import { useDispatch } from "react-redux";
import { friendshipApi } from "@/store/api/social/friendshipApi";
import { useLanguage } from "@/shared/context/LanguageContext";
import toast from "react-hot-toast";
import { resolveNotification } from "../config/notificationTypeConfig";
import { sanitizeSafeRelativePath } from "@/store/api/teacherTrustApi";

const syncDesktopUnreadBadge = (count) => {
  if (typeof window === "undefined") return;
  const bridge = window.catspeakDesktop;
  if (!bridge) return;
  const clamped = Number.isFinite(count) ? Math.max(0, Math.min(999, Math.floor(count))) : 0;
  try {
    if (typeof bridge.notifications?.setUnreadCount === "function") {
      Promise.resolve(bridge.notifications.setUnreadCount(clamped)).catch(() => {});
    } else if (typeof bridge.app?.setBadgeCount === "function") {
      Promise.resolve(bridge.app.setBadgeCount(clamped)).catch(() => {});
    }
  } catch {
    // Ignore desktop IPC badge errors.
  }
};

const showDesktopNotificationIfInactive = ({ title, body, routePath, tag }) => {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const showFn = window.catspeakDesktop?.notifications?.show;
  if (typeof showFn !== "function") return;
  const isInactive =
    document.hidden === true ||
    (typeof document.hasFocus === "function" && !document.hasFocus());
  if (!isInactive) return;

  const payload = {
    title: String(title || ""),
    body: String(body || ""),
    ...(routePath ? { routePath } : {}),
    ...(tag ? { tag: String(tag) } : {}),
  };

  try {
    Promise.resolve(showFn(payload))
      .then((res) => {
        if (
          payload.routePath &&
          res &&
          res.ok === false &&
          res.error === "INVALID_ROUTE_PATH"
        ) {
          const { routePath: _ignored, ...fallbackPayload } = payload;
          return Promise.resolve(showFn(fallbackPayload)).catch(() => {});
        }
        return undefined;
      })
      .catch(() => {});
  } catch {
    // Best-effort OS notification.
  }
};

export function useNotifications() {
  const dispatch = useDispatch();
  const [notifState, setNotifState] = useState({
    token: null,
    notifications: [],
    unreadCount: 0,
  });
  const { token } = useAuth();
  const { t } = useLanguage();
  const subscribeTime = useRef(null);

  const notifications =
    token && notifState.token === token ? notifState.notifications : [];
  const unreadCount =
    token && notifState.token === token ? notifState.unreadCount : 0;

  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  // Sync unread count to Catspeak Desktop Dock/Taskbar badge (resets to 0 on logout).
  useEffect(() => {
    syncDesktopUnreadBadge(unreadCount);
  }, [unreadCount]);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    let unsubList;
    let unsubCount;

    let subscribedUid = null;

    let sessionReady = false;
    let expectedUid = null;

    subscribeTime.current = null;

    const cleanupSnapshots = () => {
      unsubList?.();
      unsubCount?.();

      unsubList = undefined;
      unsubCount = undefined;
      subscribedUid = null;
    };

    const subscribeFor = (uid) => {
      if (cancelled || !uid) return;

      if (subscribedUid === uid && unsubList && unsubCount) {
        return;
      }

      cleanupSnapshots();
      subscribedUid = uid;
      subscribeTime.current = Date.now();

      const notifRef = collection(firestore, "users", uid, "notifications");

      unsubList = onSnapshot(
        query(notifRef, orderBy("createdAt", "desc"), limit(20)),
        (snapshot) => {
          if (cancelled) return;

          const items = snapshot.docs.map((d) => {
            const raw = {
              id: d.id,
              ...d.data(),
              createdAt: d.data().createdAt?.toDate(),
            };

            return resolveNotification(raw, tRef.current);
          });

          setNotifState((prev) => ({
            token,
            notifications: items,
            unreadCount: prev.token === token ? prev.unreadCount : 0,
          }));

          const cutoff = subscribeTime.current;

          snapshot.docChanges().forEach((change) => {
            if (change.type !== "added") return;

            const createdAtMs = change.doc.data().createdAt?.toMillis?.() ?? 0;
            if (cutoff && createdAtMs < cutoff) return;

            const data = change.doc.data();
            const resolved = resolveNotification(
              {
                ...data,
                id: change.doc.id,
              },
              tRef.current,
            );

            const notifType = String(data?.type || "");

            if (notifType.toLowerCase().includes("friend")) {
              const meta = data?.metadata || {};
              const targetId =
                meta.userId ||
                meta.userid ||
                meta.requesterId ||
                meta.RequesterId ||
                meta.responderId ||
                meta.ResponderId ||
                meta.accountId ||
                meta.targetAccountId;

              dispatch(
                friendshipApi.util.invalidateTags([
                  ...(targetId
                    ? [
                        { type: "Friendship", id: targetId },
                        { type: "Friend", id: `LIST-${targetId}` },
                      ]
                    : []),
                  "Friendship",
                  "Friend",
                  "FriendRequest",
                  "Recommendation",
                ]),
              );
            }

            const resolvedTitle =
              resolved.resolvedTitle ||
              tRef.current.header?.newNotificationTitle ||
              "Thông báo mới";
            const resolvedBody =
              resolved.resolvedBody ||
              tRef.current.header?.newNotificationBody ||
              "Bạn có một thông báo mới cần xem.";
            const safeActionUrl = sanitizeSafeRelativePath(
              resolved.resolvedUrl,
              null,
            );

            showDesktopNotificationIfInactive({
              title: resolvedTitle,
              body: resolvedBody,
              routePath: safeActionUrl,
              tag: change.doc.id,
            });

            toast.custom(
              (toastObj) => (
                <div
                  onClick={() => {
                    toast.dismiss(toastObj.id);

                    if (!resolved.isRead) {
                      updateDoc(change.doc.ref, { isRead: true });
                    }

                    if (safeActionUrl) {
                      window.location.href = safeActionUrl;
                    }
                  }}
                  className="flex cursor-pointer items-start gap-3 rounded-lg bg-white dark:bg-[#1A1A1A] p-4 shadow-lg ring-1 ring-black/5 dark:ring-white/10 border border-transparent dark:border-[#3F3F3F]"
                >
                  {resolved.icon && (
                    <resolved.icon
                      className={`mt-0.5 h-5 w-5 shrink-0 ${resolved.color}`}
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {resolvedTitle}
                    </p>

                    <p className="mt-0.5 text-xs text-gray-500 dark:text-neutral-400">
                      {resolvedBody}
                    </p>
                  </div>
                </div>
              ),
              { duration: 5000 },
            );
          });
        },
      );

      unsubCount = onSnapshot(
        query(notifRef, where("isRead", "==", false)),
        (snapshot) => {
          if (cancelled) return;
          setNotifState((prev) => ({
            token,
            notifications: prev.token === token ? prev.notifications : [],
            unreadCount: snapshot.size,
          }));
        },
      );
    };

    const unsubAuth = onAuthStateChanged(firebaseAuth, (user) => {
      if (cancelled) return;

      if (!sessionReady) return;

      if (!user) {
        cleanupSnapshots();
        return;
      }

      if (!expectedUid || user.uid !== expectedUid) return;

      subscribeFor(user.uid);
    });

    (async () => {
      const user = await initFirebaseSession(token);

      if (cancelled) return;

      sessionReady = true;
      expectedUid = user?.uid || null;

      if (!user) {
        cleanupSnapshots();
        return;
      }

      subscribeFor(user.uid);
    })();

    return () => {
      cancelled = true;
      sessionReady = false;
      expectedUid = null;
      subscribeTime.current = null;

      unsubAuth();
      cleanupSnapshots();
    };
  }, [token, dispatch]);

  const markAsRead = async (notificationId) => {
    const user = firebaseAuth.currentUser;
    if (!user) return;
    await updateDoc(
      doc(firestore, "users", user.uid, "notifications", notificationId),
      {
        isRead: true,
      },
    );
  };

  const markAllAsRead = async () => {
    const user = firebaseAuth.currentUser;
    if (!user) return;

    const notifRef = collection(firestore, "users", user.uid, "notifications");
    const unreadQuery = query(notifRef, where("isRead", "==", false));
    const snapshot = await getDocs(unreadQuery);
    if (snapshot.empty) return;

    const batch = writeBatch(firestore);
    snapshot.docs.forEach((docSnap) => {
      batch.update(docSnap.ref, { isRead: true });
    });
    await batch.commit();
  };

  return { notifications, unreadCount, markAsRead, markAllAsRead };
}

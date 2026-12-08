import { toast } from "react-hot-toast";

export const getShareUrlWithVersion = (baseurl) => {
  try {
    const urlString = baseurl || window.location.href;
    const url = new URL(urlString, window.location.origin);
    url.searchParams.set("ver", Date.now());
    return url.toString();
  } catch {
    return baseurl || window.location.href;
  }
};

export const isPrivateRoom = (room) =>
  String(room?.privacy || room?.roomPrivacy || "").toLowerCase() === "private";

/**
 * Build the shareable room URL.
 *
 * Private rooms must never expose a plaintext password: the host gets a signed
 * `?invite=` token (server-signed, auto-invalidated on password change) and
 * everyone else gets the clean `/meet/{id}` URL. Non-private rooms keep the
 * legacy `?pwd=` parameter for backwards compatibility.
 */
export const resolveRoomShareUrl = ({ baseUrl, room, inviteToken } = {}) => {
  try {
    const urlString = baseUrl || window.location.href;
    const url = new URL(urlString, window.location.origin);
    // Never carry stale credentials forward: invite tokens are one-shot and a
    // private link copied by a non-host must stay clean.
    url.searchParams.delete("pwd");
    url.searchParams.delete("invite");

    if (isPrivateRoom(room)) {
      if (inviteToken) url.searchParams.set("invite", String(inviteToken));
    } else if (room?.hasPassword && room?.password) {
      url.searchParams.set("pwd", room.password);
    }

    return getShareUrlWithVersion(url.toString());
  } catch {
    return getShareUrlWithVersion(baseUrl);
  }
};

export const getRoomShareUrl = ({ baseUrl, room, inviteToken } = {}) =>
  resolveRoomShareUrl({ baseUrl, room, inviteToken });

const requestSignedInviteToken = async ({ room, isHost, requestInviteLink }) => {
  if (!isPrivateRoom(room) || !isHost) return null;
  if (typeof requestInviteLink !== "function") return null;

  const roomId = Number(room?.id);
  if (!Number.isInteger(roomId) || roomId <= 0) return null;

  try {
    const result = await requestInviteLink(roomId);
    return result?.inviteToken ?? result?.data?.inviteToken ?? null;
  } catch {
    // Signing failed: fall back to the clean link so copying never dead-ends.
    return null;
  }
};

export const copyRoomLink = async ({
  baseUrl,
  room,
  successMessage = "Link copied to clipboard!",
  isHost = false,
  requestInviteLink = null,
} = {}) => {
  try {
    const inviteToken = await requestSignedInviteToken({
      room,
      isHost,
      requestInviteLink,
    });
    const shareUrl = resolveRoomShareUrl({ baseUrl, room, inviteToken });
    await navigator.clipboard.writeText(shareUrl);
    toast.success(successMessage);
    return true;
  } catch {
    toast.error("Failed to copy link");
    return false;
  }
};

export const copyShareLink = async ({ url, successMessage = "Link copied!", errorMessage = "Failed to copy link" } = {}) => {
  try {
    const raw = url || window.location.href;
    const parsed = new URL(raw, window.location.origin);
    await navigator.clipboard.writeText(parsed.toString());
    toast.success(successMessage);
    return true;
  } catch {
    toast.error(errorMessage);
    return false;
  }
};

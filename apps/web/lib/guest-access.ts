import "server-only";

export const GUEST_SESSION_COOKIE = "cap_guest_session";

export const guestChoiceCookie = (videoId: string) => `cap_guest_${videoId}`;

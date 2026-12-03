import { Video } from "@cap/web-domain";

export const GUEST_SESSION_COOKIE = "cap_guest_session";

export const guestChoiceCookie = (videoId: string) => `cap_guest_${videoId}`;

type LinkSettings = Parameters<typeof Video.isLinkOpenToAnyone>;

export const needsGuestChoice = ({
	signedIn,
	allowedEmailDomain,
	videoSettings,
	orgSettings,
}: {
	signedIn: boolean;
	allowedEmailDomain: string | null | undefined;
	videoSettings: LinkSettings[0];
	orgSettings: LinkSettings[1];
}) =>
	!signedIn &&
	Boolean(allowedEmailDomain?.trim()) &&
	Video.isLinkOpenToAnyone(videoSettings, orgSettings);

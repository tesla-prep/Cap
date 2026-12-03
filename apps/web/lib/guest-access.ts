import { Video } from "@cap/web-domain";

export const GUEST_SESSION_COOKIE = "cap_guest_session";

export const guestChoiceCookie = (videoId: string) => `cap_guest_${videoId}`;

export const GUEST_HIDDEN_VIEWER_SETTINGS = {
	disableTranscript: true,
	disableSummary: true,
	disableCaptions: true,
	disableChapters: true,
} as const;

export const withoutGuestHiddenText = <T extends { metadata?: unknown }>(
	video: T,
): T => ({
	...video,
	metadata: {
		...(video.metadata as object | null),
		summary: undefined,
		chapters: undefined,
	},
});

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

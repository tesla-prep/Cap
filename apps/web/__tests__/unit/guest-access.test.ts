import { describe, expect, it } from "vitest";
import { needsGuestChoice, withoutGuestHiddenText } from "@/lib/guest-access";

const shown = {
	signedIn: false,
	allowedEmailDomain: "staff.test",
	videoSettings: { linkAccess: "anyone" },
	orgSettings: { allowPublicLinkOverride: true },
};

describe("needsGuestChoice", () => {
	it("asks a signed-out viewer of a link opened to anyone under a domain restriction", () => {
		expect(needsGuestChoice(shown)).toBe(true);
	});

	it("skips signed-in viewers", () => {
		expect(needsGuestChoice({ ...shown, signedIn: true })).toBe(false);
	});

	it("skips organizations without an email domain", () => {
		expect(needsGuestChoice({ ...shown, allowedEmailDomain: null })).toBe(
			false,
		);
		expect(needsGuestChoice({ ...shown, allowedEmailDomain: "  " })).toBe(
			false,
		);
	});

	it("skips links that are not open to anyone", () => {
		expect(needsGuestChoice({ ...shown, videoSettings: {} })).toBe(false);
		expect(
			needsGuestChoice({
				...shown,
				orgSettings: { allowPublicLinkOverride: false },
			}),
		).toBe(false);
	});
});

describe("withoutGuestHiddenText", () => {
	it("drops the summary and chapters and keeps the rest of the video", () => {
		const video = {
			id: "video-1",
			metadata: {
				summary: "text",
				chapters: [{ title: "a", start: 0 }],
				duration: 12,
			},
		};

		expect(JSON.parse(JSON.stringify(withoutGuestHiddenText(video)))).toEqual({
			id: "video-1",
			metadata: { duration: 12 },
		});
	});
});

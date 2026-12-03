import { describe, expect, it } from "vitest";
import { shouldShowGuestChoice } from "@/lib/guest-access";

const shown = {
	signedIn: false,
	allowedEmailDomain: "staff.test",
	videoSettings: { linkAccess: "anyone" },
	orgSettings: { allowPublicLinkOverride: true },
	hasChoiceCookie: false,
};

describe("shouldShowGuestChoice", () => {
	it("shows the choice to a signed-out viewer of a link opened to anyone under a domain restriction", () => {
		expect(shouldShowGuestChoice(shown)).toBe(true);
	});

	it("skips signed-in viewers", () => {
		expect(shouldShowGuestChoice({ ...shown, signedIn: true })).toBe(false);
	});

	it("skips organizations without an email domain", () => {
		expect(shouldShowGuestChoice({ ...shown, allowedEmailDomain: null })).toBe(
			false,
		);
		expect(shouldShowGuestChoice({ ...shown, allowedEmailDomain: "  " })).toBe(
			false,
		);
	});

	it("skips links that are not open to anyone", () => {
		expect(shouldShowGuestChoice({ ...shown, videoSettings: {} })).toBe(false);
		expect(
			shouldShowGuestChoice({
				...shown,
				orgSettings: { allowPublicLinkOverride: false },
			}),
		).toBe(false);
	});

	it("skips viewers who already chose for this video", () => {
		expect(shouldShowGuestChoice({ ...shown, hasChoiceCookie: true })).toBe(
			false,
		);
	});
});

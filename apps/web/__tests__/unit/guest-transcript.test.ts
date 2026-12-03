import type { Video } from "@cap/web-domain";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isTranscriptHiddenFromGuest } from "@/lib/guest-transcript";

const fixtures = vi.hoisted(() => ({
	user: vi.fn(),
	rows: [] as unknown[],
	select: vi.fn(),
}));

vi.mock("@cap/database/auth/session", () => ({
	getCurrentUser: fixtures.user,
}));
vi.mock("@cap/database", () => ({
	db: () => ({
		select: (...args: unknown[]) => {
			fixtures.select(...args);
			const chain = {
				from: () => chain,
				innerJoin: () => chain,
				where: () => chain,
				limit: async () => fixtures.rows,
			};
			return chain;
		},
	}),
}));

const videoId = "video-1" as Video.VideoId;

const openLinkRow = {
	allowedEmailDomain: "staff.test",
	videoSettings: { linkAccess: "anyone" },
	orgSettings: { allowPublicLinkOverride: true },
};

describe("isTranscriptHiddenFromGuest", () => {
	beforeEach(() => {
		fixtures.user.mockResolvedValue(null);
		fixtures.rows = [openLinkRow];
		fixtures.select.mockReset();
	});

	it("hides the transcript from a signed-out viewer of a link opened to anyone under a domain restriction", async () => {
		expect(await isTranscriptHiddenFromGuest(videoId)).toBe(true);
	});

	it("keeps the transcript for signed-in viewers without reading the video", async () => {
		fixtures.user.mockResolvedValue({ id: "user-1" });

		expect(await isTranscriptHiddenFromGuest(videoId)).toBe(false);
		expect(fixtures.select).not.toHaveBeenCalled();
	});

	it("keeps the transcript when the organization has no email domain", async () => {
		fixtures.rows = [{ ...openLinkRow, allowedEmailDomain: null }];

		expect(await isTranscriptHiddenFromGuest(videoId)).toBe(false);
	});

	it("keeps the transcript when the link is not opened to anyone", async () => {
		fixtures.rows = [{ ...openLinkRow, videoSettings: null }];

		expect(await isTranscriptHiddenFromGuest(videoId)).toBe(false);
	});

	it("keeps the transcript when the video does not exist", async () => {
		fixtures.rows = [];

		expect(await isTranscriptHiddenFromGuest(videoId)).toBe(false);
	});
});

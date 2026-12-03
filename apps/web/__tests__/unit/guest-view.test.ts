import type { Video } from "@cap/web-domain";
import { Exit } from "effect";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordGuestView } from "@/actions/videos/guest-view";

const fixtures = vi.hoisted(() => ({
	access: vi.fn(),
	notify: vi.fn(),
	cookieValues: new Map<string, string>(),
	cookieSet: vi.fn(),
}));

vi.mock("@cap/web-backend", () => ({
	VideosPolicy: {},
	provideOptionalAuth: (effect: unknown) => effect,
}));
vi.mock("@/lib/server", () => ({
	runPromiseExit: () => fixtures.access(),
}));
vi.mock("@/lib/Notification", () => ({
	createAnonymousViewNotification: fixtures.notify,
}));
vi.mock("next/headers", () => ({
	cookies: async () => ({
		get: (name: string) => {
			const value = fixtures.cookieValues.get(name);
			return value ? { value } : undefined;
		},
		set: fixtures.cookieSet,
	}),
}));

const videoId = "video-1" as Video.VideoId;

describe("recordGuestView", () => {
	beforeEach(() => {
		fixtures.access.mockReset().mockResolvedValue(Exit.void);
		fixtures.notify.mockReset();
		fixtures.cookieSet.mockReset();
		fixtures.cookieValues = new Map([["cap_guest_session", "session-1"]]);
	});

	it("records a guest view with the viewer's full name", async () => {
		expect(await recordGuestView(videoId, " Anna ", "Petrova ")).toEqual({
			success: true,
		});
		expect(fixtures.notify).toHaveBeenCalledWith({
			videoId,
			sessionId: "session-1",
			anonName: "Anna Petrova",
			location: null,
			kind: "guest",
		});
		expect(fixtures.cookieSet).toHaveBeenCalledWith(
			"cap_guest_video-1",
			"1",
			expect.objectContaining({ httpOnly: true }),
		);
	});

	it.each([
		["", "Petrova"],
		["Anna", "   "],
		["A".repeat(101), "Petrova"],
		["Anna", "P".repeat(101)],
	])("rejects the name %j %j without writing", async (first, last) => {
		expect((await recordGuestView(videoId, first, last)).success).toBe(false);
		expect(fixtures.access).not.toHaveBeenCalled();
		expect(fixtures.notify).not.toHaveBeenCalled();
		expect(fixtures.cookieSet).not.toHaveBeenCalled();
	});

	it("writes nothing when the viewing policy denies access", async () => {
		fixtures.access.mockResolvedValue(Exit.fail("PolicyDenied"));

		expect((await recordGuestView(videoId, "Anna", "Petrova")).success).toBe(
			false,
		);
		expect(fixtures.notify).not.toHaveBeenCalled();
		expect(fixtures.cookieSet).not.toHaveBeenCalled();
	});
});

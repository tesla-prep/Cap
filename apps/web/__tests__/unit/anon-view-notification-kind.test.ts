import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAnonymousViewNotification } from "@/lib/Notification";

const fixtures = vi.hoisted(() => ({
	results: [] as unknown[][],
	dedupKeys: [] as unknown[],
	inserted: vi.fn(),
}));

vi.mock("@cap/database", () => {
	const query = () => {
		const chain = {
			from: () => chain,
			innerJoin: () => chain,
			where: (condition: { column?: string; value?: unknown }) => {
				if (condition?.column === "dedupKey")
					fixtures.dedupKeys.push(condition.value);
				return chain;
			},
			limit: async () => fixtures.results.shift() ?? [],
		};
		return chain;
	};
	return {
		db: () => ({
			select: query,
			insert: () => ({
				values: async (value: unknown) => fixtures.inserted(value),
			}),
		}),
	};
});
vi.mock("@cap/database/emails/config", () => ({ sendEmail: vi.fn() }));
vi.mock("@cap/database/emails/first-view", () => ({ FirstView: () => null }));
vi.mock("@cap/database/emails/new-comment", () => ({ NewComment: () => null }));
vi.mock("@cap/database/helpers", () => ({ nanoId: () => "notification-1" }));
vi.mock("@cap/database/schema", () => ({
	comments: {},
	notifications: {
		id: "id",
		dedupKey: "dedupKey",
		type: "type",
		recipientId: "recipientId",
		createdAt: "createdAt",
		videoId: "videoId",
	},
	users: { id: "userId", activeOrganizationId: "orgId", preferences: "prefs" },
	videos: { id: "videoId", ownerId: "ownerId" },
}));
vi.mock("@cap/env", () => ({
	serverEnv: () => ({ WEB_URL: "https://cap.test" }),
}));
vi.mock("@/lib/anonymous-names", () => ({
	getSessionHash: (sessionId: string) => `hash-${sessionId}`,
}));
vi.mock("@/lib/mobile-push", () => ({ queueNotificationPush: vi.fn() }));
vi.mock("drizzle-orm", () => ({
	and: (...parts: unknown[]) => parts,
	eq: (column: unknown, value: unknown) => ({ column, value }),
	gte: (column: unknown, value: unknown) => ({ column, value }),
	inArray: vi.fn(),
	isNull: vi.fn(),
	ne: vi.fn(),
	or: vi.fn(),
	sql: () => ({}),
}));

const owner = (pauseAnonViews: boolean) => ({
	ownerId: "owner-1",
	activeOrganizationId: "org-1",
	preferences: { notifications: { pauseAnonViews } },
});

const view = {
	videoId: "video-1",
	sessionId: "session-1",
	anonName: "Anna Petrova",
	location: null,
};

describe("createAnonymousViewNotification kind", () => {
	beforeEach(() => {
		fixtures.results = [];
		fixtures.dedupKeys = [];
		fixtures.inserted.mockReset();
	});

	it("records guests with a guest dedup key even when anonymous views are paused", async () => {
		fixtures.results = [[], [owner(true)], [{ count: 0 }]];

		await createAnonymousViewNotification({ ...view, kind: "guest" });

		expect(fixtures.dedupKeys).toEqual(["guest:video-1:hash-session-1"]);
		expect(fixtures.inserted).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "anon_view",
				orgId: "org-1",
				recipientId: "owner-1",
				data: { videoId: "video-1", anonName: "Anna Petrova", location: null },
				dedupKey: "guest:video-1:hash-session-1",
			}),
		);
	});

	it("keeps pauseAnonViews for anonymous views", async () => {
		fixtures.results = [[], [owner(true)], [{ count: 0 }]];

		await createAnonymousViewNotification(view);

		expect(fixtures.dedupKeys).toEqual(["anon_view:video-1:hash-session-1"]);
		expect(fixtures.inserted).not.toHaveBeenCalled();
	});

	it("applies the per-video limit to guests", async () => {
		fixtures.results = [[], [owner(false)], [{ count: 50 }]];

		await createAnonymousViewNotification({ ...view, kind: "guest" });

		expect(fixtures.inserted).not.toHaveBeenCalled();
	});

	it("does not record the same guest session twice", async () => {
		fixtures.results = [[{ id: "existing" }]];

		await createAnonymousViewNotification({ ...view, kind: "guest" });

		expect(fixtures.inserted).not.toHaveBeenCalled();
	});
});

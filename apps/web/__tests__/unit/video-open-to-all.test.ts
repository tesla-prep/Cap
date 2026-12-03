import type { Video } from "@cap/web-domain";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	getVideoOpenToAll,
	setVideoOpenToAll,
} from "@/actions/videos/open-to-all";

const fixtures = vi.hoisted(() => ({
	user: vi.fn(),
	video: null as null | {
		ownerId: string;
		public: boolean;
		settings: Record<string, unknown> | null;
	},
	updated: vi.fn(),
	revalidatePath: vi.fn(),
}));

vi.mock("@cap/database", () => ({
	db: () => ({
		select: () => ({
			from: () => ({
				where: () => ({
					limit: async () => (fixtures.video ? [fixtures.video] : []),
				}),
			}),
		}),
		update: () => ({
			set: (value: unknown) => ({
				where: async () => fixtures.updated(value),
			}),
		}),
	}),
}));
vi.mock("@cap/database/auth/session", () => ({
	getCurrentUser: fixtures.user,
}));
vi.mock("@cap/database/schema", () => ({
	videos: {
		id: "id",
		ownerId: "ownerId",
		public: "public",
		settings: "settings",
	},
}));
vi.mock("drizzle-orm", () => ({
	eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
}));
vi.mock("next/cache", () => ({ revalidatePath: fixtures.revalidatePath }));

const videoId = "video-1" as Video.VideoId;

describe("open to everyone", () => {
	beforeEach(() => {
		fixtures.user.mockResolvedValue({ id: "owner-1" });
		fixtures.video = {
			ownerId: "owner-1",
			public: false,
			settings: { disableComments: true },
		};
		fixtures.updated.mockReset();
		fixtures.revalidatePath.mockReset();
	});

	it("lets the owner turn it on and makes the video public", async () => {
		expect(await setVideoOpenToAll(videoId, true)).toEqual({ success: true });
		expect(fixtures.updated).toHaveBeenCalledWith({
			settings: { disableComments: true, openToAll: true },
			public: true,
		});
		expect(fixtures.revalidatePath).toHaveBeenCalledWith("/s/video-1");
	});

	it("removes the flag and keeps visibility when turned off", async () => {
		fixtures.video = {
			ownerId: "owner-1",
			public: true,
			settings: { disableComments: true, openToAll: true },
		};

		await setVideoOpenToAll(videoId, false);

		expect(fixtures.updated).toHaveBeenCalledWith({
			settings: { disableComments: true },
			public: true,
		});
	});

	it("refuses anyone but the owner", async () => {
		fixtures.user.mockResolvedValue({ id: "someone-else" });

		expect(await setVideoOpenToAll(videoId, true)).toEqual({
			success: false,
			error: "Unauthorized",
		});
		expect(fixtures.updated).not.toHaveBeenCalled();
		fixtures.video = {
			ownerId: "owner-1",
			public: true,
			settings: { openToAll: true },
		};
		expect(await getVideoOpenToAll(videoId)).toBe(false);
	});

	it("refuses signed-out callers", async () => {
		fixtures.user.mockResolvedValue(null);

		expect((await setVideoOpenToAll(videoId, true)).success).toBe(false);
		expect(fixtures.updated).not.toHaveBeenCalled();
	});
});

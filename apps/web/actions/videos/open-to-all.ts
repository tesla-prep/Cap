"use server";

import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import { videos } from "@cap/database/schema";
import type { Video } from "@cap/web-domain";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

async function getOwnedVideo(videoId: Video.VideoId) {
	const user = await getCurrentUser();
	if (!user) return null;
	const [video] = await db()
		.select({
			ownerId: videos.ownerId,
			public: videos.public,
			settings: videos.settings,
		})
		.from(videos)
		.where(eq(videos.id, videoId))
		.limit(1);
	return video && video.ownerId === user.id ? video : null;
}

export async function getVideoOpenToAll(videoId: Video.VideoId) {
	const video = await getOwnedVideo(videoId);
	return video?.settings?.openToAll === true;
}

export async function setVideoOpenToAll(
	videoId: Video.VideoId,
	enabled: boolean,
) {
	const video = await getOwnedVideo(videoId);
	if (!video) return { success: false, error: "Unauthorized" } as const;

	const { openToAll: _openToAll, ...settings } = video.settings ?? {};
	await db()
		.update(videos)
		.set({
			settings: enabled ? { ...settings, openToAll: true } : settings,
			public: enabled || video.public,
		})
		.where(eq(videos.id, videoId));

	revalidatePath(`/s/${videoId}`);
	return { success: true } as const;
}

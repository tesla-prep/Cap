"use server";

import { createHash, randomUUID } from "node:crypto";
import { db } from "@cap/database";
import { nanoId } from "@cap/database/helpers";
import { notifications, videos } from "@cap/database/schema";
import type { Video } from "@cap/web-domain";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { GUEST_SESSION_COOKIE, guestChoiceCookie } from "@/lib/guest-access";

const MAX_NAME_LENGTH = 100;

const cookieOptions = {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "lax",
	path: "/",
	maxAge: 60 * 60 * 24 * 365,
} as const;

export async function recordGuestView(
	videoId: Video.VideoId,
	firstName: string,
	lastName: string,
) {
	const first = firstName.trim();
	const last = lastName.trim();
	if (
		!first ||
		!last ||
		first.length > MAX_NAME_LENGTH ||
		last.length > MAX_NAME_LENGTH
	)
		return { success: false, error: "Enter your first and last name" } as const;

	const [video] = await db()
		.select({
			ownerId: videos.ownerId,
			orgId: videos.orgId,
			public: videos.public,
			settings: videos.settings,
		})
		.from(videos)
		.where(eq(videos.id, videoId))
		.limit(1);
	if (!video?.public || video.settings?.openToAll !== true)
		return {
			success: false,
			error: "This video is not open to guests",
		} as const;

	const cookieStore = await cookies();
	const sessionId =
		cookieStore.get(GUEST_SESSION_COOKIE)?.value ?? randomUUID();
	const guestName = `${first} ${last}`;
	const sessionHash = createHash("sha256").update(sessionId).digest("hex");
	const dedupKey = `guest:${videoId}:${sessionHash}`;

	await db()
		.insert(notifications)
		.values({
			id: nanoId(),
			orgId: video.orgId,
			recipientId: video.ownerId,
			type: "anon_view",
			data: { videoId, anonName: guestName, location: null, guestName },
			videoId,
			dedupKey,
		})
		.onDuplicateKeyUpdate({ set: { dedupKey } });

	cookieStore.set(GUEST_SESSION_COOKIE, sessionId, cookieOptions);
	cookieStore.set(guestChoiceCookie(videoId), "1", cookieOptions);
	return { success: true } as const;
}

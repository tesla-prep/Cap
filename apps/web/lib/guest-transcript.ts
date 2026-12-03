import { db } from "@cap/database";
import { getCurrentUser } from "@cap/database/auth/session";
import { organizations, videos } from "@cap/database/schema";
import type { Video } from "@cap/web-domain";
import { eq } from "drizzle-orm";
import { needsGuestChoice } from "@/lib/guest-access";

export async function isTranscriptHiddenFromGuest(videoId: Video.VideoId) {
	if (await getCurrentUser()) return false;
	const [row] = await db()
		.select({
			allowedEmailDomain: organizations.allowedEmailDomain,
			videoSettings: videos.settings,
			orgSettings: organizations.settings,
		})
		.from(videos)
		.innerJoin(organizations, eq(organizations.id, videos.orgId))
		.where(eq(videos.id, videoId))
		.limit(1);
	return row !== undefined && needsGuestChoice({ signedIn: false, ...row });
}

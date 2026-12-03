"use server";

import { randomUUID } from "node:crypto";
import { provideOptionalAuth, VideosPolicy } from "@cap/web-backend";
import type { Video } from "@cap/web-domain";
import { Effect, Exit } from "effect";
import { cookies } from "next/headers";
import { GUEST_SESSION_COOKIE, guestChoiceCookie } from "@/lib/guest-access";
import { createAnonymousViewNotification } from "@/lib/Notification";
import * as EffectRuntime from "@/lib/server";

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

	const access = await Effect.gen(function* () {
		const videosPolicy = yield* VideosPolicy;
		yield* videosPolicy.canView(videoId);
	}).pipe(provideOptionalAuth, EffectRuntime.runPromiseExit);
	if (Exit.isFailure(access))
		return { success: false, error: "You can't view this video" } as const;

	const cookieStore = await cookies();
	const sessionId =
		cookieStore.get(GUEST_SESSION_COOKIE)?.value ?? randomUUID();

	await createAnonymousViewNotification({
		videoId,
		sessionId,
		anonName: `${first} ${last}`,
		location: null,
		kind: "guest",
	});

	cookieStore.set(GUEST_SESSION_COOKIE, sessionId, cookieOptions);
	cookieStore.set(guestChoiceCookie(videoId), "1", cookieOptions);
	return { success: true } as const;
}

"use client";

import { buildEnv } from "@cap/env";
import type { Video } from "@cap/web-domain";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { recordGuestView } from "@/actions/videos/guest-view";
import { KeyDoodle } from "@/components/paper-state/doodles";
import {
	PaperActions,
	PaperState,
	paperStateStyles as styles,
} from "@/components/paper-state/PaperState";

export function GuestChoice({ videoId }: { videoId: Video.VideoId }) {
	const [asGuest, setAsGuest] = useState(false);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const router = useRouter();

	const submit = useMutation({
		mutationFn: () =>
			recordGuestView(videoId, firstName, lastName).then((result) => {
				if (!result.success) throw new Error(result.error);
			}),
		onSuccess: () => router.refresh(),
	});

	const busy = submit.isPending || submit.isSuccess;
	const complete = firstName.trim() && lastName.trim();

	return (
		<PaperState
			homeHref={buildEnv.NEXT_PUBLIC_WEB_URL}
			doodle={<KeyDoodle />}
			title="Who's watching?"
			lede="Sign in if you work at CIRQLE, or tell the owner your name to watch as a guest."
		>
			{asGuest ? (
				<form
					className={styles.form}
					onSubmit={(event) => {
						event.preventDefault();
						if (!busy && complete) submit.mutate();
					}}
				>
					<input
						className={styles.input}
						aria-label="First name"
						placeholder="First name"
						autoComplete="given-name"
						required
						value={firstName}
						onChange={(event) => setFirstName(event.target.value)}
						// biome-ignore lint/a11y/noAutofocus: the name is the only thing to do on this step
						autoFocus
					/>
					<input
						className={styles.input}
						aria-label="Last name"
						placeholder="Last name"
						autoComplete="family-name"
						required
						value={lastName}
						onChange={(event) => setLastName(event.target.value)}
					/>
					<button
						type="submit"
						className={styles.cta}
						disabled={busy || !complete}
					>
						{busy ? "Opening…" : "Watch video"}
					</button>
					{submit.isError && (
						<p className={styles.error} role="alert">
							{submit.error.message}
						</p>
					)}
				</form>
			) : (
				<PaperActions>
					<button
						type="button"
						className={styles.cta}
						onClick={() => signIn("oidc", { callbackUrl: `/s/${videoId}` })}
					>
						I'm a CIRQLE employee — Sign in with SSO
					</button>
					<button
						type="button"
						className={`${styles.cta} ${styles.ghost}`}
						onClick={() => setAsGuest(true)}
					>
						I'm a guest — enter your name
					</button>
				</PaperActions>
			)}
		</PaperState>
	);
}

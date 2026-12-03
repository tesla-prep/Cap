"use server";

import { getCurrentUser } from "@cap/database/auth/session";
import { serverEnv } from "@cap/env";
import { isEmailAllowedByRestriction } from "@cap/utils";

export type StaffMember = { name: string; email: string };

type KeycloakUser = {
	email?: string;
	firstName?: string;
	lastName?: string;
};

const CACHE_TTL_MS = 5 * 60 * 1000;
const PAGE_SIZE = 100;

let cached: { expiresAt: number; staff: StaffMember[] } | null = null;

async function loadStaff(): Promise<StaffMember[]> {
	const env = serverEnv();
	const issuer = env.OIDC_ISSUER?.replace(/\/+$/, "");
	const domains = env.CAP_ALLOWED_SIGNUP_DOMAINS?.trim();
	if (!issuer || !env.OIDC_CLIENT_ID || !env.OIDC_CLIENT_SECRET || !domains)
		return [];

	const tokenResponse = await fetch(`${issuer}/protocol/openid-connect/token`, {
		method: "POST",
		body: new URLSearchParams({
			grant_type: "client_credentials",
			client_id: env.OIDC_CLIENT_ID,
			client_secret: env.OIDC_CLIENT_SECRET,
		}),
	});
	if (!tokenResponse.ok)
		throw new Error(`Token request failed: ${tokenResponse.status}`);
	const { access_token } = (await tokenResponse.json()) as {
		access_token: string;
	};

	const usersUrl = `${issuer.replace("/realms/", "/admin/realms/")}/users`;
	const staff: StaffMember[] = [];
	for (let first = 0; ; first += PAGE_SIZE) {
		const response = await fetch(
			`${usersUrl}?briefRepresentation=true&enabled=true&first=${first}&max=${PAGE_SIZE}`,
			{ headers: { Authorization: `Bearer ${access_token}` } },
		);
		if (!response.ok)
			throw new Error(`Users request failed: ${response.status}`);
		const page = (await response.json()) as KeycloakUser[];
		for (const user of page) {
			const email = user.email?.trim().toLowerCase();
			if (!email || !isEmailAllowedByRestriction(email, domains)) continue;
			const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
			staff.push({ name: name || email, email });
		}
		if (page.length < PAGE_SIZE) break;
	}

	return staff.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getStaffDirectory(): Promise<StaffMember[]> {
	const user = await getCurrentUser();
	const domains = serverEnv().CAP_ALLOWED_SIGNUP_DOMAINS?.trim();
	if (!user || !domains || !isEmailAllowedByRestriction(user.email, domains))
		return [];
	if (cached && cached.expiresAt > Date.now()) return cached.staff;

	try {
		const staff = await loadStaff();
		cached = { expiresAt: Date.now() + CACHE_TTL_MS, staff };
		return staff;
	} catch (error) {
		console.error("[staff-directory] Keycloak lookup failed:", error);
		return [];
	}
}

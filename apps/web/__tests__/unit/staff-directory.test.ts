import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({
	user: vi.fn(),
	env: {} as Record<string, string | undefined>,
}));

vi.mock("@cap/database/auth/session", () => ({
	getCurrentUser: fixtures.user,
}));
vi.mock("@cap/env", () => ({ serverEnv: () => fixtures.env }));
vi.mock("@cap/utils", async () => await import("@cap/utils/helpers"));

const issuer = "https://id.test/realms/Staff";

const keycloakUsers = [
	{ firstName: "Zoe", lastName: "Young", email: "zoe@staff.test" },
	{ firstName: "Outside", lastName: "Person", email: "someone@gmail.com" },
	{ firstName: "Anna", lastName: "Petrova", email: "Anna@Staff.test" },
	{ email: "noname@staff.test" },
	{ firstName: "No", lastName: "Email" },
];

async function loadDirectory() {
	vi.resetModules();
	const { getStaffDirectory } = await import(
		"@/actions/videos/staff-directory"
	);
	return getStaffDirectory();
}

describe("getStaffDirectory", () => {
	const fetchMock = vi.fn();

	beforeEach(() => {
		fixtures.user.mockResolvedValue({ id: "user-1", email: "me@staff.test" });
		fixtures.env = {
			OIDC_ISSUER: issuer,
			OIDC_CLIENT_ID: "cap",
			OIDC_CLIENT_SECRET: "secret",
			CAP_ALLOWED_SIGNUP_DOMAINS: "staff.test",
		};
		fetchMock.mockReset().mockImplementation(async (url: string) => {
			if (url === `${issuer}/protocol/openid-connect/token`)
				return Response.json({ access_token: "token" });
			const first = Number(new URL(url).searchParams.get("first"));
			const page = first === 0 ? [...keycloakUsers, ...Array(95).fill({})] : [];
			return Response.json(page);
		});
		vi.stubGlobal("fetch", fetchMock);
	});

	afterEach(() => vi.unstubAllGlobals());

	it("keeps allowed domains, sorts by name and reads every page", async () => {
		expect(await loadDirectory()).toEqual([
			{ name: "Anna Petrova", email: "anna@staff.test" },
			{ name: "noname@staff.test", email: "noname@staff.test" },
			{ name: "Zoe Young", email: "zoe@staff.test" },
		]);
		expect(fetchMock).toHaveBeenCalledWith(
			"https://id.test/admin/realms/Staff/users?briefRepresentation=true&enabled=true&first=100&max=100",
			{ headers: { Authorization: "Bearer token" } },
		);
	});

	it("returns an empty list without Keycloak settings", async () => {
		fixtures.env = { CAP_ALLOWED_SIGNUP_DOMAINS: "staff.test" };

		expect(await loadDirectory()).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("returns an empty list without allowed domains", async () => {
		fixtures.env.CAP_ALLOWED_SIGNUP_DOMAINS = undefined;

		expect(await loadDirectory()).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("returns an empty list when Keycloak fails", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 403 }));
		vi.spyOn(console, "error").mockImplementation(() => {});

		expect(await loadDirectory()).toEqual([]);
	});

	it("returns nothing to callers outside the allowed domains", async () => {
		fixtures.user.mockResolvedValue({
			id: "user-2",
			email: "someone@gmail.com",
		});

		expect(await loadDirectory()).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("returns nothing to signed-out callers", async () => {
		fixtures.user.mockResolvedValue(null);

		expect(await loadDirectory()).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

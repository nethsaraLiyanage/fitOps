import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiFetch, onUnauthorized } from "./api-client";

const respond = (status: number) =>
  vi.fn(async () => new Response(JSON.stringify({ error: { message: "nope" } }), { status, headers: { "content-type": "application/json" } }));

describe("apiFetch session handling", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("announces a 401 on an authenticated request so the app can sign out", async () => {
    window.localStorage.setItem("fitops.token", "expired");
    vi.stubGlobal("fetch", respond(401));
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);

    await expect(apiFetch("/members")).rejects.toBeInstanceOf(ApiError);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("treats a 401 without a token (a failed login) as an ordinary error", async () => {
    vi.stubGlobal("fetch", respond(401));
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);

    await expect(apiFetch("/auth/login", { method: "POST", body: {} })).rejects.toMatchObject({ status: 401 });
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("doesn't sign out on other errors", async () => {
    window.localStorage.setItem("fitops.token", "valid");
    vi.stubGlobal("fetch", respond(403));
    const listener = vi.fn();
    const unsubscribe = onUnauthorized(listener);

    await expect(apiFetch("/settings/gym", { method: "PATCH", body: {} })).rejects.toMatchObject({ status: 403 });
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});

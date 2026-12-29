/**
 * The single-flight refresh contract — the regression wall for the session
 * reliability work. Concurrent 401s must share exactly one refresh round-
 * trip: the backend rotates single-use tokens, so parallel refreshes would
 * revoke each other and eject the user mid-session.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { listDocuments, getDocument } from "./api";

describe("auth-aware api client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("retries once after a single shared refresh when calls expire together", async () => {
    let refreshCalls = 0;
    let expiredOnce = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/auth/refresh")) {
          refreshCalls += 1;
          expiredOnce = false; // rotation re-mints the access cookie
          return new Response(JSON.stringify({ user: { id: "1" } }), { status: 200 });
        }
        if (expiredOnce) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
        if (url.endsWith("/documents")) {
          return new Response(JSON.stringify({ documents: [] }), { status: 200 });
        }
        return new Response(JSON.stringify({ document: { id: "x" } }), { status: 200 });
      }),
    );

    // six concurrent calls, all hitting an expired access cookie
    const settled = await Promise.all([
      listDocuments(), listDocuments(), getDocument("a"),
      getDocument("b"), listDocuments(), getDocument("c"),
    ]);
    expect(settled).toHaveLength(6);
    // one refresh round-trip total — not six
    expect(refreshCalls).toBe(1);
  });

  it("a dead refresh token surfaces as failure rather than infinite retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 })),
    );
    await expect(listDocuments()).rejects.toThrow();
  });
});

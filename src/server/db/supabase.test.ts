import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ authorization: "Bearer token" }),
  cookies: async () => ({ getAll: () => [], set: () => {} }),
}));
vi.mock("@/lib/env", () => ({ env: { supabaseUrl: "http://127.0.0.1:9", supabaseAnonKey: "anon" } }));
vi.mock("@/server/env", () => ({ serverEnv: { supabaseServiceRoleKey: "service" } }));

import { createAdminClient, createPublicClient, createUserClient } from "./supabase";

afterEach(() => vi.restoreAllMocks());

/** auth-js starts its refresh timer a moment after the client is made. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("server Supabase clients", () => {
  it.each([
    ["public", createPublicClient],
    ["admin", createAdminClient],
    ["user (Bearer)", createUserClient],
  ])("%s client leaves no timer running", async (_name, create) => {
    const setInterval = vi.spyOn(globalThis, "setInterval");
    await create();
    await settled();
    expect(setInterval).not.toHaveBeenCalled();
  });
});

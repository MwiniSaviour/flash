import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({
  currentClerkIdentity: async () => ({
    id: "user-1",
    name: "Ama Mensah",
    email: "ama@example.com",
    avatarUrl: "/ama.jpg",
  }),
}));

import type { AdminClient } from "@/lib/supabase/admin";

import { ensureProfile } from "./profile";

const profileRow = {
  id: "user-1",
  name: "Ama Mensah",
  email: "ama@example.com",
  avatar_src: "/ama.jpg",
  avatar_alt: "Portrait of Ama Mensah",
  member_since: "December 2026",
  notifications_enabled: true,
};

describe("ensureProfile", () => {
  it("returns the existing row when a concurrent request created it first", async () => {
    let selects = 0;
    const client = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => {
              selects += 1;
              return selects === 1
                ? { data: null, error: null }
                : { data: profileRow, error: null };
            },
          }),
        }),
        insert: () => ({
          select: () => ({
            single: async () => ({
              data: null,
              error: { code: "23505", message: "duplicate key value violates unique constraint" },
            }),
          }),
        }),
      }),
    } as unknown as AdminClient;

    await expect(ensureProfile(client, "user-1")).resolves.toEqual(profileRow);
  });

  it("rethrows unrelated insert failures", async () => {
    const insertError = { code: "08006", message: "connection failure" };
    const client = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
        insert: () => ({
          select: () => ({
            single: async () => ({ data: null, error: insertError }),
          }),
        }),
      }),
    } as unknown as AdminClient;

    await expect(ensureProfile(client, "user-1")).rejects.toEqual(insertError);
  });
});

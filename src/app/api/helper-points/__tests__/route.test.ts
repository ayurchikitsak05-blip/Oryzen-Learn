import { beforeEach, describe, expect, it, vi } from "vitest";

let rpcError: { message: string } | null = null;
const rpcCalls: Array<[string, unknown]> = [];

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "student-a" } } }) } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: unknown) => {
      rpcCalls.push([name, args]);
      if (name === "helper_points_balance") return { data: 95, error: null };
      return rpcError ? { data: null, error: rpcError } : { data: "2027-01-05T00:00:00Z", error: null };
    },
    from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [{ delta: 20, reason: "note_shared", created_at: "2026-12-05" }], error: null }) }) }) }) }),
  }),
}));

import { GET, POST } from "../route";

const post = (body: unknown) => POST(new Request("http://localhost/api/helper-points", { method: "POST", body: JSON.stringify(body) }) as never);

describe("helper points", () => {
  beforeEach(() => {
    rpcError = null;
    rpcCalls.length = 0;
  });

  it("shows the balance and recent points", async () => {
    expect(await (await GET()).json()).toEqual({ balance: 95, recent: [{ delta: 20, reason: "note_shared", createdAt: "2026-12-05" }] });
  });

  it("spends points only on 7 or 30 days, in the database", async () => {
    expect((await post({ days: 3 })).status).toBe(400);
    const ok = await post({ days: 7 });
    expect(await ok.json()).toEqual({ proUntil: "2027-01-05T00:00:00Z", days: 7 });
    expect(rpcCalls.at(-1)).toEqual(["redeem_helper_points", { p_user_id: "student-a", p_days: 7 }]);
  });

  it("explains why points can't be spent", async () => {
    rpcError = { message: "not_enough_points" };
    const response = await post({ days: 30 });
    expect(response.status).toBe(409);
    expect((await response.json()).error).toMatch(/enough points/);
  });
});

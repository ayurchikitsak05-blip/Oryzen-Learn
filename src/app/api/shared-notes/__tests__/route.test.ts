import { beforeEach, describe, expect, it, vi } from "vitest";

let user: { id: string } | null = { id: "student-a" };
const inserted: unknown[] = [];
let rows: unknown[] = [];

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }),
}));

function query(result: unknown) {
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "eq", "gte", "order", "limit", "delete"]) chain[name] = () => chain;
  chain.maybeSingle = async () => ({ data: null });
  chain.then = (resolve: (value: unknown) => void) => resolve(result);
  return chain;
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      ...query({ data: rows, error: null, count: 0 }),
      insert: (row: unknown) => {
        inserted.push(row);
        return { select: () => ({ single: async () => ({ data: { id: "note-1" }, error: null }) }) };
      },
    }),
    rpc: async () => ({ data: true, error: null }),
  }),
}));

import { GET, POST } from "../route";

const HASH = "a".repeat(64);
const post = (body: unknown) => POST(new Request("http://localhost/api/shared-notes", { method: "POST", body: JSON.stringify(body) }) as never);
const get = (hash: string) => {
  const request = new Request(`http://localhost/api/shared-notes?hash=${hash}`) as never as { nextUrl: URL };
  (request as { nextUrl: URL }).nextUrl = new URL(`http://localhost/api/shared-notes?hash=${hash}`);
  return GET(request as never);
};

describe("shared notes API", () => {
  beforeEach(() => {
    user = { id: "student-a" };
    inserted.length = 0;
    rows = [];
  });

  it("needs a signed-in student and a real book fingerprint", async () => {
    user = null;
    expect((await get(HASH)).status).toBe(401);
    user = { id: "student-a" };
    expect((await get("nope")).status).toBe(400);
  });

  it("returns notes without who wrote them, except a 'mine' flag", async () => {
    rows = [{ id: "n1", book_title: "Physics", scope_label: "Work", page_from: 1, page_to: 4, kind: "story", title: "Work story", body: "x".repeat(30), author_name: "Riya", author_id: "student-b", helpful_count: 2, view_count: 5, created_at: "2026-12-05" }];
    const data = await (await get(HASH)).json();
    expect(data.notes[0]).toMatchObject({ id: "n1", authorName: "Riya", mine: false, helpful: 2 });
    expect(JSON.stringify(data)).not.toContain("student-b");
  });

  it("shares a note with a safe nickname, and refuses bad input", async () => {
    const ok = await post({ action: "share", fileHash: HASH, bookTitle: "Physics", scopeLabel: "Work", pageFrom: 1, pageTo: 4, kind: "high_yield_revision", title: "Work notes", body: "Work is force times distance, measured in joules.", authorName: "me@mail.com" });
    expect(await ok.json()).toEqual({ id: "note-1", shared: true, points: 0 });
    expect(inserted[0]).toMatchObject({ author_id: "student-a", author_name: "A student", file_hash: HASH });
    expect((await post({ action: "share", fileHash: HASH, kind: "test_me", title: "x", body: "short" })).status).toBe(400);
  });
});

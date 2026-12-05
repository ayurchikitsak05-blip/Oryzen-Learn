import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** "Report a mistake" (owner, 5 Dec 2026). Stored for the team; students can't read reports. */
const KINDS = new Set(["fact", "bug", "idea"]);
const MAX_PER_DAY = 20;

export async function POST(request: NextRequest) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Reports aren't switched on here yet." }, { status: 503 });
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const userId = data.user?.id ?? null;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const kind = String(body.kind ?? "");
  const message = String(body.message ?? "").trim().slice(0, 2000);
  // Only the path is kept, never query details that could carry personal data.
  const page = String(body.page ?? "").split("?")[0].slice(0, 300);
  if (!KINDS.has(kind) || message.length < 5) {
    return NextResponse.json({ error: "Please describe the problem in a few words." }, { status: 400 });
  }
  if (userId) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("feedback_reports")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= MAX_PER_DAY) {
      return NextResponse.json({ error: "Thanks! You've sent a lot of reports today; we'll go through them." }, { status: 429 });
    }
  }
  const { error } = await admin.from("feedback_reports").insert({ user_id: userId, kind, message, page });
  if (error) return NextResponse.json({ error: "The report couldn't be saved." }, { status: 503 });
  return NextResponse.json({ saved: true });
}

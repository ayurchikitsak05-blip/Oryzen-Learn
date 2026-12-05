import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { REDEEM_OPTIONS } from "@/lib/shared-notes/points";

/** Helper points (owner, 5 Dec 2026): balance, recent activity, and spending on Pro days. */
async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return data.user;
}

export async function GET() {
  const user = await signedIn();
  if (!user) return NextResponse.json({ error: "Sign in to see your points." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Points aren't switched on here yet." }, { status: 503 });
  const [balance, recent] = await Promise.all([
    admin.rpc("helper_points_balance", { p_user_id: user.id }),
    admin
      .from("helper_points_ledger")
      .select("delta, reason, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (balance.error || recent.error) {
    return NextResponse.json({ error: "Points aren't switched on here yet." }, { status: 503 });
  }
  return NextResponse.json({
    balance: Number(balance.data ?? 0),
    recent: (recent.data ?? []).map((row: { delta: number; reason: string; created_at: string }) => ({
      delta: row.delta,
      reason: row.reason,
      createdAt: row.created_at,
    })),
  });
}

const FRIENDLY: Record<string, string> = {
  not_enough_points: "You don't have enough points for that yet.",
  sponsored: "Your class already gives you full access, so keep your points for later.",
  unlimited: "Your account already has Pro with no end date.",
};

export async function POST(request: NextRequest) {
  const user = await signedIn();
  if (!user) return NextResponse.json({ error: "Sign in to use your points." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Points aren't switched on here yet." }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { days?: unknown };
  const option = REDEEM_OPTIONS.find((item) => item.days === Number(body.days));
  if (!option) return NextResponse.json({ error: "Choose 7 or 30 days." }, { status: 400 });
  const { data, error } = await admin.rpc("redeem_helper_points", { p_user_id: user.id, p_days: option.days });
  if (error) {
    const key = Object.keys(FRIENDLY).find((name) => error.message.includes(name));
    return NextResponse.json({ error: key ? FRIENDLY[key] : "That didn't go through. Try again." }, { status: key ? 409 : 500 });
  }
  return NextResponse.json({ proUntil: data as string, days: option.days });
}

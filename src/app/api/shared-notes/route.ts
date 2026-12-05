import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  FILE_HASH_RE,
  MAX_SHARES_PER_DAY,
  cleanAuthorName,
  isSharedKind,
  type SharedBookNote,
} from "@/lib/shared-notes/types";

/**
 * Shared notes for the same book (owner, 5 Dec 2026). Only the server touches the table, so
 * students see notes for a book only when they have the same file, and never who shared them
 * beyond the nickname the author chose.
 */
async function signedInUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return data.user;
}

const notReady = () =>
  NextResponse.json({ error: "Shared notes aren't switched on here yet." }, { status: 503 });

type Row = {
  id: string;
  book_title: string;
  scope_label: string;
  page_from: number;
  page_to: number;
  kind: SharedBookNote["kind"];
  title: string;
  body: string;
  author_name: string;
  author_id: string;
  helpful_count: number;
  view_count: number;
  created_at: string;
};

export async function GET(request: NextRequest) {
  const user = await signedInUser();
  if (!user) return NextResponse.json({ error: "Sign in to see shared notes." }, { status: 401 });
  const hash = (request.nextUrl.searchParams.get("hash") ?? "").toLowerCase();
  if (!FILE_HASH_RE.test(hash)) return NextResponse.json({ error: "Unknown book." }, { status: 400 });
  const admin = createAdminClient();
  if (!admin) return notReady();
  const { data, error } = await admin
    .from("shared_book_notes")
    .select("id, book_title, scope_label, page_from, page_to, kind, title, body, author_name, author_id, helpful_count, view_count, created_at")
    .eq("file_hash", hash)
    .eq("status", "published")
    .order("page_from", { ascending: true })
    .order("helpful_count", { ascending: false })
    .limit(300);
  if (error) {
    if (/shared_book_notes|does not exist|schema cache/i.test(error.message)) return notReady();
    return NextResponse.json({ error: "Shared notes couldn't be loaded." }, { status: 500 });
  }
  const notes: SharedBookNote[] = ((data ?? []) as Row[]).map((row) => ({
    id: row.id,
    bookTitle: row.book_title,
    scopeLabel: row.scope_label,
    pageFrom: row.page_from,
    pageTo: row.page_to,
    kind: row.kind,
    title: row.title,
    body: row.body,
    authorName: row.author_name,
    helpful: row.helpful_count,
    views: row.view_count,
    createdAt: row.created_at,
    mine: row.author_id === user.id,
  }));
  return NextResponse.json({ notes });
}

export async function POST(request: NextRequest) {
  const user = await signedInUser();
  if (!user) return NextResponse.json({ error: "Sign in to share notes." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return notReady();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.action === "react") {
    const noteId = typeof body.noteId === "string" ? body.noteId : "";
    const reaction = body.reaction;
    if (!/^[0-9a-f-]{36}$/i.test(noteId) || !["helpful", "report", "view"].includes(String(reaction))) {
      return NextResponse.json({ error: "Unknown note." }, { status: 400 });
    }
    const { data, error } = await admin.rpc("react_shared_book_note", {
      p_note_id: noteId,
      p_user_id: user.id,
      p_reaction: reaction,
    });
    if (error) return NextResponse.json({ error: "That didn't go through. Try again." }, { status: 500 });
    return NextResponse.json({ counted: Boolean(data) });
  }

  if (body.action === "delete") {
    const noteId = typeof body.noteId === "string" ? body.noteId : "";
    const { error } = await admin.from("shared_book_notes").delete().eq("id", noteId).eq("author_id", user.id);
    if (error) return NextResponse.json({ error: "The note couldn't be removed." }, { status: 500 });
    return NextResponse.json({ removed: true });
  }

  if (body.action !== "share") return NextResponse.json({ error: "Unknown action." }, { status: 400 });

  const fileHash = String(body.fileHash ?? "").toLowerCase();
  const pageFrom = Math.floor(Number(body.pageFrom));
  const pageTo = Math.floor(Number(body.pageTo));
  const title = String(body.title ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const text = String(body.body ?? "").trim().slice(0, 20000);
  const scopeLabel = String(body.scopeLabel ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  const bookTitle = String(body.bookTitle ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (
    !FILE_HASH_RE.test(fileHash) ||
    !isSharedKind(body.kind) ||
    !(pageFrom >= 1) ||
    !(pageTo >= pageFrom) ||
    !title ||
    text.length < 20 ||
    !scopeLabel ||
    !bookTitle
  ) {
    return NextResponse.json({ error: "This note can't be shared." }, { status: 400 });
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await admin
    .from("shared_book_notes")
    .select("id", { count: "exact", head: true })
    .eq("author_id", user.id)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_SHARES_PER_DAY) {
    return NextResponse.json({ error: `You can share up to ${MAX_SHARES_PER_DAY} notes a day.` }, { status: 429 });
  }

  // Sharing the same thing twice keeps one copy.
  const existing = await admin
    .from("shared_book_notes")
    .select("id")
    .eq("author_id", user.id)
    .eq("file_hash", fileHash)
    .eq("kind", body.kind)
    .eq("page_from", pageFrom)
    .eq("page_to", pageTo)
    .eq("title", title)
    .maybeSingle();
  if (existing.data?.id) return NextResponse.json({ id: existing.data.id, shared: true, points: 0 });

  const { data, error } = await admin
    .from("shared_book_notes")
    .insert({
      file_hash: fileHash,
      book_title: bookTitle,
      scope_label: scopeLabel,
      page_from: pageFrom,
      page_to: pageTo,
      kind: body.kind,
      title,
      body: text,
      author_id: user.id,
      author_name: cleanAuthorName(body.authorName),
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error && /shared_book_notes|does not exist|schema cache/i.test(error.message)) return notReady();
    return NextResponse.json({ error: "The note couldn't be shared." }, { status: 500 });
  }
  // A student's own notes earn helper points (5 Dec 2026); the database applies the daily limit.
  let points = 0;
  if (body.kind === "note") {
    const award = await admin.rpc("award_note_shared", { p_note_id: data.id });
    if (!award.error && award.data === true) points = 20;
  }
  return NextResponse.json({ id: data.id, shared: true, points });
}

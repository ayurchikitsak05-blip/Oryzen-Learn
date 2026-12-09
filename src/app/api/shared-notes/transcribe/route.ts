import { NextResponse, type NextRequest } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasUsableGeminiKey } from "@/lib/ai/gemini-structured";
import { aiTestingUnlimited } from "@/lib/ai/daily-allowance";

/**
 * Handwritten notes → typed notes (owner, 5 Dec 2026). The student's photos or scanned pages
 * are typed out by the AI once, in the student's own words, so they can be shared. Limited to
 * 10 pages a day per student; photos are never stored.
 */
export const maxDuration = 60;
const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 1_500_000;
const PAGES_PER_DAY = 10;

const PROMPT = `These are photos of a student's own study notes, often handwritten.
Type them out as clean Markdown, page by page, in the student's own words.
- Keep their headings, lists, arrows, mnemonics and tables (use Markdown tables).
- Fix only obvious spelling slips. Do not add facts, explanations or anything that isn't written.
- Describe a drawn diagram in one short line in italics, e.g. *Diagram: heart with four chambers labelled*.
- Write [unclear] for words you can't read.
Reply with the Markdown only.`;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const user = data.user;
  if (!user) return NextResponse.json({ error: "Sign in to upload your notes." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin || !hasUsableGeminiKey()) {
    return NextResponse.json({ error: "Typing out handwritten notes isn't switched on here yet." }, { status: 503 });
  }
  const body = (await request.json().catch(() => ({}))) as { images?: Array<{ mimeType?: string; data?: string }> };
  const images = (body.images ?? []).filter(
    (image) => image.mimeType === "image/jpeg" && typeof image.data === "string" && image.data.length > 100
  );
  if (images.length === 0 || images.length > MAX_IMAGES) {
    return NextResponse.json({ error: `Add 1 to ${MAX_IMAGES} pages at a time.` }, { status: 400 });
  }
  if (images.some((image) => (image.data!.length * 3) / 4 > MAX_IMAGE_BYTES)) {
    return NextResponse.json({ error: "One of the photos is too large. Try a smaller photo." }, { status: 400 });
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: rows, error: logError } = await admin
    .from("note_transcription_log")
    .select("pages")
    .eq("user_id", user.id)
    .gte("created_at", since);
  if (logError) return NextResponse.json({ error: "Typing out notes isn't switched on here yet." }, { status: 503 });
  const used = (rows ?? []).reduce((sum: number, row: { pages: number }) => sum + row.pages, 0);
  // Unlimited while testing on the Preview site; Production keeps 10 pages a day.
  const pagesPerDay = aiTestingUnlimited() ? 1000 : PAGES_PER_DAY;
  if (used + images.length > pagesPerDay) {
    return NextResponse.json(
      { error: `You can type out ${pagesPerDay} handwritten pages a day (${Math.max(0, pagesPerDay - used)} left today). You can also type or paste notes.` },
      { status: 429 }
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: PROMPT }, ...images.map((image) => ({ inlineData: { mimeType: "image/jpeg", data: image.data! } }))],
        },
      ],
      config: { temperature: 0.1 },
    });
    const markdown = (response.text ?? "").replace(/^```(?:markdown)?\s*|\s*```$/g, "").trim();
    if (markdown.length < 10) {
      return NextResponse.json({ error: "No writing could be read in these photos. Try clearer, brighter photos." }, { status: 422 });
    }
    await admin.from("note_transcription_log").insert({ user_id: user.id, pages: images.length });
    return NextResponse.json({ markdown: markdown.slice(0, 20000) });
  } catch {
    return NextResponse.json({ error: "The notes couldn't be typed out just now. Try again in a minute." }, { status: 502 });
  }
}

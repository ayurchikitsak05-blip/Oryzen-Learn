/**
 * Getting a student's own notes ready to share (owner, 5 Dec 2026): photos are shrunk before
 * upload; a PDF with real text is read directly (free); a scanned PDF becomes page images
 * that the server types out. Browser only.
 */
export interface NoteImage {
  mimeType: "image/jpeg";
  /** Base64, without the data: prefix. */
  data: string;
}

export const MAX_NOTE_PAGES = 5;
const MAX_SIDE = 1600;

function canvasToImage(canvas: HTMLCanvasElement): NoteImage {
  const url = canvas.toDataURL("image/jpeg", 0.8);
  return { mimeType: "image/jpeg", data: url.slice(url.indexOf(",") + 1) };
}

export async function photoToImage(file: File): Promise<NoteImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvasToImage(canvas);
}

/** Text of a typed PDF, or page images of a scanned or handwritten one. */
export async function readNotesPdf(file: File): Promise<{ text: string } | { images: NoteImage[] }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { ensurePdfWorkerConfigured } = await import("@/lib/reader/pdf-worker");
  await ensurePdfWorkerConfigured();
  const pdfjs = await import("pdfjs-dist");
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const pages = Math.min(doc.numPages, MAX_NOTE_PAGES);
  const texts: string[] = [];
  for (let number = 1; number <= pages; number += 1) {
    const page = await doc.getPage(number);
    const content = await page.getTextContent();
    texts.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
  }
  const text = texts.join("\n\n").replace(/[ \t]+/g, " ").trim();
  if (text.length >= pages * 150) return { text };
  const images: NoteImage[] = [];
  for (let number = 1; number <= pages; number += 1) {
    const page = await doc.getPage(number);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2, MAX_SIDE / Math.max(base.width, base.height)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext("2d");
    if (!context) continue;
    await page.render({ canvasContext: context, viewport, canvas } as Parameters<typeof page.render>[0]).promise;
    images.push(canvasToImage(canvas));
  }
  return { images };
}

"use client";

import React, { useRef, useState } from "react";
import { Camera, FileText, Keyboard, Sparkles } from "lucide-react";
import { StudyMarkdown } from "@/components/reader/StudyMarkdown";
import { ui } from "@/components/ui/classes";
import { MAX_NOTE_PAGES, photoToImage, readNotesPdf, type NoteImage } from "@/lib/shared-notes/note-images";
import { POINTS_FOR_OWN_NOTES, POINTS_PER_HELPFUL } from "@/lib/shared-notes/points";

export interface NotePart {
  label: string;
  from: number;
  to: number;
}

type Mode = "photos" | "type";

/**
 * "Add my own notes" (owner, 5 Dec 2026). A student shares their own notes for a chapter of
 * this book. Handwritten pages (photos or a scanned PDF) are typed out first, and the student
 * checks the typed version before sharing. Sharing earns helper points.
 */
export function OwnNotesUpload({
  fileHash,
  bookTitle,
  parts,
  onShared,
  onCancel,
}: {
  fileHash: string;
  bookTitle: string;
  parts: NotePart[];
  onShared: (points: number) => void;
  onCancel: () => void;
}) {
  const [partIndex, setPartIndex] = useState(0);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<Mode>("photos");
  const [text, setText] = useState("");
  const [nickname, setNickname] = useState(() => {
    try {
      return window.localStorage.getItem("oryzen_share_nickname_v1") ?? "";
    } catch {
      return "";
    }
  });
  const [busy, setBusy] = useState<"" | "reading" | "typing" | "sharing">("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const part = parts[partIndex] ?? parts[0];

  const typeOut = async (images: NoteImage[]) => {
    setBusy("typing");
    const response = await fetch("/api/shared-notes/transcribe", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images }),
    }).catch(() => null);
    const data = (await response?.json().catch(() => ({}))) as { markdown?: string; error?: string } | undefined;
    setBusy("");
    if (!response?.ok || !data?.markdown) {
      setError(data?.error ?? "The notes couldn't be typed out. Try again, or type them instead.");
      return;
    }
    setText((current) => (current.trim() ? `${current.trim()}\n\n${data.markdown}` : data.markdown!));
    setMode("type");
    setPreview(true);
  };

  const pick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError("");
    setBusy("reading");
    try {
      const list = [...files];
      const pdf = list.find((file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name));
      if (pdf) {
        const result = await readNotesPdf(pdf);
        if ("text" in result) {
          // A typed PDF: its text is used directly, no AI needed.
          setText(result.text);
          setMode("type");
          setBusy("");
          return;
        }
        await typeOut(result.images);
        return;
      }
      const photos = list.filter((file) => file.type.startsWith("image/")).slice(0, MAX_NOTE_PAGES);
      if (photos.length === 0) {
        setBusy("");
        setError("Choose photos (JPG or PNG) or a PDF of your notes.");
        return;
      }
      const images = await Promise.all(photos.map(photoToImage));
      await typeOut(images);
    } catch {
      setBusy("");
      setError("That file couldn't be read. Try photos or another PDF.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const share = async () => {
    if (!part) return;
    setBusy("sharing");
    setError("");
    try {
      window.localStorage.setItem("oryzen_share_nickname_v1", nickname.trim());
    } catch {
      // Private mode: the nickname just isn't remembered.
    }
    const response = await fetch("/api/shared-notes", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "share",
        kind: "note",
        fileHash,
        bookTitle,
        scopeLabel: part.label,
        pageFrom: part.from,
        pageTo: part.to,
        title: title.trim() || `My notes: ${part.label}`,
        body: text.trim(),
        authorName: nickname,
      }),
    }).catch(() => null);
    const data = (await response?.json().catch(() => ({}))) as { points?: number; error?: string } | undefined;
    setBusy("");
    if (!response?.ok) {
      setError(data?.error ?? "Your notes couldn't be shared. Try again.");
      return;
    }
    onShared(Number(data?.points ?? 0));
  };

  const tab = (value: Mode, label: string, Icon: typeof Camera) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => setMode(value)}
      className={`inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold ${mode === value ? "bg-heading text-canvas" : "text-muted"}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" /> {label}
    </button>
  );

  return (
    <div className="space-y-3" data-testid="own-notes-upload">
      <div className="rounded-2xl bg-beige-2 p-3 text-sm text-ink">
        <p className="flex items-center gap-1.5 font-semibold text-heading">
          <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" /> Share your own notes, earn points
        </p>
        <p className="mt-1 text-xs text-muted">
          +{POINTS_FOR_OWN_NOTES} points for sharing, +{POINTS_PER_HELPFUL} each time a student finds them helpful. Spend points on free Pro days.
        </p>
      </div>
      <label className="block text-xs text-muted">
        Which part of the book?
        <select value={partIndex} onChange={(event) => setPartIndex(Number(event.target.value))} className="field-input mt-1 min-h-11 w-full text-sm" data-testid="own-notes-part">
          {parts.map((item, index) => (
            <option key={`${item.from}-${item.to}`} value={index}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs text-muted">
        Title (optional)
        <input value={title} onChange={(event) => setTitle(event.target.value.slice(0, 200))} placeholder={part ? `My notes: ${part.label}` : "My notes"} className="field-input mt-1 min-h-11 w-full text-sm" />
      </label>
      <div className="flex gap-1 rounded-2xl border border-line p-1" role="tablist" aria-label="How to add notes">
        {tab("photos", "Photos or PDF", Camera)}
        {tab("type", "Type or paste", Keyboard)}
      </div>
      {mode === "photos" ? (
        <div className="space-y-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="sr-only"
            aria-label="Photos or PDF of your notes"
            data-testid="own-notes-file"
            onChange={(event) => void pick(event.target.files)}
          />
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => fileInput.current?.click()}
            className="flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line text-sm text-heading hover:bg-beige-2 disabled:opacity-60"
            data-testid="own-notes-choose"
          >
            <FileText className="h-6 w-6 text-accent" aria-hidden="true" />
            {busy === "reading" ? "Reading your file…" : busy === "typing" ? "Typing out your handwriting…" : `Choose up to ${MAX_NOTE_PAGES} photos, or a PDF`}
            <span className="text-xs text-muted">Handwritten pages are typed out for you to check.</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={() => setPreview(false)} className={preview ? "text-muted" : "font-semibold text-heading"}>
              Edit
            </button>
            <button type="button" onClick={() => setPreview(true)} className={preview ? "font-semibold text-heading" : "text-muted"} disabled={!text.trim()}>
              Preview
            </button>
          </div>
          {preview ? (
            <div className="max-h-72 overflow-y-auto rounded-2xl border border-line p-3" data-testid="own-notes-preview">
              <StudyMarkdown markdown={text} />
            </div>
          ) : (
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, 20000))}
              placeholder="Type or paste your notes. Headings with #, lists with -."
              className={`${ui.textarea} min-h-48`}
              aria-label="Your notes"
              data-testid="own-notes-text"
            />
          )}
          <p className="text-xs text-muted">Check the typed version and fix anything that was read wrongly before sharing.</p>
        </div>
      )}
      <label className="block text-xs text-muted">
        Show me as (optional nickname)
        <input value={nickname} onChange={(event) => setNickname(event.target.value.slice(0, 40))} placeholder="A student" className="field-input mt-1 min-h-10 w-full text-sm" />
      </label>
      {error ? (
        <p className={ui.alert} role="alert" data-testid="own-notes-error">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={Boolean(busy) || text.trim().length < 40 || !part}
          onClick={() => void share()}
          className={`${ui.primary} min-h-11 flex-1 disabled:opacity-50`}
          data-testid="own-notes-share"
        >
          {busy === "sharing" ? "Sharing…" : "Share my notes"}
        </button>
        <button type="button" onClick={onCancel} className={`${ui.ghost} min-h-11`}>
          Cancel
        </button>
      </div>
      <p className="text-xs text-muted">Only students who have this same book file will see them. Share only notes you wrote yourself.</p>
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Flag, Lock, Map as MapIcon, Play, Sparkles } from "lucide-react";
import { PageTitle } from "@/components/layout/PageTitle";
import { ui } from "@/components/ui/classes";
import { Checkpoint } from "@/components/path/Checkpoint";
import { XpBadge } from "@/components/path/TodayQuests";
import { fetchSignedInUser } from "@/lib/supabase/session";
import { whenAccountVaultOpen } from "@/lib/privacy/account-vault";
import { listLocalPdfDocuments, type LocalPdfDocumentRecord } from "@/lib/reader/storage";
import { readPersistedReaderView } from "@/lib/reader/fit";
import { todayKey } from "@/lib/sprint/plan";
import {
  buildBookPath,
  checkpointQuestions,
  nextStep,
  pathPercent,
  readPath,
  unitChunks,
  writePath,
  type BookPathProgress,
  type PathUnit,
} from "@/lib/path/book-path";
import { readXp, recordXp, writeXp } from "@/lib/path/xp";

type Book = Pick<LocalPdfDocumentRecord, "id" | "title" | "fileName" | "chapters" | "chunks" | "pageCount">;

/** Book Path (5 Dec 2026): pick a book, then follow its units, lessons and checkpoints. No AI. */
export function BookPathView() {
  const router = useRouter();
  const search = useSearchParams();
  const bookId = search.get("book");
  const [userId, setUserId] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[] | null>(null);
  const [progress, setProgress] = useState<BookPathProgress>({ reached: {}, doneLessons: [], passedUnits: {} });
  const [quiz, setQuiz] = useState<{ unit: PathUnit; skip: boolean } | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const user = await fetchSignedInUser().catch(() => null);
      const id = user?.userId ?? null;
      if (id) await whenAccountVaultOpen().catch(() => false);
      const documents = await listLocalPdfDocuments().catch(() => []);
      if (cancelled) return;
      // Furthest page reached in each book, from the reader.
      const saved = readPath(id);
      const reached = { ...saved.reached };
      for (const doc of documents) {
        const view = readPersistedReaderView(doc.id, id);
        reached[doc.id] = Math.max(reached[doc.id] ?? 0, doc.lastReadPage ?? 0, view?.page ?? 0);
      }
      const next = { ...saved, reached };
      writePath(id, next);
      setUserId(id);
      setProgress(next);
      setBooks(documents.filter((doc) => doc.chunks.length > 0));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const book = useMemo(() => books?.find((item) => item.id === bookId) ?? null, [books, bookId]);
  const units = useMemo(() => (book ? buildBookPath(book, progress) : []), [book, progress]);

  // XP for lessons finished since the last visit. Lessons already done the first time a book's
  // path is opened are counted as done without XP, so nobody gets a pile of XP for old reading.
  useEffect(() => {
    if (!book || !userId || units.length === 0) return;
    const day = todayKey();
    const firstVisit = `${book.id}:seen`;
    let xp = readXp(userId);
    const doneKeys = units.flatMap((unit) => unit.lessons.filter((lesson) => lesson.done).map((lesson) => lesson.key));
    if (!xp.paid.includes(firstVisit)) {
      writeXp(userId, { ...xp, paid: [...xp.paid, firstVisit, ...doneKeys].slice(-5000) });
      return;
    }
    for (const key of doneKeys) if (!xp.paid.includes(key)) xp = recordXp(userId, day, "lesson", key);
  }, [book, units, userId]);

  const update = useCallback(
    (change: (current: BookPathProgress) => BookPathProgress) => {
      setProgress((current) => {
        const next = change(current);
        writePath(userId, next);
        return next;
      });
    },
    [userId]
  );

  if (books === null) {
    return <p className="text-sm text-muted">Opening your books…</p>;
  }

  if (!book) {
    return (
      <div className="space-y-5" data-testid="book-path-list">
        <PageTitle
          icon={<MapIcon className="h-7 w-7" aria-hidden="true" />}
          kicker="Study"
          title="Book path"
          subtitle="Every book becomes a step-by-step path: short lessons, then a checkpoint for each chapter."
          aside={<XpBadge />}
        />
        {books.length === 0 ? (
          <div className={ui.empty}>
            Upload a book in <Link href="/reader?upload=1" className="font-semibold text-accent underline">Books</Link> and its path appears here.
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {books.map((item) => {
              const itemUnits = buildBookPath(item, progress);
              const percent = pathPercent(itemUnits);
              const step = nextStep(itemUnits);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/path?book=${encodeURIComponent(item.id)}`)}
                    className="card-soft lift flex w-full flex-col gap-2 p-4 text-left"
                    data-testid="book-path-book"
                  >
                    <span className="truncate font-semibold text-heading">{item.title}</span>
                    <span className="text-xs text-muted">
                      {itemUnits.length} parts · {percent}% done
                      {step ? ` · next: ${step.lesson ? step.lesson.title : `${step.unit.title} checkpoint`}` : " · complete"}
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-beige-2" aria-hidden="true">
                      <span className="block h-full bg-accent" style={{ width: `${percent}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  const step = nextStep(units);
  const percent = pathPercent(units);
  const readerHref = (page: number) => `/reader?doc=${encodeURIComponent(book.id)}&page=${page}`;

  const openQuiz = (unit: PathUnit, skip: boolean) => {
    setNotice("");
    setQuiz({ unit, skip });
  };

  return (
    <div className="space-y-5" data-testid="book-path">
      <div className="flex items-center justify-between gap-3">
        <Link href="/path" className="text-sm text-muted hover:text-heading">
          ← All book paths
        </Link>
        <XpBadge />
      </div>
      <header className="space-y-2">
        <h1 className="font-display text-2xl leading-tight text-heading">{book.title}</h1>
        <div className="flex items-center gap-3">
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-beige-2" aria-hidden="true">
            <span className="block h-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
          </span>
          <span className="text-sm font-semibold text-heading" data-testid="book-path-percent">
            {percent}%
          </span>
        </div>
      </header>

      {/* One clear next step, like VaidyaGenie's "Start the path". */}
      {step ? (
        <section className="rounded-3xl bg-heading p-5 text-canvas" data-testid="book-path-next">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-75">Your next step</p>
          <p className="mt-1 font-display text-xl" style={{ color: "var(--bg)" }} data-testid="book-path-next-title">
            {step.lesson ? `${step.unit.title}: ${step.lesson.title}` : `${step.unit.title}: checkpoint`}
          </p>
          <p className="mt-1 text-sm opacity-80">
            {step.lesson
              ? "Read these pages. The lesson ticks itself off when you reach the last page."
              : "All lessons done. Pass the checkpoint (80%) to open the next part."}
          </p>
          {step.lesson ? (
            <Link href={readerHref(step.lesson.from)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-canvas px-5 text-sm font-semibold text-heading" data-testid="book-path-start">
              <Play className="h-4 w-4" aria-hidden="true" />
              Start lesson
            </Link>
          ) : (
            <button type="button" onClick={() => openQuiz(step.unit, false)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-canvas px-5 text-sm font-semibold text-heading" data-testid="book-path-start-checkpoint">
              <Flag className="h-4 w-4" aria-hidden="true" />
              Take the checkpoint
            </button>
          )}
        </section>
      ) : (
        <section className={ui.success} data-testid="book-path-complete">
          <Sparkles className="mr-1 inline h-4 w-4" aria-hidden="true" />
          You&apos;ve completed this book&apos;s path. Keep it fresh with Revision.
        </section>
      )}
      {notice ? (
        <p className={ui.notice} role="status" data-testid="book-path-notice">
          {notice}
        </p>
      ) : null}

      <ol className="space-y-4">
        {units.map((unit) => (
          <li key={unit.key} className={`card-soft p-4 ${unit.open ? "" : "opacity-80"}`} data-testid="book-path-unit" data-open={unit.open} data-passed={unit.passed}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Part {unit.index + 1} · {unit.from === unit.to ? `page ${unit.from}` : `pages ${unit.from}–${unit.to}`}
                </p>
                <h2 className="truncate font-semibold text-heading">{unit.title}</h2>
              </div>
              {unit.passed ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-1 text-xs font-semibold text-success">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Passed
                </span>
              ) : !unit.open ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-beige-2 px-2.5 py-1 text-xs font-semibold text-muted">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Locked
                </span>
              ) : null}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {unit.lessons.map((lesson) => (
                <Link
                  key={lesson.key}
                  href={readerHref(lesson.from)}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                    lesson.done ? "border-success/30 bg-success-bg text-success" : "border-line bg-surface text-heading hover:bg-beige-2"
                  }`}
                  data-testid="book-path-lesson"
                  data-done={lesson.done}
                >
                  {lesson.done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {lesson.title}
                </Link>
              ))}
            </div>
            {!unit.passed ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {unit.open ? (
                  <button
                    type="button"
                    disabled={!unit.readyForCheckpoint}
                    onClick={() => openQuiz(unit, false)}
                    className={`${ui.secondary} min-h-10 disabled:opacity-50`}
                    data-testid="book-path-checkpoint"
                  >
                    <Flag className="h-4 w-4" aria-hidden="true" /> Checkpoint
                  </button>
                ) : null}
                {!unit.readyForCheckpoint ? (
                  <button type="button" onClick={() => openQuiz(unit, true)} className="text-xs font-semibold text-accent underline-offset-4 hover:underline" data-testid="book-path-skip">
                    Already know this? Take the skip-ahead test (85%)
                  </button>
                ) : null}
                {unit.open && !unit.readyForCheckpoint ? (
                  <button
                    type="button"
                    onClick={() => update((current) => ({ ...current, doneLessons: [...new Set([...current.doneLessons, ...unit.lessons.map((lesson) => lesson.key)])] }))}
                    className="text-xs text-muted underline-offset-4 hover:underline"
                    data-testid="book-path-mark-read"
                  >
                    I&apos;ve read these pages
                  </button>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ol>

      {quiz ? (
        <Checkpoint
          title={`${quiz.skip ? "Skip-ahead test" : "Checkpoint"}: ${quiz.unit.title}`}
          skip={quiz.skip}
          questions={checkpointQuestions(unitChunks(book, quiz.unit), 8, quiz.unit.from)}
          onClose={() => setQuiz(null)}
          onFinish={({ percent: score, passed, perfect }) => {
            const unit = quiz.unit;
            setQuiz(null);
            if (!passed) {
              setNotice(`You scored ${score}%. Read the pages again and try the checkpoint once more.`);
              return;
            }
            update((current) => ({
              ...current,
              passedUnits: { ...current.passedUnits, [unit.key]: score },
              doneLessons: [...new Set([...current.doneLessons, ...unit.lessons.map((lesson) => lesson.key)])],
            }));
            const day = todayKey();
            if (quiz.skip) {
              // Skipped lessons count as done but don't pay lesson XP.
              const xp = readXp(userId);
              writeXp(userId, { ...xp, paid: [...new Set([...xp.paid, ...unit.lessons.map((lesson) => lesson.key)])].slice(-5000) });
            }
            recordXp(userId, day, "checkpoint", `${unit.key}:checkpoint`);
            if (perfect) recordXp(userId, day, "perfect", `${unit.key}:perfect`);
            setNotice(`Passed with ${score}%! +50 XP${perfect ? " and +10 for a perfect score" : ""}.`);
          }}
        />
      ) : null}
    </div>
  );
}

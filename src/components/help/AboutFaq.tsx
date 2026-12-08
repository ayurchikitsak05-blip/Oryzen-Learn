"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { ui } from "@/components/ui/classes";
import { FAQ, searchFaq } from "@/lib/help/faq";

/** "What is Oryzen Learn?" (8 Dec 2026): every feature as a question with a plain answer. */
export function AboutFaq() {
  const [query, setQuery] = useState("");
  const groups = useMemo(() => searchFaq(FAQ, query), [query]);
  const searching = query.trim().length > 1;

  return (
    <div className="space-y-6" data-testid="about-faq">
      <header className="space-y-3">
        <p className={ui.eyebrow}>Oryzen Learn</p>
        <h1 className={`${ui.heading} text-3xl sm:text-4xl`}>What is Oryzen Learn?</h1>
        <p className="text-base leading-relaxed text-ink">
          Oryzen turns the books and lectures you already study from into a guided plan: it explains hard parts simply, makes notes and quizzes
          from your chapters, tells you what to revise each day and keeps your streak going.
        </p>
        <p className="text-sm text-muted">Tap any question to see the answer.</p>
      </header>

      <label className="relative block">
        <span className="sr-only">Search the questions</span>
        <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-muted" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search, e.g. Hindi, Anki, price, phone"
          className={`${ui.input} has-leading-icon`}
          data-testid="about-search"
        />
      </label>

      {!searching ? (
        <nav aria-label="Topics" className="flex flex-wrap gap-2">
          {FAQ.map((group) => (
            <a key={group.id} href={`#${group.id}`} className="inline-flex min-h-10 items-center rounded-full border border-line bg-surface px-3 text-sm font-semibold text-heading hover:bg-beige-2">
              {group.title}
            </a>
          ))}
        </nav>
      ) : null}

      {groups.length === 0 ? (
        <p className={ui.empty} data-testid="about-no-results">
          No question matches that. Try another word, or tap “Report a mistake” at the top to ask us.
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-20 space-y-2">
            <h2 id={`${group.id}-title`} className="text-xs font-semibold uppercase tracking-wide text-muted">
              {group.title}
            </h2>
            <div className="card-soft divide-y divide-line overflow-hidden">
              {group.items.map((item) => (
                <details key={item.id} id={`q-${item.id}`} className="group" open={searching} data-testid="about-question">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-left font-semibold text-heading [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="space-y-2 px-4 pb-4 text-sm leading-relaxed text-ink">
                    {item.a.map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                    {item.link ? (
                      <Link href={item.link.href} className="inline-flex font-semibold text-accent underline-offset-4 hover:underline">
                        {item.link.label} →
                      </Link>
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))
      )}

      <section className="rounded-3xl bg-heading p-5 text-center" style={{ color: "var(--bg)" }}>
        <p className="font-display text-xl">Ready to try it?</p>
        <p className="mt-1 text-sm opacity-80">Upload one chapter you&apos;re studying and tap “Chapter”.</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Link href="/reader?upload=1" className="inline-flex min-h-11 items-center rounded-full bg-canvas px-5 text-sm font-semibold text-heading">
            Upload a book
          </Link>
          <Link href="/auth" className="inline-flex min-h-11 items-center rounded-full border border-canvas/40 px-5 text-sm font-semibold">
            Sign in or try the demo
          </Link>
        </div>
      </section>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { ui } from "@/components/ui/classes";
import { PASS_PERCENT, SKIP_PERCENT, scorePercent, type CheckQuestion } from "@/lib/path/book-path";

/**
 * Chapter checkpoint (5 Dec 2026, after VaidyaGenie). One question at a time; each answer is
 * explained at once; questions missed come back once at the end. Pass with 80% (85% for the
 * skip-ahead test). The score counts first tries only.
 */
export function Checkpoint({
  title,
  questions,
  skip,
  onFinish,
  onClose,
}: {
  title: string;
  questions: CheckQuestion[];
  skip?: boolean;
  onFinish: (result: { percent: number; passed: boolean; perfect: boolean }) => void;
  onClose: () => void;
}) {
  const [queue, setQueue] = useState<CheckQuestion[]>(questions);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [firstTries, setFirstTries] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState(false);
  const need = skip ? SKIP_PERCENT : PASS_PERCENT;
  const question = queue[index];
  const percent = useMemo(() => scorePercent(questions.map((item) => firstTries[item.id] === true)), [firstTries, questions]);

  if (questions.length === 0) {
    return (
      <Frame title={title} onClose={onClose}>
        <p className="text-sm text-ink" data-testid="checkpoint-empty">
          This part doesn&apos;t have enough readable sentences for a quiz. You can mark it as done and move on.
        </p>
        <button type="button" className={`${ui.primary} mt-3 min-h-11 w-full`} onClick={() => onFinish({ percent: 100, passed: true, perfect: false })}>
          Mark as done
        </button>
      </Frame>
    );
  }

  if (done) {
    const passed = percent >= need;
    return (
      <Frame title={title} onClose={onClose}>
        <div className="text-center" data-testid="checkpoint-result" data-passed={passed}>
          <p className="font-display text-4xl text-heading">{percent}%</p>
          <p className="mt-1 text-sm text-ink">
            {passed
              ? skip
                ? "You already know this. The part is done and the next one is open."
                : "Checkpoint passed! The next part is open."
              : `You need ${need}% on the first try. Read the pages again, then try once more.`}
          </p>
          <button
            type="button"
            className={`${ui.primary} mt-4 min-h-11 w-full`}
            onClick={() => onFinish({ percent, passed, perfect: percent === 100 })}
            data-testid="checkpoint-finish"
          >
            {passed ? "Continue" : "Back to the path"}
          </button>
        </div>
      </Frame>
    );
  }

  const answered = picked !== null;
  const right = answered && picked === question.correct;
  const [before, after] = question.prompt.split("_____");

  const choose = (option: number) => {
    if (answered) return;
    setPicked(option);
    const correct = option === question.correct;
    if (!(question.id in firstTries)) {
      setFirstTries((current) => ({ ...current, [question.id]: correct }));
      // Missed on the first try: it comes back once at the end.
      if (!correct) setQueue((current) => [...current, question]);
    }
  };

  const next = () => {
    setPicked(null);
    if (index + 1 >= queue.length) setDone(true);
    else setIndex(index + 1);
  };

  return (
    <Frame title={title} onClose={onClose}>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-beige-2" aria-hidden="true">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round((index / queue.length) * 100)}%` }} />
      </div>
      <p className="text-xs text-muted">
        Question {index + 1} of {queue.length}
        {index >= questions.length ? " · second try" : ""} · page {question.page}
      </p>
      <p className="mt-2 text-base leading-relaxed text-heading" data-testid="checkpoint-question">
        {before}
        <span className="mx-1 inline-block min-w-12 border-b-2 border-accent text-center font-semibold">
          {answered ? question.options[question.correct] : " "}
        </span>
        {after}
      </p>
      <div className="mt-3 grid gap-2">
        {question.options.map((option, optionIndex) => {
          const state = !answered ? "idle" : optionIndex === question.correct ? "right" : optionIndex === picked ? "wrong" : "dim";
          return (
            <button
              key={`${optionIndex}-${option}`}
              type="button"
              disabled={answered}
              onClick={() => choose(optionIndex)}
              data-testid={`checkpoint-option-${optionIndex}`}
              className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-left text-sm ${
                state === "right"
                  ? "border-success bg-[var(--success-bg)] font-semibold text-success"
                  : state === "wrong"
                    ? "border-danger bg-danger-bg text-danger"
                    : state === "dim"
                      ? "border-line text-muted"
                      : "border-line bg-surface text-ink hover:bg-beige-2"
              }`}
            >
              {state === "right" ? <Check className="h-4 w-4" aria-hidden="true" /> : state === "wrong" ? <X className="h-4 w-4" aria-hidden="true" /> : null}
              {option}
            </button>
          );
        })}
      </div>
      {answered ? (
        <div className="mt-3 rounded-xl bg-beige-2 p-3 text-sm text-ink" role="status" data-testid="checkpoint-explanation">
          <p className="font-semibold text-heading">{right ? "Right!" : "Not quite."}</p>
          <p className="mt-1">From your book: “{question.explanation}”</p>
          <button type="button" className={`${ui.primary} mt-3 min-h-11 w-full`} onClick={next} data-testid="checkpoint-next">
            {index + 1 >= queue.length ? "See my score" : "Next"}
          </button>
        </div>
      ) : null}
    </Frame>
  );
}

function Frame({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-heading/30" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="checkpoint"
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="truncate font-display text-lg text-heading">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-beige-2" aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

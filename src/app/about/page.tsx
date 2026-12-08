import React from "react";
import AppChrome from "@/components/layout/AppChrome";
import { AboutFaq } from "@/components/help/AboutFaq";

export const metadata = {
  title: "What is Oryzen Learn? · Questions and answers",
  description: "Every Oryzen Learn feature explained as a simple question and answer.",
};

export default function AboutPage() {
  return (
    <AppChrome subtitle="Questions and answers" nav="marketing" maxWidthClass="max-w-2xl">
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <AboutFaq />
      </main>
    </AppChrome>
  );
}

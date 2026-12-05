"use client";

import React, { Suspense } from "react";
import AppChrome from "@/components/layout/AppChrome";
import { BookPathView } from "@/components/path/BookPathView";
import { ui } from "@/components/ui/classes";

export default function BookPathPage() {
  return (
    <AppChrome subtitle="Book path">
      <main className={ui.main}>
        <Suspense fallback={null}>
          <BookPathView />
        </Suspense>
      </main>
    </AppChrome>
  );
}

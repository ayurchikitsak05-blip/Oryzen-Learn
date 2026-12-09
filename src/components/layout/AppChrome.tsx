"use client";

import React, { useEffect, useState } from "react";
import { FocusGuard } from "@/components/sprint/FocusGuard";
import { StrictBar, useStrictSprint } from "@/components/sprint/StrictMode";
import Link from "next/link";
import { usePathname } from "next/navigation";
import OryzenLearnBrand from "@/components/brand/OryzenLearnBrand";
import { BetaReport } from "@/components/feedback/BetaReport";
import OwnerDemoBanner from "@/components/demo/OwnerDemoBanner";
import PublicDemoBanner from "@/components/demo/PublicDemoBanner";
import AppBackButton from "@/components/layout/AppBackButton";
import AppSidebar from "@/components/layout/AppSidebar";
import { StudyActivityTracker, isStudyPath } from "@/components/streak/StudyActivityTracker";
import { APP_LINKS } from "@/lib/navigation/tabs";
import { ensureAccountVault } from "@/lib/privacy/account-vault";


function isActive(pathname: string, href: string, match?: string) {
  const target = match ?? href.split("?")[0];
  if (target === "/hub") return pathname === "/hub";
  return pathname === target || pathname.startsWith(`${target}/`);
}

export default function AppChrome({
  children,
  subtitle,
  actions,
  nav = "app",
  maxWidthClass = "max-w-6xl",
  showBack = true,
  backOnPhone = true,
}: {
  children: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  nav?: "app" | "marketing";
  maxWidthClass?: string;
  /** When false, the shared Back control is omitted (page already has equivalent navigation). */
  showBack?: boolean;
  /** False on pages with their own phone bar (the reader), so Back doesn't take a row on phones. */
  backOnPhone?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const [navReady, setNavReady] = useState(false);
  const navPath = navReady ? pathname : "";
  const strict = useStrictSprint(pathname);
  // While a strict sprint runs (e.g. in the book), the app menus are replaced by the strict bar.
  const showAppNav = nav === "app" && !strict;

  useEffect(() => {
    setNavReady(true);
  }, []);

  useEffect(() => {
    if (!showAppNav) return;
    void ensureAccountVault();
  }, [showAppNav]);

  return (
    <div data-app-root className={`flex h-dvh min-h-0 flex-col overflow-hidden bg-canvas text-ink ${showAppNav ? "pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0" : strict ? "pb-[calc(3.75rem+env(safe-area-inset-bottom))]" : ""}`}>
      <StudyActivityTracker active={showAppNav && isStudyPath(navPath)} />
      <div className="flex min-h-0 min-w-0 flex-1">
      {showAppNav ? <AppSidebar pathname={navPath} /> : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header data-app-header className="sticky top-0 z-30 shrink-0 border-b border-line bg-canvas/92 backdrop-blur-md">
        <div
          className={`mx-auto flex min-h-12 w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-1 md:flex-nowrap md:px-4 lg:gap-2 lg:px-6 ${showAppNav ? "lg:justify-end" : ""} ${maxWidthClass}`}
        >
          <div className={showAppNav ? "lg:hidden" : undefined}>
            <OryzenLearnBrand subtitle={subtitle} />
          </div>
          {showAppNav ? (
            <nav className="hidden items-center md:flex lg:hidden" aria-label="Primary">
              {APP_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive(navPath, link.href) ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-1 text-[13px] lg:px-3 lg:text-sm ${
                    isActive(navPath, link.href)
                      ? "bg-selected text-heading"
                      : "text-muted hover:bg-beige-2 hover:text-heading"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          ) : null}
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1">
            {showAppNav ? <BetaReport /> : null}
            {actions}
          </div>
        </div>
      </header>
      {showAppNav ? <PublicDemoBanner /> : null}
      {showAppNav ? <OwnerDemoBanner /> : null}
      {showAppNav && showBack ? (
        <div className={`mx-auto w-full min-w-0 shrink-0 items-center px-3 pt-2 md:px-4 lg:px-6 ${backOnPhone ? "flex" : "hidden sm:flex"} ${maxWidthClass}`}>
          <AppBackButton />
        </div>
      ) : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">{children}</div>
      </div>
      </div>
      <FocusGuard />
      {strict ? <StrictBar session={strict.session} clock={strict.clock} userId={strict.userId} /> : null}
      {showAppNav ? (
        <nav
          aria-label="Primary"
          data-app-bottom-nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md transition-transform duration-200 md:hidden pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="grid grid-cols-4">
            {APP_LINKS.map((link) => {
              const Icon = link.icon;
              const active = isActive(navPath, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-xs leading-tight ${
                      active ? "font-semibold text-heading" : "text-muted"
                    }`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

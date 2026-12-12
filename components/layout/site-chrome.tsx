"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, X } from "lucide-react";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { InstallAppButton } from "@/components/pwa/install-app";

/**
 * Marketing chrome for the website routes; a compact, full-height app frame
 * (centered 480px on desktop) for the room flows.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const isApp =
    pathname.startsWith("/together") || pathname.startsWith("/r/");

  if (!isApp) {
    return (
      <>
        <AnnouncementBar />
        <SiteHeader />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
      </>
    );
  }

  const isRoom = pathname.startsWith("/r/");
  const backHref = isRoom ? "/together" : "/";

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-paper">
      <header className="relative flex min-h-14 shrink-0 items-center justify-center border-b border-line bg-paper px-3 pt-[env(safe-area-inset-top)] sm:px-6">
        <button
          type="button"
          onClick={() => router.push(backHref)}
          aria-label="Back"
          className="absolute left-1 grid min-h-12 w-12 place-items-center text-ink active:scale-95 sm:left-3"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <span className="max-w-[50vw] truncate text-[0.6rem] font-semibold tracking-[0.26em] text-ink uppercase">
          {isRoom ? "Booth together" : "Together"}
        </span>
        <div className="absolute right-1 flex items-center gap-1 sm:right-3">
          <InstallAppButton />
          <Link
            href="/"
            aria-label="Close"
            className="grid min-h-12 w-12 place-items-center text-ink active:scale-95"
          >
            <X className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="app-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]"
      >
        {children}
      </main>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Camera, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS, SITE } from "@/lib/content";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        <Logo />

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={pathname === link.href ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-10 items-center text-[0.66rem] font-semibold tracking-[0.22em] text-ink-soft uppercase transition-colors hover:text-ink",
                    pathname === link.href && "text-ink",
                  )}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-x-0 bottom-1.5 h-px origin-left scale-x-0 bg-ink transition-transform duration-300",
                      pathname === link.href && "scale-x-100",
                    )}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <Button asChild size="md" className="hidden sm:inline-flex">
            <Link href={SITE.entryHref}>
              <Camera aria-hidden="true" />
              Open the booth
            </Link>
          </Button>

          <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="grid size-11 place-items-center border border-line-strong text-ink transition-colors hover:border-ink lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="size-5" strokeWidth={1.4} aria-hidden="true" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-sm" />
              <Dialog.Content className="fixed inset-x-0 top-0 z-50 border-b border-line bg-paper px-5 pt-5 pb-8 shadow-lift focus:outline-none">
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-[0.7rem] font-semibold tracking-[0.28em] text-ink uppercase">
                    Menu
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="grid size-10 place-items-center border border-line-strong text-ink"
                      aria-label="Close menu"
                    >
                      <X className="size-4" strokeWidth={1.4} aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>

                <nav aria-label="Mobile" className="mt-6">
                  <ul className="flex flex-col">
                    {NAV_LINKS.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="flex h-14 items-center justify-between border-b border-line font-display text-xl tracking-[0.06em] uppercase"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>

                <Button asChild size="lg" className="mt-6 w-full">
                  <Link href={SITE.entryHref}>
                    <Camera aria-hidden="true" />
                    Open the booth
                  </Link>
                </Button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </header>
  );
}

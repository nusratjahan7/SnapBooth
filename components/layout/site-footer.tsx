import Link from "next/link";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS, SITE } from "@/lib/content";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div className="max-w-sm">
          <Logo size="sm" />
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            A photo booth that lives in a browser tab. Every strip is assembled
            on your device, so the only copy is the one you keep.
          </p>
          <Button asChild size="sm" className="mt-5">
            <Link href={SITE.entryHref}>
              <Camera aria-hidden="true" />
              Open the booth
            </Link>
          </Button>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-ink-soft uppercase">
            Explore
          </h2>
          <ul className="mt-4 flex flex-col gap-2.5">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-sm text-ink/80 hover:text-brand"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-xs font-semibold tracking-[0.14em] text-ink-soft uppercase">
            Privacy
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Photos stay in your browser. Settings live in session storage only
            and are cleared when the tab closes.
          </p>
        </div>
      </div>

      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-ink-soft sm:px-6 lg:px-8">
          © {new Date().getFullYear()} SnapBooth. Built for people who take
          photos apart, together.
        </p>
      </div>
    </footer>
  );
}

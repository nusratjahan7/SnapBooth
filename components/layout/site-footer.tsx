import Link from "next/link";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS, SITE } from "@/lib/content";

const SOCIALS = [
  { label: "Instagram", href: "https://instagram.com" },
  { label: "Pinterest", href: "https://pinterest.com" },
  { label: "TikTok", href: "https://tiktok.com" },
];

export function SiteFooter() {
  return (
    <footer className="on-dark border-t border-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-10">
        <div className="max-w-sm">
          <Logo size="md" inverse />
          <p className="mt-5 font-display text-lg leading-relaxed text-paper/60 italic">
            A photo booth that lives in a browser tab. Every strip is assembled
            on your device, so the only copy is the one you keep.
          </p>
          <Button
            asChild
            size="sm"
            className="mt-6 border-paper/40 bg-transparent text-paper hover:border-paper hover:bg-paper hover:text-ink"
          >
            <Link href={SITE.entryHref}>
              <Camera aria-hidden="true" />
              Open the booth
            </Link>
          </Button>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-[0.62rem] font-semibold tracking-[0.28em] text-paper/65 uppercase">
            Explore
          </h2>
          <ul className="mt-5 flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-sm tracking-[0.02em] text-paper/75 transition-colors hover:text-brand-soft"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-[0.62rem] font-semibold tracking-[0.28em] text-paper/65 uppercase">
            Follow along
          </h2>
          <ul className="mt-5 flex flex-col gap-3">
            {SOCIALS.map((social) => (
              <li key={social.label}>
                <a
                  href={social.href}
                  className="text-sm tracking-[0.02em] text-paper/75 transition-colors hover:text-brand-soft"
                  rel="noreferrer"
                  target="_blank"
                >
                  {social.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[32ch] text-xs leading-relaxed text-paper/65">
            Photos stay in your browser. Settings live in session storage only
            and clear when the tab closes.
          </p>
        </div>
      </div>

      <div className="border-t border-paper/12">
        <p className="mx-auto max-w-7xl px-4 py-6 text-[0.62rem] tracking-[0.22em] text-paper/65 uppercase sm:px-6 lg:px-10">
          © {new Date().getFullYear()} SnapBooth — moments, together.
        </p>
      </div>
    </footer>
  );
}

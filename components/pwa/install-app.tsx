"use client";

import { useEffect, useState } from "react";
import { Download, Share, PlusSquare, X } from "lucide-react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** Explicit install affordance; works even before the browser prompt fires. */
export function InstallAppButton() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setStandalone(isStandalone());
    setIos(isIOS());

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    const onInstalled = () => {
      setStandalone(true);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone) return null;

  const install = async () => {
    if (!prompt) {
      setHelpOpen(true);
      return;
    }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setStandalone(true);
    setPrompt(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex min-h-12 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-[0.5rem] font-semibold tracking-[0.12em] text-ink uppercase active:scale-95"
      >
        <Download className="size-3.5" aria-hidden="true" />
        Install
      </button>

      {helpOpen ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setHelpOpen(false)}
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install SnapBooth"
            className="relative w-full max-w-[480px] rounded-t-[28px] border border-line bg-paper px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-lift"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-xl font-medium tracking-[0.04em] uppercase">
                Install SnapBooth
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {ios ? (
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-ink">
                <li className="flex items-start gap-3">
                  <Share className="mt-0.5 size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                  Tap the Share button in Safari.
                </li>
                <li className="flex items-start gap-3">
                  <PlusSquare className="mt-0.5 size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                  Choose <strong>Add to Home Screen</strong>, then Add.
                </li>
              </ol>
            ) : (
              <p className="mt-4 text-sm leading-relaxed text-ink">
                Open your browser menu and choose{" "}
                <strong>Install app</strong> or{" "}
                <strong>Add to Home screen</strong>. On desktop Chrome, use the
                install icon in the address bar.
              </p>
            )}

            <p className="mt-4 text-xs leading-relaxed text-ink-soft">
              Install becomes a one-tap browser prompt when the app is served
              over HTTPS (or localhost) with the production service worker. The
              dev server can’t show that prompt, so it shows these steps.
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}

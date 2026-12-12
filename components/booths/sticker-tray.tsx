"use client";

import { STICKERS, createSticker, type Sticker } from "@/lib/strip/stickers";

type StickerTrayProps = {
  onAdd: (sticker: Sticker) => void;
};

/**
 * Loaded with `next/dynamic` from the result step, so the sticker catalogue and
 * tray art stay out of the review bundle.
 */
export default function StickerTray({ onAdd }: StickerTrayProps) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {STICKERS.map((sticker) => (
        <button
          key={sticker.id}
          type="button"
          onClick={() => onAdd(createSticker(sticker.id))}
          aria-label={`Add ${sticker.name} sticker`}
          title={`Add ${sticker.name} sticker`}
          className="grid aspect-square place-items-center border border-line-strong bg-paper p-1.5 transition-colors hover:border-ink"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sticker.src}
            alt=""
            draggable={false}
            className="size-full select-none object-contain"
            loading="lazy"
            decoding="async"
          />
        </button>
      ))}
    </div>
  );
}

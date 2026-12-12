import type { MetadataRoute } from "next";
import { SITE } from "@/lib/content";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.name} — online photobooth`,
    short_name: SITE.name,
    description:
      "Take a photo strip on your own or with up to four cameras, right in the browser. Photos never leave your device.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2a2724",
    orientation: "portrait-primary",
    categories: ["photo", "entertainment", "social"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Open the booth",
        short_name: "Booth",
        url: "/booths",
        description: "Start a solo photo strip",
      },
      {
        name: "Booth together",
        short_name: "Together",
        url: "/together",
        description: "Create a Duo or Squad room",
      },
    ],
  };
}

import type { MetadataRoute } from "next";

/**
 * Makes the site installable: on an iPhone, notifications work only from the Home Screen (chat, D10).
 * No offline mode; the only service worker is `public/chat-sw.js`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "UGCMarket",
    short_name: "UGCMarket",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/brand/app-icon-1024.png", sizes: "1024x1024", type: "image/png", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}

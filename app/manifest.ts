import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Outloud",
    short_name: "Outloud",
    description: "Speak a task and it lands on your list with a date, priority and tags.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#f4f5f9",
    theme_color: "#1b3df2",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}

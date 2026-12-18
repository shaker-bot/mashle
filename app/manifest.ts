import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mashle",
    short_name: "Mashle",
    description: "Private word games for friends.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f2eb",
    theme_color: "#1c1b18",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
